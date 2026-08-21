const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { formatINR } = require('../utils/indianFormat');

// Sprint 6 — dashboard export (Excel + PDF). Pure report-formatting over an
// already-fetched dashboard.service.js getSummary() result — no DB access,
// no req/res, so this stays a plain function module (like analytics/)
// rather than a DI-constructed service class.

// Matches action.service.js's existing convention of en-IN date formatting
// for user-facing text (toLocaleDateString), rather than introducing a new
// timezone-aware formatting utility that doesn't exist server-side yet.
function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN');
}

function formatGeneratedAt() {
  return new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
}

function summaryRows(summary) {
  return [
    ['Net Worth', summary.netWorthIsSet ? formatINR(summary.netWorth) : 'Not set'],
    ['Cash & Bank', formatINR(summary.assetsBreakdown.cash)],
    ['Investments', formatINR(summary.assetsBreakdown.investments)],
    ['Other Assets', formatINR(summary.assetsBreakdown.other)],
    ['Liabilities', formatINR(summary.liabilitiesTotal)],
    ['This Month Income', formatINR(summary.thisMonthIncome)],
    ['This Month Expenses', formatINR(summary.thisMonthExpenses)],
    ['Portfolio Invested', formatINR(summary.portfolioPnL.invested)],
    ['Portfolio Current Value', formatINR(summary.portfolioPnL.current)],
    ['Portfolio P&L', `${formatINR(summary.portfolioPnL.pnl)} (${summary.portfolioPnL.pnlPct.toFixed(2)}%)`],
  ];
}

async function buildExcelBuffer(summary) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'FinanceAI';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [{ header: 'Metric', key: 'metric', width: 28 }, { header: 'Value', key: 'value', width: 22 }];
  summarySheet.addRows(summaryRows(summary));
  summarySheet.getRow(1).font = { bold: true };

  const cashFlowSheet = workbook.addWorksheet('Cash Flow');
  cashFlowSheet.columns = [
    { header: 'Month', key: 'month', width: 12 },
    { header: 'Income', key: 'income', width: 16 },
    { header: 'Expense', key: 'expense', width: 16 },
  ];
  summary.cashFlowChart.forEach((row) => cashFlowSheet.addRow(row));
  cashFlowSheet.getRow(1).font = { bold: true };

  const activitySheet = workbook.addWorksheet('Recent Activity');
  activitySheet.columns = [
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Type', key: 'type', width: 10 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Description', key: 'description', width: 30 },
    { header: 'Amount', key: 'amount', width: 14 },
  ];
  summary.recentActivity.forEach((tx) =>
    activitySheet.addRow({
      date: formatDate(tx.date),
      type: tx.type,
      category: tx.category || 'Uncategorized',
      description: tx.description || '',
      amount: formatINR(tx.amount),
    })
  );
  activitySheet.getRow(1).font = { bold: true };

  return workbook.xlsx.writeBuffer();
}

function writePdfSummarySection(doc, summary) {
  doc.fontSize(16).text('FinanceAI Dashboard Summary', { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(9).fillColor('gray').text(`Generated ${formatGeneratedAt()} IST`);
  doc.fillColor('black').moveDown(1);

  doc.fontSize(12);
  for (const [label, value] of summaryRows(summary)) {
    doc.text(`${label}: ${value}`);
  }
  doc.moveDown(1);
}

function writePdfCashFlowSection(doc, summary) {
  doc.fontSize(13).text('Cash Flow', { underline: true });
  doc.fontSize(10).moveDown(0.5);
  for (const row of summary.cashFlowChart) {
    doc.text(`${row.month}  —  Income: ${formatINR(row.income)}   Expense: ${formatINR(row.expense)}`);
  }
  doc.moveDown(1);
}

function writePdfActivitySection(doc, summary) {
  doc.fontSize(13).text('Recent Activity', { underline: true });
  doc.fontSize(10).moveDown(0.5);
  for (const tx of summary.recentActivity) {
    doc.text(
      `${formatDate(tx.date)}  —  ${tx.type === 'income' ? '+' : '-'}${formatINR(tx.amount)}  ` +
      `${tx.category || 'Uncategorized'}${tx.description ? ` (${tx.description})` : ''}`
    );
  }
}

function buildPdfBuffer(summary) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    writePdfSummarySection(doc, summary);
    writePdfCashFlowSection(doc, summary);
    writePdfActivitySection(doc, summary);

    doc.end();
  });
}

module.exports = { buildExcelBuffer, buildPdfBuffer };
