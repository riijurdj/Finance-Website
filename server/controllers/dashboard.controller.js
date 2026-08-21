const dashboardService = require('../services/dashboard.service');
const dashboardExportService = require('../services/dashboardExport.service');

const getSummary = async (req, res, next) => {
  try {
    const summary = await dashboardService.getSummary(req.user._id, req.query.period);
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
};

/** GET /dashboard/export?format=xlsx|pdf — Excel or PDF dashboard report, same data as getSummary() */
const exportDashboard = async (req, res, next) => {
  try {
    const summary = await dashboardService.getSummary(req.user._id);
    if (req.query.format === 'pdf') {
      const buffer = await dashboardExportService.buildPdfBuffer(summary);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="financeai-dashboard.pdf"');
      return res.status(200).send(buffer);
    }
    const buffer = await dashboardExportService.buildExcelBuffer(summary);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="financeai-dashboard.xlsx"');
    return res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
};

module.exports = { getSummary, exportDashboard };
