const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_OPTIONS = { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' };
const REFRESH_TOKEN_OPTIONS = { expiresIn: process.env.REFRESH_TOKEN_EXPIRY || '7d' };

function signAccessToken(payload) {
  return jwt.sign(
    { sub: payload.userId, role: payload.role, type: 'access' },
    process.env.JWT_SECRET,
    ACCESS_TOKEN_OPTIONS
  );
}

function signRefreshToken(payload) {
  return jwt.sign(
    { sub: payload.userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    REFRESH_TOKEN_OPTIONS
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

module.exports = { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken };
