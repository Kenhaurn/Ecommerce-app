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

// Escapes text before it goes into an HTML email
function esc(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function money(n) {
    return `₦${Number(n).toLocaleString('en-US')}`;
}

function siteUrl() {
    return (process.env.SITE_URL || (process.env.FRONTEND_URL || '').split(',')[0])
        .trim()
        .replace(/\/+$/, '');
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

async function sendOrderConfirmationEmail(to, name, order) {
    const number = `#${String(order._id).slice(-8).toUpperCase()}`;
    const d = order.delivery || {};
    const ordersLink = siteUrl() ? `${siteUrl()}/orders` : '';
    const receiptLink = siteUrl() ? `${siteUrl()}/receipt/${order._id}` : '';

    const textLines = order.items.map(
        i => `- ${i.name} x ${i.quantity}: ${money(i.price * i.quantity)}`
    );
    const text =
        `Hi ${safeName(name)},\n\n` +
        `Thank you! We have received your payment for order ${number}.\n\n` +
        `${textLines.join('\n')}\n\n` +
        `Total: ${money(order.total)}\n\n` +
        `Delivery to:\n${d.name || ''}\n${d.address || ''}\n${d.city || ''}\n${d.phone || ''}\n\n` +
        (ordersLink ? `Track your order: ${ordersLink}\n` : '') +
        (receiptLink ? `View or print your receipt: ${receiptLink}\n` : '');

    const rows = order.items
        .map(
            i =>
                `<tr>` +
                `<td style="padding:8px 0;border-bottom:1px solid #eee">${esc(i.name)} &times; ${esc(i.quantity)}</td>` +
                `<td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right">${money(i.price * i.quantity)}</td>` +
                `</tr>`
        )
        .join('');

    const html =
        `<div style="font-family:Arial,sans-serif;max-width:480px">` +
        `<p>Hi ${esc(safeName(name))},</p>` +
        `<p>Thank you! We have received your payment for order <strong>${number}</strong>.</p>` +
        `<table style="width:100%;border-collapse:collapse">${rows}` +
        `<tr><td style="padding:12px 0;font-weight:bold">Total</td>` +
        `<td style="padding:12px 0;font-weight:bold;text-align:right">${money(order.total)}</td></tr>` +
        `</table>` +
        `<p style="margin-bottom:4px"><strong>Delivery to</strong></p>` +
        `<p style="margin-top:0">${esc(d.name)}<br>${esc(d.address)}<br>${esc(d.city)}<br>${esc(d.phone)}</p>` +
        (ordersLink
            ? `<p><a href="${esc(ordersLink)}">Track your order</a></p>`
            : '') +
        (receiptLink
            ? `<p><a href="${esc(receiptLink)}">View or print your receipt</a></p>`
            : '') +
        `</div>`;

    await getTransporter().sendMail({
        from: `"My Store" <${process.env.EMAIL_USER}>`,
        to,
        subject: `Order confirmed: ${number}`,
        text,
        html,
    });
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail, sendOrderConfirmationEmail };