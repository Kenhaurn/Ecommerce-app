const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
    if (!transporter) {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            throw new Error('EMAIL_USER and EMAIL_PASS are not set');
        }
        transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
        });
    }
    return transporter;
}

function safeName(name) {
    return String(name).replace(/[<>&]/g, '');
}

async function sendCodeEmail({ to, name, code, subject, intro, ignoreNote }) {
    await getTransporter().sendMail({
        from: `"My Store" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        text:
            `Hi ${safeName(name)},\n\n` +
            `${intro} ${code}.\n` +
            `It expires in 10 minutes. ${ignoreNote}\n`,
        html:
            `<div style="font-family:Arial,sans-serif;max-width:420px">` +
            `<p>Hi ${safeName(name)},</p>` +
            `<p>${intro}</p>` +
            `<p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p>` +
            `<p>It expires in 10 minutes. ${ignoreNote}</p>` +
            `</div>`,
    });
}

function sendVerificationEmail(to, name, code) {
    return sendCodeEmail({
        to,
        name,
        code,
        subject: `Your My Store verification code: ${code}`,
        intro: 'Your verification code is:',
        ignoreNote: 'If you did not create an account, ignore this email.',
    });
}

function sendPasswordResetEmail(to, name, code) {
    return sendCodeEmail({
        to,
        name,
        code,
        subject: `Your My Store password reset code: ${code}`,
        intro: 'Your password reset code is:',
        ignoreNote: 'If you did not ask to reset your password, ignore this email and your password stays the same.',
    });
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };