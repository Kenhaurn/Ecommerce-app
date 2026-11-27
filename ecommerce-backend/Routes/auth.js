const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/mailer');

async function verifyTurnstile(token, ip) {
    if (typeof token !== 'string' || !token || token.length > 2048) return false;
    try {
        const body = new URLSearchParams({
            secret: process.env.TURNSTILE_SECRET_KEY,
            response: token,
        });
        if (ip) body.append('remoteip', ip);

        const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            body,
            signal: AbortSignal.timeout(10000),
        });
        const data = await res.json();
        return data.success === true;
    } catch (err) {
        console.error('Turnstile check error:', err.message);
        return false;
    }
}

const router = express.Router();

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CODE_LIFETIME_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

const codeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
});

function createToken(user) {
    return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function hashCode(code, userId) {
    return crypto
        .createHash('sha256')
        .update(`${code}:${userId}:${process.env.JWT_SECRET}`)
        .digest('hex');
}

function codesMatch(a, b) {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function newCode() {
    return String(crypto.randomInt(100000, 1000000));
}

// The name used in emails: first name if we have it, otherwise the first word of the full name
function greetingName(user) {
    return user.firstName || String(user.name).split(' ')[0];
}

// Email verification: stores only a hash of the code, then emails the code
async function issueCode(user) {
    const code = newCode();
    await User.updateOne(
        { _id: user._id },
        {
            $set: {
                verifyCodeHash: hashCode(code, user._id),
                verifyCodeExpires: new Date(Date.now() + CODE_LIFETIME_MS),
                verifyAttempts: 0,
                verifyLastSent: new Date(),
            },
        }
    );
    await sendVerificationEmail(user.email, greetingName(user), code);
}

// Password reset: same idea, stored in separate fields, with its own hash prefix
async function issueResetCode(user) {
    const code = newCode();
    await User.updateOne(
        { _id: user._id },
        {
            $set: {
                resetCodeHash: hashCode(`reset:${code}`, user._id),
                resetCodeExpires: new Date(Date.now() + CODE_LIFETIME_MS),
                resetAttempts: 0,
                resetLastSent: new Date(),
            },
        }
    );
    await sendPasswordResetEmail(user.email, greetingName(user), code);
}

router.post('/register', async (req, res) => {
    try {
        if (!(await verifyTurnstile(req.body && req.body.turnstileToken, req.ip))) {
            return res.status(400).json({ message: 'Human check failed. Please try again.' });
        }
        const { firstName, surname, email, password } = req.body || {};

        if (
            typeof firstName !== 'string' ||
            typeof surname !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string'
        ) {
            return res
                .status(400)
                .json({ message: 'First name, surname, email and password are required' });
        }

        const cleanFirst = firstName.trim().replace(/\s+/g, ' ');
        const cleanSurname = surname.trim().replace(/\s+/g, ' ');
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanFirst || !cleanSurname || !cleanEmail || !password) {
            return res
                .status(400)
                .json({ message: 'First name, surname, email and password are required' });
        }
        if (cleanFirst.length > 50 || cleanSurname.length > 50) {
            return res.status(400).json({ message: 'Name is too long' });
        }
        if (!EMAIL_PATTERN.test(cleanEmail)) {
            return res.status(400).json({ message: 'Enter a valid email address' });
        }
        if (password.length < 8 || password.length > 72) {
            return res.status(400).json({ message: 'Password must be 8 to 72 characters' });
        }

        const cleanName = `${cleanFirst} ${cleanSurname}`;

        const existing = await User.findOne({ email: cleanEmail });
        if (existing && existing.emailVerified) {
            return res.status(400).json({ message: 'Email already registered' });
        }

        const hashed = await bcrypt.hash(password, 10);
        let user;
        let isNew = false;

        if (existing) {
            // An earlier sign-up was never verified: let them start again
            await User.updateOne(
                { _id: existing._id },
                {
                    $set: {
                        name: cleanName,
                        firstName: cleanFirst,
                        surname: cleanSurname,
                        password: hashed,
                    },
                }
            );
            user = existing;
            user.name = cleanName;
            user.firstName = cleanFirst;
        } else {
            user = await User.create({
                name: cleanName,
                firstName: cleanFirst,
                surname: cleanSurname,
                email: cleanEmail,
                password: hashed,
                emailVerified: false,
            });
            isNew = true;
        }

        try {
            await issueCode(user);
        } catch (mailErr) {
            console.error('Could not send verification email:', mailErr.message);
            if (isNew) await User.deleteOne({ _id: user._id });
            return res
                .status(500)
                .json({ message: 'Could not send the verification email. Please try again.' });
        }

        res.status(201).json({ needsVerification: true, email: cleanEmail });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: 'Email already registered' });
        }
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/verify-email', codeLimiter, async (req, res) => {
    try {
        const { email, code } = req.body || {};
        if (typeof email !== 'string' || typeof code !== 'string') {
            return res.status(400).json({ message: 'Email and code are required' });
        }
        const cleanCode = code.trim();
        if (!/^\d{6}$/.test(cleanCode)) {
            return res.status(400).json({ message: 'Enter the 6-digit code' });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
            '+verifyCodeHash +verifyCodeExpires +verifyAttempts'
        );
        const invalid = { message: 'That code is invalid or has expired. Request a new one.' };

        if (!user || user.emailVerified || !user.verifyCodeHash || !user.verifyCodeExpires) {
            return res.status(400).json(invalid);
        }
        if (user.verifyCodeExpires.getTime() < Date.now()) {
            return res.status(400).json(invalid);
        }
        if (user.verifyAttempts >= MAX_CODE_ATTEMPTS) {
            return res
                .status(429)
                .json({ message: 'Too many wrong attempts. Request a new code.' });
        }

        if (!codesMatch(hashCode(cleanCode, user._id), user.verifyCodeHash)) {
            await User.updateOne({ _id: user._id }, { $inc: { verifyAttempts: 1 } });
            return res.status(400).json({ message: 'Wrong code. Please check and try again.' });
        }

        await User.updateOne(
            { _id: user._id },
            {
                $set: { emailVerified: true },
                $unset: { verifyCodeHash: '', verifyCodeExpires: '', verifyLastSent: '' },
            }
        );
        user.emailVerified = true;

        res.json({ token: createToken(user), user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/resend-code', codeLimiter, async (req, res) => {
    try {
        const { email } = req.body || {};
        if (typeof email !== 'string') {
            return res.status(400).json({ message: 'Email is required' });
        }
        const generic = { message: 'If that account needs verifying, a new code has been sent.' };

        const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
            '+verifyLastSent'
        );
        if (!user || user.emailVerified) {
            return res.json(generic);
        }
        if (user.verifyLastSent && Date.now() - user.verifyLastSent.getTime() < RESEND_COOLDOWN_MS) {
            return res
                .status(429)
                .json({ message: 'Please wait a minute before requesting another code.' });
        }

        try {
            await issueCode(user);
        } catch (mailErr) {
            console.error('Could not send verification email:', mailErr.message);
            return res.status(500).json({ message: 'Could not send the email. Try again soon.' });
        }
        res.json(generic);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

// Step 1 of a password reset: always answers the same way, so it never reveals who has an account
router.post('/forgot-password', codeLimiter, async (req, res) => {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
        return res.status(400).json({ message: 'Enter a valid email address' });
    }
    res.json({ message: 'If an account exists for that email, we sent a reset code.' });

    // The work happens after replying, so response time doesn't give anything away either
    try {
        const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
            '+resetLastSent'
        );
        if (!user) return;
        if (user.resetLastSent && Date.now() - user.resetLastSent.getTime() < RESEND_COOLDOWN_MS) {
            return;
        }
        await issueResetCode(user);
    } catch (err) {
        console.error('Forgot-password error:', err.message);
    }
});

// Step 2: the code plus a new password
router.post('/reset-password', codeLimiter, async (req, res) => {
    try {
        const { email, code, newPassword } = req.body || {};
        if (
            typeof email !== 'string' ||
            typeof code !== 'string' ||
            typeof newPassword !== 'string'
        ) {
            return res.status(400).json({ message: 'Email, code and new password are required' });
        }
        const cleanCode = code.trim();
        if (!/^\d{6}$/.test(cleanCode)) {
            return res.status(400).json({ message: 'Enter the 6-digit code' });
        }
        // Checked before the code, so a too-short password doesn't use up an attempt
        if (newPassword.length < 8 || newPassword.length > 72) {
            return res.status(400).json({ message: 'Password must be 8 to 72 characters' });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
            '+resetCodeHash +resetCodeExpires +resetAttempts'
        );
        const invalid = { message: 'That code is invalid or has expired. Request a new one.' };

        if (!user || !user.resetCodeHash || !user.resetCodeExpires) {
            return res.status(400).json(invalid);
        }
        if (user.resetCodeExpires.getTime() < Date.now()) {
            return res.status(400).json(invalid);
        }
        if (user.resetAttempts >= MAX_CODE_ATTEMPTS) {
            return res
                .status(429)
                .json({ message: 'Too many wrong attempts. Request a new code.' });
        }

        if (!codesMatch(hashCode(`reset:${cleanCode}`, user._id), user.resetCodeHash)) {
            await User.updateOne({ _id: user._id }, { $inc: { resetAttempts: 1 } });
            return res.status(400).json({ message: 'Wrong code. Please check and try again.' });
        }

        const hashed = await bcrypt.hash(newPassword, 10);
        await User.updateOne(
            { _id: user._id },
            {
                // Receiving the code at this address also proves the email is theirs
                $set: { password: hashed, emailVerified: true },
                $unset: { resetCodeHash: '', resetCodeExpires: '', resetLastSent: '' },
            }
        );

        res.json({ message: 'Password updated. You can log in now.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== 'string' || typeof password !== 'string') {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
        const valid = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

        if (!user || !valid) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        if (!user.emailVerified) {
            return res.status(403).json({
                message: 'Please verify your email first.',
                needsVerification: true,
                email: user.email,
            });
        }

        res.json({ token: createToken(user), user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/me', auth, async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;