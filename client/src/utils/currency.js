/**
 * Formats a number as INR using the Indian lakh/crore grouping (₹1,00,000).
 */
export function formatINR(amount) {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
