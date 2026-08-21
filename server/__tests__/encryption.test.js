const { encrypt, decrypt } = require('../utils/encryption');

describe('encryption', () => {
  it('round-trips a plaintext string', () => {
    const plaintext = 'ya29.a0ARrdaM-example-access-token';
    const encrypted = decrypt(encrypt(plaintext)) === plaintext;
    expect(encrypted).toBe(true);
  });

  it('never stores the plaintext inside the encrypted payload', () => {
    const plaintext = 'super-secret-refresh-token';
    const encrypted = encrypt(plaintext);
    expect(encrypted).not.toContain(plaintext);
  });

  it('produces a different ciphertext each time (random IV)', () => {
    const plaintext = 'same-token';
    expect(encrypt(plaintext)).not.toBe(encrypt(plaintext));
  });

  it('throws rather than silently returning garbage when the payload is tampered with', () => {
    const encrypted = encrypt('a-token');
    const [iv, authTag, ciphertext] = encrypted.split(':');
    const tampered = `${iv}:${authTag}:${ciphertext.slice(0, -2)}00`;
    expect(() => decrypt(tampered)).toThrow();
  });
});
