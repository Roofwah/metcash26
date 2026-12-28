'use strict';

const nodemailer = require('nodemailer');

const smtpHost = String(process.env.SMTP_HOST || '').trim();
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpUser = String(process.env.SMTP_USER || '').trim();
const smtpPass = String(process.env.SMTP_PASS || '').trim();
const emailFrom = String(process.env.EMAIL_FROM || '').trim();
const authEmailFrom = String(process.env.AUTH_EMAIL_FROM || '').trim() || emailFrom;
const orderEmailFrom = String(process.env.ORDER_EMAIL_FROM || '').trim() || emailFrom;
const orderReplyTo = String(process.env.ORDER_REPLY_TO || '').trim();
const defaultFromAddress = emailFrom || authEmailFrom || orderEmailFrom;
const canSendEmail = !!(smtpHost && smtpUser && smtpPass && defaultFromAddress);

const mailTransport = canSendEmail
  ? nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    })
  : null;

async function sendEmailMessage({ to, subject, html, text, from, replyTo }) {
  if (!mailTransport) {
    console.warn('TTHG27: email transport not configured. Skipping email send.');
    return { skipped: true };
  }
  const payload = {
    from: from || defaultFromAddress,
    to,
    subject,
    html,
    text,
  };
  if (replyTo) payload.replyTo = replyTo;
  return mailTransport.sendMail(payload);
}

module.exports = {
  sendEmailMessage,
  orderEmailFrom,
  orderReplyTo,
};