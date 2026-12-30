const adminService = require('../services/admin.service');
const reportService = require('../services/report.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

/**
 * @route  GET /api/admin/accounts?status=PENDING&role=DRIVER
 * @access Private (ADMIN)
 */
const listAccounts = asyncHandler(async (req, res) => {
  const accounts = await adminService.listAccounts({
    status: req.query.status ? String(req.query.status).toUpperCase() : undefined,
    role: req.query.role ? String(req.query.role).toUpperCase() : undefined,
  });
  res.status(200).json(new ApiResponse(200, { accounts }, 'Accounts retrieved.'));
});

/**
 * @route  POST /api/admin/accounts/:id/:action   (approve | reject | suspend | reinstate)
 * @body   { reason } — required to reject or suspend
 * @access Private (ADMIN)
 */
const reviewAccount = asyncHandler(async (req, res) => {
  // cleanup: what suspending closed, e.g. { withdrawnDonations, cancelledDeliveries, stillOnTheWay }
  const { user, cleanup } = await adminService.reviewAccount(req.params.id, req.params.action, req.body?.reason);
  res.status(200).json(new ApiResponse(200, { user, cleanup }, 'Account updated.'));
});

/**
 * @route  GET /api/admin/overview
 * @access Private (ADMIN)
 */
const getOverview = asyncHandler(async (req, res) => {
  const overview = await adminService.overview();
  res.status(200).json(new ApiResponse(200, overview, 'Overview retrieved.'));
});

/**
 * @route  GET /api/admin/reports?status=open|resolved
 * @access Private (ADMIN)
 */
const listReports = asyncHandler(async (req, res) => {
  const reports = await reportService.listReports({ status: req.query.status ? String(req.query.status) : undefined });
  res.status(200).json(new ApiResponse(200, { reports }, 'Reports retrieved.'));
});

/**
 * @route  POST /api/admin/reports/:id/resolve  { note }
 * @access Private (ADMIN)
 */
const resolveReport = asyncHandler(async (req, res) => {
  const report = await reportService.resolveReport(req.params.id, req.body?.note);
  res.status(200).json(new ApiResponse(200, { report }, 'Report closed.'));
});

module.exports = { listAccounts, reviewAccount, getOverview, listReports, resolveReport };
