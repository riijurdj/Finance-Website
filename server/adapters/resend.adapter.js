const { Resend } = require('resend');

const client = new Resend(process.env.RESEND_API_KEY);

/**
 * Sends one email. Free-tier Resend accounts without a verified sending
 * domain can only deliver to the email address the account was signed up
 * with — see CREDENTIALS.md. Callers must handle rejection themselves
 * (this adapter does not swallow errors — that's the service layer's job).
 */
async function sendEmail({ to, subject, html }) {
  const { data, error } = await client.emails.send({
    from: process.env.RESEND_FROM_EMAIL,
    to,
    subject,
    html,
  });
  if (error) throw new Error(error.message || 'Resend send failed');
  return data;
}

module.exports = { sendEmail };
