import nodemailer from 'nodemailer';
import { config } from '../config.js';

const { smtp } = config;
const transport = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    })
  : null;

export async function sendResetEmail(user, link) {
  if (!transport) {
    if (config.production) console.error('Password reset requested, but SMTP_HOST is not set, so no email was sent.');
    else console.log(`\nPassword reset link for ${user.email}:\n${link}\n`);
    return;
  }
  await transport.sendMail({
    from: smtp.from,
    to: user.email,
    subject: 'Reset your Termwise password',
    text: `Hi ${user.name},\n\nOpen this link to choose a new password. It works once, for one hour:\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
  });
}
