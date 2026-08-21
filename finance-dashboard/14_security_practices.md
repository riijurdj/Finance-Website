# Security Practices — FinanceAI
> Finance-grade security. VAPT-ready. OWASP Top 10 covered.
> Every item here is a coding requirement, not a suggestion.

---

## Why This Matters More for FinanceAI

This application handles broker OAuth tokens, Gmail access, personal income/expense data, and portfolio values. A breach doesn't just leak a name and email — it leaks someone's entire financial life. The security bar is higher than a typical web app. Every practice here is industry-standard for fintech products.

---

## 1. Encryption Standards

### At Rest (Data Stored in MongoDB)

| Data | Encryption | Implementation |
|---|---|---|
| Passwords | bcrypt (saltRounds=12) | `bcrypt.hash(password, 12)` |
| Broker tokens (Zerodha/Upstox/Angel) | AES-256-GCM | `encryption.encrypt(token)` |
| Gmail OAuth refresh token | AES-256-GCM | `encryption.encrypt(token)` |
| JWT refresh token | bcrypt hash stored | Never store raw refresh token |
| Admin setup token | SHA-256 hash stored | Never store raw setup token |
| User financial data | No additional encryption | MongoDB Atlas TLS + IP whitelist sufficient |

### AES-256-GCM Implementation (Standard for Fintech)

```javascript
// server/utils/encryption.js
// AES-256-GCM: authenticated encryption — detects tampering

const crypto = require('crypto');

const ALGORITHM   = 'aes-256-gcm';
const KEY_LENGTH  = 32;  // 256 bits
const IV_LENGTH   = 16;  // 128 bits
const TAG_LENGTH  = 16;  // 128-bit auth tag

// Key must be 32-byte hex string from env
const getKey = () => {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || Buffer.from(key, 'hex').length !== KEY_LENGTH) {
    throw new Error('ENCRYPTION_KEY must be a 32-byte hex string (64 hex chars)');
  }
  return Buffer.from(key, 'hex');
};

/**
 * Encrypts plaintext using AES-256-GCM
 * @returns {string} format: iv:authTag:ciphertext (all hex)
 */
function encrypt(plaintext) {
  const key  = getKey();
  const iv   = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  const authTag = cipher.getAuthTag();

  // Store iv + authTag + ciphertext together — all needed for decryption
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts AES-256-GCM encrypted string
 * @throws if tampered or wrong key
 */
function decrypt(encryptedStr) {
  const key = getKey();
  const [ivHex, authTagHex, ciphertextHex] = encryptedStr.split(':');

  const iv         = Buffer.from(ivHex, 'hex');
  const authTag    = Buffer.from(authTagHex, 'hex');
  const ciphertext = Buffer.from(ciphertextHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag); // GCM verifies integrity — throws if tampered

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]).toString('utf8');
}

module.exports = { encrypt, decrypt };
```

**Generate ENCRYPTION_KEY:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### In Transit

- HTTPS enforced everywhere — Vercel and Render handle TLS termination
- HTTP → HTTPS redirect enabled at infrastructure level
- HSTS header set (see Helmet config below)
- No data transmitted over plain HTTP under any circumstances

---

## 2. Authentication Security

### JWT Implementation

```javascript
// server/utils/jwt.js

const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_OPTIONS  = { expiresIn: '15m', algorithm: 'HS256' };
const REFRESH_TOKEN_OPTIONS = { expiresIn: '7d',  algorithm: 'HS256' };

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
    process.env.JWT_REFRESH_SECRET,  // separate secret for refresh tokens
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
```

### Cookie Security (Prevents XSS Token Theft)

```javascript
// server/utils/setAuthCookies.js

function setAuthCookies(res, accessToken, refreshToken) {
  const isProduction = process.env.NODE_ENV === 'production';

  res.cookie('accessToken', accessToken, {
    httpOnly:  true,     // not accessible via JavaScript
    secure:    isProduction, // HTTPS only in production
    sameSite:  'Strict', // CSRF protection
    maxAge:    15 * 60 * 1000,         // 15 minutes
    path:      '/'
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly:  true,
    secure:    isProduction,
    sameSite:  'Strict',
    maxAge:    7 * 24 * 60 * 60 * 1000, // 7 days
    path:      '/api/v1/auth/refresh'    // restricted path — only sent on refresh calls
  });
}
```

### Refresh Token Rotation

```javascript
// On every successful refresh:
// 1. Verify old refresh token
// 2. Check its hash matches DB stored hash (invalidated if already used = reuse attack detected)
// 3. Issue new access token + new refresh token
// 4. Invalidate old refresh token in DB
// 5. Store hash of new refresh token

async function refreshTokens(oldRefreshToken) {
  const payload  = verifyRefreshToken(oldRefreshToken);
  const user     = await userRepo.findById(payload.sub);

  const isValid = await bcrypt.compare(oldRefreshToken, user.refreshTokenHash);
  if (!isValid) {
    // Refresh token reuse detected — possible token theft
    await userRepo.invalidateAllTokens(user._id); // force re-login everywhere
    logger.warn('Refresh token reuse detected', { userId: user._id });
    throw new AuthError('Session invalid. Please log in again.');
  }

  const newAccessToken  = signAccessToken({ userId: user._id, role: user.role });
  const newRefreshToken = signRefreshToken({ userId: user._id });
  const newTokenHash    = await bcrypt.hash(newRefreshToken, 10);

  await userRepo.updateRefreshToken(user._id, newTokenHash);

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}
```

### Password Policy

```javascript
// server/validators/auth.validator.js

body('password')
  .isLength({ min: 8 }).withMessage('Minimum 8 characters')
  .matches(/[A-Z]/).withMessage('At least one uppercase letter')
  .matches(/[a-z]/).withMessage('At least one lowercase letter')
  .matches(/[0-9]/).withMessage('At least one number')
  .matches(/[@$!%*?&]/).withMessage('At least one special character (@$!%*?&)')
```

### Brute Force Protection

```javascript
// server/middleware/loginRateLimit.js

const rateLimit = require('express-rate-limit');

// 5 failed attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs:  15 * 60 * 1000,
  max:       5,
  message:   { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many login attempts. Try again in 15 minutes.' }},
  standardHeaders: true,
  legacyHeaders:   false,
  skipSuccessfulRequests: true  // only count failed attempts
});

// Account lockout after 10 failed attempts (tracked in DB)
async function checkAccountLockout(email) {
  const user = await userRepo.findByEmail(email);
  if (user?.failedLoginAttempts >= 10 && user?.lockedUntil > new Date()) {
    throw new AuthError('Account locked. Contact support or wait 24 hours.');
  }
}
```

---

## 3. Authorization & IDOR Prevention

IDOR (Insecure Direct Object Reference) — the most common finance app vulnerability.
Example attack: user changes `/api/v1/expenses/EXPENSE_ID` to someone else's expense ID.

### Defence: Double Ownership Check (Repository Layer)

```javascript
// BaseRepository enforces this — never bypassed

async findById(userId, id) {
  // userId check — user A cannot access user B's document even with correct ID
  const doc = await this.Model.findOne({ _id: id, userId }).lean();
  if (!doc) throw new NotFoundError(this.Model.modelName);
  return doc;
}

async updateById(userId, id, data) {
  const doc = await this.Model.findOneAndUpdate(
    { _id: id, userId },   // ownership enforced at DB query level
    { $set: data },
    { new: true, runValidators: true }
  ).lean();
  if (!doc) throw new NotFoundError(this.Model.modelName);
  return doc;
}
```

### Admin Cannot Access Other Users' Financial Data

```javascript
// Admin panel only sees: user list, feature flags, system health, audit logs
// Admin CANNOT: view individual user's portfolio, expenses, or AI conversations
// Admin CAN: see aggregated stats (total users, total transactions count — no values)

// server/middleware/admin.middleware.js
const requireAdmin = (req, res, next) => {
  if (req.user.role !== ROLES.ADMIN) throw new ForbiddenError();
  // Admin actions are audit-logged
  logger.info('Admin action', { adminId: req.user._id, path: req.path, method: req.method });
  next();
};
```

---

## 4. Input Validation & Injection Prevention

### NoSQL Injection Prevention

```javascript
// MongoDB injection: attacker sends { "$gt": "" } as password
// Mongoose schema type enforcement + express-validator prevents this

// VULNERABLE (never do this)
User.findOne({ email: req.body.email, password: req.body.password }); // ❌

// SAFE: schema types reject objects where string expected
// SAFE: express-validator ensures .isString() before it reaches the query
// SAFE: never compare raw passwords in DB — use bcrypt.compare()
const user = await User.findOne({ email: req.body.email }).lean(); // ✅
const isMatch = await bcrypt.compare(req.body.password, user.passwordHash); // ✅
```

### XSS Prevention

```javascript
// Backend: strip HTML from all string inputs
// Use DOMPurify on frontend for any user-generated content rendered as HTML

// server/middleware/sanitize.middleware.js
const sanitize = require('express-mongo-sanitize');
const xss      = require('xss-clean'); // strips <script> tags from strings

app.use(sanitize());   // removes $ and . from request data (NoSQL injection)
app.use(xss());        // sanitizes string inputs against XSS

// Frontend: never use dangerouslySetInnerHTML — if needed, use DOMPurify first
import DOMPurify from 'dompurify';
const safeHTML = DOMPurify.sanitize(userInput);
```

### Mass Assignment Prevention

```javascript
// VULNERABLE — attacker sends { "role": "admin" } in request body
await User.findByIdAndUpdate(id, req.body); // ❌ updates ANY field

// SAFE — explicitly pick allowed fields
const allowedUpdates = ['name', 'currency', 'riskAppetite', 'aiPreferences'];
const updates = {};
allowedUpdates.forEach(field => {
  if (req.body[field] !== undefined) updates[field] = req.body[field];
});
await userRepo.updateById(req.user._id, req.user._id, updates); // ✅
```

### Stock Ticker Validation (Special Case)

```javascript
// Tickers are used in API calls and file names — injection risk
body('ticker')
  .matches(/^[A-Z0-9&.-]{1,20}$/).withMessage('Invalid ticker format')
  // NSE format: RELIANCE.NS | BSE format: RELIANCE.BO
  // Valid: RELIANCE.NS, INFY.NS, HDFCBANK.BO, M&M.NS
```

---

## 5. HTTP Security Headers (Helmet Configuration)

```javascript
// server/app.js

const helmet = require('helmet');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:     ["'self'"],
      scriptSrc:      ["'self'", "'unsafe-inline'"],  // needed for Vite in dev
      styleSrc:       ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc:        ["'self'", "https://fonts.gstatic.com"],
      imgSrc:         ["'self'", "data:", "https:"],
      connectSrc:     ["'self'", "https://generativelanguage.googleapis.com"],
      frameSrc:       ["'none'"],          // prevent clickjacking via iframes
      objectSrc:      ["'none'"],
      upgradeInsecureRequests: [],         // force HTTPS
    }
  },
  hsts: {
    maxAge:            31536000,           // 1 year
    includeSubDomains: true,
    preload:           true
  },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xssFilter:          true,
  noSniff:            true,               // X-Content-Type-Options
  frameguard:         { action: 'deny' }, // X-Frame-Options
}));
```

---

## 6. CORS Configuration

```javascript
// server/config/cors.js

const allowedOrigins = [
  process.env.FRONTEND_URL,              // https://financeai.vercel.app
  ...(process.env.NODE_ENV === 'development' ? ['http://localhost:3000'] : [])
];

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn('CORS rejected', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials:     true,   // allow cookies
  methods:         ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders:  ['Content-Type', 'X-Request-ID'],
  exposedHeaders:  ['X-RateLimit-Remaining'],
  maxAge:          86400    // preflight cache 24h
};
```

---

## 7. Rate Limiting Strategy

```javascript
// server/middleware/rateLimits.js

const rateLimit = require('express-rate-limit');

// Global: all routes
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 min
  max: 500,
  keyGenerator: (req) => req.user?._id?.toString() || req.ip
});

// Auth routes: strict
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true
});

// AI routes: per user per day (enforced in service, not here)
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hour
  max: 30,
  keyGenerator: (req) => req.user._id.toString()
});

// Upload routes: prevent DoS via large file spam
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hour
  max: 10,                    // 10 PDF uploads per hour per user
  keyGenerator: (req) => req.user._id.toString()
});

// Admin routes: even stricter
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  keyGenerator: (req) => req.user._id.toString()
});
```

---

## 8. File Upload Security (PDF Bank Statements)

```javascript
// server/middleware/upload.middleware.js

const multer = require('multer');
const path   = require('path');

const storage = multer.memoryStorage(); // store in memory, not disk

const fileFilter = (req, file, cb) => {
  // Whitelist: PDF only
  if (file.mimetype !== 'application/pdf') {
    return cb(new ValidationError('Only PDF files are accepted', 'file'), false);
  }
  // Check file extension too — MIME can be spoofed
  if (path.extname(file.originalname).toLowerCase() !== '.pdf') {
    return cb(new ValidationError('Only .pdf extension allowed', 'file'), false);
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize:  10 * 1024 * 1024,  // 10MB max
    files:     5                    // max 5 files per upload
  }
});

// After multer, scan for malicious content
const scanFile = async (req, res, next) => {
  if (!req.file) return next();
  // Check PDF magic bytes: %PDF-
  const magic = req.file.buffer.slice(0, 5).toString('ascii');
  if (!magic.startsWith('%PDF-')) {
    throw new ValidationError('Invalid PDF file', 'file');
  }
  next();
};
```

---

## 9. Secret Management

### Environment Variable Validation on Startup

```javascript
// server/config/validateEnv.js — runs before app starts

const REQUIRED_VARS = [
  'NODE_ENV',
  'PORT',
  'MONGODB_URI',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'ENCRYPTION_KEY',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GEMINI_API_KEY',
  'FRONTEND_URL',
  'ADMIN_SETUP_TOKEN',
];

const PRODUCTION_ONLY = [
  'SENTRY_DSN',       // error monitoring (add when scaling)
];

function validateEnv() {
  const missing = REQUIRED_VARS.filter(v => !process.env[v]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Enforce minimum entropy for secrets
  if (process.env.JWT_SECRET.length < 64) {
    throw new Error('JWT_SECRET must be at least 64 characters');
  }
  if (Buffer.from(process.env.ENCRYPTION_KEY, 'hex').length !== 32) {
    throw new Error('ENCRYPTION_KEY must be a 32-byte hex string (64 hex chars)');
  }

  console.log('✓ Environment variables validated');
}

module.exports = validateEnv;
// Called in server.js before app.listen()
```

### .env.example (Commit This — Not .env)

```bash
# server/.env.example

NODE_ENV=development
PORT=5000

# Database
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/financeai

# Auth secrets — generate with: node -e "require('crypto').randomBytes(64).toString('hex')|console.log)"
JWT_SECRET=<64-char-random-hex>
JWT_REFRESH_SECRET=<64-char-random-hex-different>

# Encryption — generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=<32-byte-hex-64-chars>

# Google (OAuth + AI)
GOOGLE_CLIENT_ID=<from-google-cloud-console>
GOOGLE_CLIENT_SECRET=<from-google-cloud-console>
GEMINI_API_KEY=<from-aistudio.google.com>

# Brokers (optional — users connect their own)
ZERODHA_API_KEY=<optional-for-your-own-account>

# Stock data
ALPHA_VANTAGE_KEY=<from-alphavantage.co>
TWELVE_DATA_KEY=<from-twelvedata.com>

# Admin setup — ONE TIME USE. Invalidated after first admin is created.
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ADMIN_SETUP_TOKEN=<32-byte-random-hex>

# Frontend URL (CORS whitelist)
FRONTEND_URL=http://localhost:3000

# Logging
LOG_LEVEL=debug
```

---

## 10. Admin Bootstrapping (Secure One-Time Setup)

More secure than password in env — similar to how n8n, Grafana, and Strapi handle first-admin.

```javascript
// server/routes/admin.routes.js

/**
 * GET /api/v1/admin/setup?token=ADMIN_SETUP_TOKEN
 * One-time admin creation. Token invalidated after use.
 * Returns: { setupUrl } — redirect to frontend setup form
 */
router.get('/setup', adminSetupLimiter, adminController.initiateSetup);

/**
 * POST /api/v1/admin/setup
 * Body: { token, name, email, password }
 * Creates first admin, invalidates token.
 */
router.post('/setup', adminSetupLimiter, adminSetupRules, validate, adminController.completeSetup);
```

```javascript
// server/services/admin.service.js

async function completeSetup({ token, name, email, password }) {
  // 1. Check setup not already done
  const existingAdmin = await userRepo.findAdmin();
  if (existingAdmin) throw new ForbiddenError(); // setup already complete

  // 2. Verify token — compare against hash stored in DB (seeded on first server start)
  const storedHash = await setupTokenRepo.getActiveToken();
  const isValid = await bcrypt.compare(token, storedHash.hash);
  if (!isValid) {
    logger.warn('Invalid admin setup token attempt');
    throw new AuthError('Invalid setup token');
  }

  // 3. Create admin
  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await userRepo.create(null, { name, email, passwordHash, role: ROLES.ADMIN });

  // 4. Invalidate token — can never be used again
  await setupTokenRepo.markUsed(storedHash._id);

  logger.info('Admin account created', { adminId: admin._id });
  return admin;
}
```

---

## 11. Sensitive Data in AI Calls (Critical)

```javascript
// server/services/gemini.service.js — data sanitization before AI

function buildPortfolioContext(holdings, summary) {
  return {
    // ✅ Send: aggregated metrics only
    totalHoldings:    holdings.length,
    sectorBreakdown:  calculateSectorPercentages(holdings),  // { "IT": 35, "Finance": 28 }
    overallReturn:    `${summary.pnlPct.toFixed(1)}%`,
    investedBand:     getInvestmentBand(summary.invested),   // "₹1L-5L", not exact amount
    riskAppetite:     user.riskAppetite,
    holdingPeriod:    `${avgHoldingMonths} months average`,

    // ❌ Never send:
    // - Stock names or tickers
    // - Exact quantities or amounts
    // - User name or email
    // - Account numbers
    // - Actual buy prices
  };
}

function getInvestmentBand(amount) {
  // Rounds to nearest band — AI gets no precise financial figures
  if (amount < 100000)  return 'under ₹1L';
  if (amount < 500000)  return '₹1L–5L';
  if (amount < 1000000) return '₹5L–10L';
  return 'above ₹10L';
}
```

---

## 12. Security Audit Logging

```javascript
// server/utils/auditLogger.js
// Separate from application logs — security events only

const auditLogger = winston.createLogger({
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: 'logs/audit.log',
      maxsize:  10 * 1024 * 1024,
      maxFiles: 90,  // keep 90 days of audit logs
    })
  ]
});

// Log all security-relevant events:
const AUDIT_EVENTS = {
  LOGIN_SUCCESS:       (userId, ip)         => ({ event: 'LOGIN_SUCCESS', userId, ip }),
  LOGIN_FAILED:        (email, ip)          => ({ event: 'LOGIN_FAILED', email: maskEmail(email), ip }),
  LOGOUT:              (userId)             => ({ event: 'LOGOUT', userId }),
  PASSWORD_CHANGED:    (userId)             => ({ event: 'PASSWORD_CHANGED', userId }),
  BROKER_CONNECTED:    (userId, broker)     => ({ event: 'BROKER_CONNECTED', userId, broker }),
  BROKER_DISCONNECTED: (userId, broker)     => ({ event: 'BROKER_DISCONNECTED', userId, broker }),
  GMAIL_CONNECTED:     (userId)             => ({ event: 'GMAIL_CONNECTED', userId }),
  ADMIN_LOGIN:         (userId, ip)         => ({ event: 'ADMIN_LOGIN', userId, ip }),
  ADMIN_ACTION:        (adminId, action)    => ({ event: 'ADMIN_ACTION', adminId, action }),
  REFRESH_TOKEN_REUSE: (userId, ip)         => ({ event: 'REFRESH_TOKEN_REUSE_DETECTED', userId, ip }),
  ACCOUNT_LOCKED:      (userId)             => ({ event: 'ACCOUNT_LOCKED', userId }),
  DATA_EXPORT:         (userId)             => ({ event: 'DATA_EXPORT_REQUESTED', userId }),
  ACCOUNT_DELETED:     (userId)             => ({ event: 'ACCOUNT_DELETED', userId }),
};

function maskEmail(email) {
  const [local, domain] = email.split('@');
  return `${local[0]}***@${domain}`;
}
```

---

## 13. VAPT Checklist — FinanceAI Specific

Run this before every major release:

### Authentication
- [ ] Brute force protection on login (rate limit + account lockout)
- [ ] Refresh token rotation — old token invalidated on use
- [ ] Refresh token reuse attack detection → force logout all sessions
- [ ] JWT not stored in localStorage (XSS-resistant httpOnly cookie)
- [ ] JWT expiry enforced server-side (not just checked on frontend)
- [ ] Password minimum complexity enforced
- [ ] Google OAuth token verified server-side (not trusted from client)

### Authorization
- [ ] Every DB query includes userId filter
- [ ] Admin role checked via middleware (not just in controller)
- [ ] IDOR tested: try accessing another user's expense/holding by ID
- [ ] Admin cannot read individual user financial data
- [ ] AI agent tools cannot escalate privileges

### Input Validation
- [ ] express-validator on every POST/PUT route
- [ ] express-mongo-sanitize removes $ operators
- [ ] xss-clean sanitizes string inputs
- [ ] File uploads: MIME type + magic bytes + size limit + extension check
- [ ] Stock tickers: regex whitelist only
- [ ] Mass assignment: explicit field whitelist on all updates

### API Security
- [ ] Rate limiting on all routes (global + per-feature)
- [ ] CORS: only frontend domain allowed
- [ ] All error responses use generic messages (no stack traces in production)
- [ ] API versioned at `/api/v1/` — breaking changes go to v2
- [ ] No sensitive data in URL parameters (tokens, IDs only, no financial values)

### Data Security
- [ ] Broker/Gmail tokens encrypted with AES-256-GCM at rest
- [ ] Passwords hashed with bcrypt-12 (never stored or logged in plaintext)
- [ ] Gemini receives only anonymized summaries — verified by code review
- [ ] Audit log captures all security events
- [ ] PII never appears in application logs

### Infrastructure
- [ ] HTTPS enforced, HTTP redirects to HTTPS
- [ ] HSTS header with 1-year max-age
- [ ] Security headers via Helmet (CSP, X-Frame-Options, X-Content-Type-Options)
- [ ] MongoDB Atlas: IP whitelist — only backend server IP allowed
- [ ] Environment variables validated on startup — app refuses to start if missing
- [ ] `.env` in `.gitignore` — never committed to repository
- [ ] Dependencies: run `npm audit` — fix HIGH and CRITICAL before deploy

### Session Management
- [ ] Logout clears both access and refresh token cookies
- [ ] "Logout all sessions" clears refresh token hash in DB
- [ ] Session invalidated immediately on password change
- [ ] Session invalidated immediately on account deletion

### Financial Data Specific
- [ ] AI inputs sanitized — no raw account numbers, balances, or tickers sent
- [ ] PDF upload: scanned for valid PDF magic bytes before processing
- [ ] Broker token decryption only happens server-side — never in a route accessible to frontend
- [ ] All transaction amounts validated as positive numbers with reasonable max

---

## 14. Dependency Security

```bash
# Run before every deploy
npm audit                    # list vulnerabilities
npm audit fix                # auto-fix safe upgrades
npm audit fix --force        # fix breaking-change upgrades (review carefully)

# Check for known malicious packages
npx is-my-node-vulnerable

# Keep dependencies updated
npm outdated                 # see what's behind
```

Add to CI/CD pipeline:
```yaml
# .github/workflows/security.yml
- name: Security audit
  run: npm audit --audit-level=high  # fail CI if HIGH or CRITICAL vulnerability found
```

---

## 15. Security Response Playbook

If a security issue is discovered:

**Suspected token breach:**
1. Immediately rotate `JWT_SECRET` and `JWT_REFRESH_SECRET` in env → redeploy (all sessions invalidated)
2. Run: `db.users.updateMany({}, { $unset: { refreshTokenHash: '' } })` → force all re-logins
3. Check audit logs for suspicious activity patterns
4. Notify affected users

**Suspected DB breach:**
1. Rotate `ENCRYPTION_KEY` is NOT possible without re-encrypting all tokens (plan for this)
2. Immediately revoke all broker OAuth tokens from the broker developer portal
3. Invalidate all Gmail OAuth tokens
4. Force password reset for all users
5. Check MongoDB Atlas access logs

**ENCRYPTION_KEY Rotation Plan (when needed):**
```javascript
// server/scripts/rotateEncryptionKey.js — one-time migration script
// Old key decrypts, new key re-encrypts, atomic update per document
// Run in maintenance window with DB backup first
```
