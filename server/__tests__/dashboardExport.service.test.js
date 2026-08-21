const ExcelJS = require('exceljs');
const { buildExcelBuffer, buildPdfBuffer } = require('../services/dashboardExport.service');

const SUMMARY = {
  netWorth: 150000,
  netWorthIsSet: true,
  assetsBreakdown: { cash: 100000, investments: 60000, other: 0 },
  liabilitiesTotal: 10000,
  thisMonthExpenses: 12000,
  thisMonthIncome: 80000,
  portfolioPnL: { invested: 50000, current: 60000, pnl: 10000, pnlPct: 20 },
  cashFlowChart: [
    { month: '2026-07', income: 80000, expense: 15000 },
    { month: '2026-08', income: 80000, expense: 12000 },
  ],
  recentActivity: [
    { date: new Date('2026-08-15'), type: 'expense', category: 'Shopping', description: 'Shoes', amount: 2500 },
    { date: new Date('2026-08-10'), type: 'income', category: 'Salary', description: '', amount: 80000 },
  ],
};

describe('dashboardExport.service.buildExcelBuffer', () => {
  it('produces a real workbook with Summary, Cash Flow, and Recent Activity sheets', async () => {
    const buffer = await buildExcelBuffer(SUMMARY);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    const sheetNames = workbook.worksheets.map((s) => s.name);
    expect(sheetNames).toEqual(['Summary', 'Cash Flow', 'Recent Activity']);

    const summarySheet = workbook.getWorksheet('Summary');
    const netWorthRow = summarySheet.getRow(2);
    expect(netWorthRow.getCell(1).value).toBe('Net Worth');
    expect(netWorthRow.getCell(2).value).toContain('1,50,000');

    const cashFlowSheet = workbook.getWorksheet('Cash Flow');
    expect(cashFlowSheet.rowCount).toBe(3); // header + 2 months
    expect(cashFlowSheet.getRow(2).getCell(1).value).toBe('2026-07');

    const activitySheet = workbook.getWorksheet('Recent Activity');
    expect(activitySheet.rowCount).toBe(3); // header + 2 transactions
    expect(activitySheet.getRow(2).getCell(3).value).toBe('Shopping');
  });

  it('shows "Not set" for net worth when netWorthIsSet is false', async () => {
    const buffer = await buildExcelBuffer({ ...SUMMARY, netWorthIsSet: false });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const summarySheet = workbook.getWorksheet('Summary');
    expect(summarySheet.getRow(2).getCell(2).value).toBe('Not set');
  });

  it('handles an empty cash flow / recent activity gracefully (brand-new user)', async () => {
    const emptySummary = { ...SUMMARY, cashFlowChart: [], recentActivity: [] };
    const buffer = await buildExcelBuffer(emptySummary);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    expect(workbook.getWorksheet('Cash Flow').rowCount).toBe(1); // header only
    expect(workbook.getWorksheet('Recent Activity').rowCount).toBe(1);
  });
});

describe('dashboardExport.service.buildPdfBuffer', () => {
  it('produces a valid PDF buffer', async () => {
    const buffer = await buildPdfBuffer(SUMMARY);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.slice(0, 4).toString()).toBe('%PDF');
    expect(buffer.length).toBeGreaterThan(100);
  });

  it('does not throw for an empty cash flow / recent activity summary', async () => {
    const emptySummary = { ...SUMMARY, cashFlowChart: [], recentActivity: [] };
    await expect(buildPdfBuffer(emptySummary)).resolves.toBeInstanceOf(Buffer);
  });
});
