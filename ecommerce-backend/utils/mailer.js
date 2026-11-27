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

async function sendVerificationEmail(to, name, code) {
    await getTransporter().sendMail({
        from: `"My Store" <${process.env.EMAIL_USER}>`,
        to,
        subject: `Your My Store verification code: ${code}`,
        text:
            `Hi ${name},\n\n` +
            `Your verification code is ${code}.\n` +
            `It expires in 10 minutes. If you did not create an account, ignore this email.\n`,
        html:
            `<div style="font-family:Arial,sans-serif;max-width:420px">` +
            `<p>Hi ${String(name).replace(/[<>&]/g, '')},</p>` +
            `<p>Your verification code is:</p>` +
            `<p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p>` +
            `<p>It expires in 10 minutes. If you did not create an account, ignore this email.</p>` +
            `</div>`,
    });
}

module.exports = { sendVerificationEmail };