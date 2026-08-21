// Dedicated, fixed test secrets — isolated from real .env, never used outside Jest.
process.env.NODE_ENV = 'test';
process.env.PORT = '5099';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-jwt-secret-'.repeat(5);
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-'.repeat(4);
process.env.JWT_ACCESS_EXPIRY = '15m';
process.env.REFRESH_TOKEN_EXPIRY = '7d';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';
process.env.GEMINI_API_KEY = 'test-gemini-key';
process.env.ADMIN_SETUP_TOKEN = 'b'.repeat(64);
process.env.RESEND_API_KEY = 're_test_key';
process.env.RESEND_FROM_EMAIL = 'test@example.com';
