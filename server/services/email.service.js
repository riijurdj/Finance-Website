const defaultResendAdapter = require('../adapters/resend.adapter');
const logger = require('../utils/logger');
const { formatINR } = require('../utils/indianFormat');

const ACCENT = '#0a6cff';
const NEGATIVE = '#e5484d';
const WARNING = '#c77400';

// `name` is free-text (a user can put anything in their profile name), unlike
// `category` which is always one of EXPENSE_CATEGORIES — escape it before
// interpolating into HTML. Low real-world impact since a user could only ever
// inject into an email sent to their own inbox, but cheap to close properly.
function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function budgetAlertHTML({ name, category, limit, spent, pct, threshold }) {
  const color = threshold >= 90 ? NEGATIVE : WARNING;
  const label = threshold >= 90 ? 'critical' : 'heads up';
  return `
    <div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <p style="color: ${ACCENT}; font-weight: 700; font-size: 14px; letter-spacing: 0.02em; text-transform: uppercase; margin: 0 0 16px;">FinanceAI</p>
      <h1 style="font-size: 20px; margin: 0 0 8px; color: #111;">Budget ${label}: ${category}</h1>
      <p style="color: #555; font-size: 14px; line-height: 1.5; margin: 0 0 20px;">
        Hi ${escapeHTML(name)}, you've spent <strong>${formatINR(spent)}</strong> of your
        <strong>${formatINR(limit)}</strong> ${category} budget this month
        — that's <strong style="color: ${color};">${Math.round(pct)}%</strong>.
      </p>
      <div style="height: 10px; border-radius: 999px; background: #eee; overflow: hidden; margin-bottom: 20px;">
        <div style="height: 100%; width: ${Math.min(pct, 100)}%; background: ${color};"></div>
      </div>
      <p style="color: #888; font-size: 12px; margin: 0;">
        You're getting this because a budget you set in FinanceAI crossed ${threshold}% of its limit.
      </p>
    </div>
  `;
}

function stockAlertHTML({ name, ticker, stockName, currentPrice, direction, threshold }) {
  const crossedAbove = direction === 'above';
  const color = crossedAbove ? '#1a9c5b' : NEGATIVE;
  return `
    <div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <p style="color: ${ACCENT}; font-weight: 700; font-size: 14px; letter-spacing: 0.02em; text-transform: uppercase; margin: 0 0 16px;">FinanceAI</p>
      <h1 style="font-size: 20px; margin: 0 0 8px; color: #111;">Price alert: ${escapeHTML(ticker)}</h1>
      <p style="color: #555; font-size: 14px; line-height: 1.5; margin: 0 0 20px;">
        Hi ${escapeHTML(name)}, <strong>${escapeHTML(stockName)}</strong> (${escapeHTML(ticker)}) has
        ${crossedAbove ? 'risen above' : 'fallen below'} your alert threshold of
        <strong style="color: ${color};">${formatINR(threshold)}</strong> — it's currently trading at
        <strong>${formatINR(currentPrice)}</strong>.
      </p>
      <p style="color: #888; font-size: 12px; margin: 0;">
        You're getting this because you set a price alert on this stock in your FinanceAI watchlist. This is
        not investment advice — always do your own research before buying or selling.
      </p>
    </div>
  `;
}

function ipoReminderHTML({ name, symbol, expectedDate, priceRange }) {
  const dateLabel = expectedDate ? new Date(expectedDate).toLocaleDateString('en-IN') : 'soon';
  return `
    <div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <p style="color: ${ACCENT}; font-weight: 700; font-size: 14px; letter-spacing: 0.02em; text-transform: uppercase; margin: 0 0 16px;">FinanceAI</p>
      <h1 style="font-size: 20px; margin: 0 0 8px; color: #111;">IPO reminder: ${escapeHTML(name)}</h1>
      <p style="color: #555; font-size: 14px; line-height: 1.5; margin: 0 0 20px;">
        <strong>${escapeHTML(name)}</strong>${symbol ? ` (${escapeHTML(symbol)})` : ''} is expected on
        <strong>${dateLabel}</strong>${priceRange ? ` — price range ${escapeHTML(priceRange)}` : ''}.
      </p>
      <p style="color: #888; font-size: 12px; margin: 0;">
        You're getting this because you're tracking this IPO in FinanceAI. This is not investment advice —
        always do your own research before applying.
      </p>
    </div>
  `;
}

class EmailService {
  constructor(resendAdapter = defaultResendAdapter) {
    this.resendAdapter = resendAdapter;
  }

  // Failures never propagate — a broken email provider must not block the
  // transaction-save flow that triggers this (NFR-REL-02 graceful degradation,
  // same posture as ai.service.js's #callGemini).
  async sendBudgetAlertEmail(user, { category, limit, spent, pct, threshold }) {
    try {
      await this.resendAdapter.sendEmail({
        to: user.email,
        subject: `Budget alert: ${category} is at ${Math.round(pct)}%`,
        html: budgetAlertHTML({ name: user.name, category, limit, spent, pct, threshold }),
      });
      return true;
    } catch (err) {
      logger.warn('Budget alert email failed to send', { userId: user._id, category, threshold, error: err.message });
      return false;
    }
  }

  // Sprint 6 — same graceful-degradation posture: a failed send must never
  // block the stockAlert cron job's pass over the rest of the watchlist.
  async sendStockAlertEmail(user, { ticker, stockName, currentPrice, direction, threshold }) {
    try {
      await this.resendAdapter.sendEmail({
        to: user.email,
        subject: `Price alert: ${ticker} is ${direction === 'above' ? 'above' : 'below'} ${formatINR(threshold)}`,
        html: stockAlertHTML({ name: user.name, ticker, stockName, currentPrice, direction, threshold }),
      });
      return true;
    } catch (err) {
      logger.warn('Stock alert email failed to send', { userId: user._id, ticker, error: err.message });
      return false;
    }
  }

  // Sprint 6 — IPO Tracker reminders. Same graceful-degradation posture.
  async sendIpoReminderEmail(user, { name, symbol, expectedDate, priceRange }) {
    try {
      await this.resendAdapter.sendEmail({
        to: user.email,
        subject: `IPO reminder: ${name}`,
        html: ipoReminderHTML({ name, symbol, expectedDate, priceRange }),
      });
      return true;
    } catch (err) {
      logger.warn('IPO reminder email failed to send', { userId: user._id, name, error: err.message });
      return false;
    }
  }
}

const emailService = new EmailService();
module.exports = emailService;
module.exports.EmailService = EmailService;
