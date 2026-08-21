const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV, the recommended length for GCM

function getKey() {
  return Buffer.from(process.env.ENCRYPTION_KEY, 'hex'); // 32 bytes, validated at boot by validateEnv.js
}

/**
 * Encrypts a plaintext string for storage. Output is a single string
 * (`iv:authTag:ciphertext`, all hex) so it can be stored directly in a
 * Mongoose String field.
 */
function encrypt(plaintext) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

/**
 * Reverses encrypt(). Throws if the payload was tampered with or the key is wrong
 * (GCM's auth tag check fails) — never silently returns garbage plaintext.
 */
function decrypt(payload) {
  const [ivHex, authTagHex, ciphertextHex] = payload.split(':');
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(ciphertextHex, 'hex')), decipher.final()]);
  return plaintext.toString('utf8');
}

module.exports = { encrypt, decrypt };
