// Server-side counterpart to client/src/utils/currency.js's formatINR — same
// Indian lakh/crore grouping (₹1,00,000), needed here for server-rendered
// content (email templates) where the frontend formatter isn't available.
function formatINR(amount) {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

module.exports = { formatINR };
