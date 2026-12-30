const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const { authenticate } = require('../middleware/auth.middleware');
const reportService = require('../services/report.service');

const router = express.Router();

/**
 * POST /api/reports  { trackingId, about, reason, details }
 * Anyone on a delivery can report a problem with someone else on it.
 */
router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const report = await reportService.fileReport(req.user, req.body || {});
    res.status(201).json(new ApiResponse(201, { reportId: report._id }, 'Thanks. An admin will look into it.'));
  })
);

module.exports = router;
