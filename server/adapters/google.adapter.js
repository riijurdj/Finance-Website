const { OAuth2Client } = require('google-auth-library');
const { AuthError } = require('../utils/errors');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * Verifies a Google ID token server-side and returns the internal user-shape
 * fields we care about. Never trust a Google identity from the client alone.
 */
async function verifyIdToken(idToken) {
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
  } catch (err) {
    throw new AuthError('Invalid Google token');
  }

  const payload = ticket.getPayload();
  if (!payload?.email_verified) {
    throw new AuthError('Google email not verified');
  }

  return {
    googleId: payload.sub,
    email: payload.email,
    name: payload.name,
    avatar: payload.picture || null,
  };
}

module.exports = { verifyIdToken };
