// Pure — see savingsAnalyzer.js header comment for the module convention.

/**
 * Category-level month-over-month deltas ("why did expenses change").
 * @param {Array<{category: string, total: number}>} currentRows
 * @param {Array<{category: string, total: number}>} previousRows
 * @returns {{ categories: Array, totalCurrent: number, totalPrevious: number, totalDelta: number }}
 */
function analyzeCategorySpending(currentRows, previousRows) {
  const currentByCategory = Object.fromEntries(currentRows.map((r) => [r.category, r.total]));
  const previousByCategory = Object.fromEntries(previousRows.map((r) => [r.category, r.total]));
  const allCategories = new Set([...Object.keys(currentByCategory), ...Object.keys(previousByCategory)]);

  const categories = [...allCategories].map((category) => {
    const current = currentByCategory[category] || 0;
    const previous = previousByCategory[category] || 0;
    const delta = current - previous;
    const deltaPct = previous > 0 ? (delta / previous) * 100 : null; // null — no prior spend to compare a % against
    return { category, current, previous, delta, deltaPct };
  });

  categories.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const totalCurrent = categories.reduce((sum, c) => sum + c.current, 0);
  const totalPrevious = categories.reduce((sum, c) => sum + c.previous, 0);

  return { categories, totalCurrent, totalPrevious, totalDelta: totalCurrent - totalPrevious };
}

module.exports = { analyzeCategorySpending };
