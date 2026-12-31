const mongoose = require('mongoose');
const Report = require('../models/Report');
const { REPORT_REASONS, PARTY_ROLES } = require('../models/Report');
const Pickup = require('../models/Pickup');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { notify } = require('./notify.service');
const { peopleOn, reportFiled } = require('./notificationEvents.service');

// Enough for genuine problems, too few to flood the admins
const MAX_REPORTS_PER_DAY = 5;

/**
 * File a report about someone else on a delivery the reporter was part of.
 *   { trackingId, about: 'donor' | 'receiver' | 'driver', reason, details }
 */
async function fileReport(reporter, { trackingId, about, reason, details }) {
  if (!PARTY_ROLES.includes(about)) throw new ApiError(400, 'Say who the problem was with.');
  if (!REPORT_REASONS[reason]) throw new ApiError(400, 'Choose what went wrong.');
  const text = String(details || '').trim();
  if (text.length > 1000) throw new ApiError(400, 'Keep the details under 1000 characters.');
  if (reason === 'other' && text.length < 5) throw new ApiError(400, 'Tell us what happened.');

  const pickup = await Pickup.findOne({ trackingId: String(trackingId || '') }).lean();
  if (!pickup) throw new ApiError(404, 'Delivery not found.');

  // Only people on this delivery can report, and only about someone else on it
  const people = await peopleOn(pickup);
  const me = String(reporter._id);
  const reporterRole = PARTY_ROLES.find((role) => people[role] && String(people[role]) === me);
  if (!reporterRole) throw new ApiError(403, 'You can only report problems on your own deliveries.');
  if (about === reporterRole) throw new ApiError(400, 'Choose someone else on this delivery.');
  if (!people[about]) {
    throw new ApiError(400, about === 'driver' ? 'No driver took this delivery.' : 'That person isn’t on this delivery.');
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  if ((await Report.countDocuments({ reporterId: reporter._id, createdAt: { $gte: since } })) >= MAX_REPORTS_PER_DAY) {
    throw new ApiError(429, 'You’ve sent several reports today. Contact us directly if there’s more.');
  }
  const duplicate = await Report.exists({ reporterId: reporter._id, pickupId: pickup._id, aboutRole: about, status: 'open' });
  if (duplicate) throw new ApiError(409, 'You’ve already reported this. An admin will look at it.');

  const report = await Report.create({
    reporterId: reporter._id,
    reporterRole,
    pickupId: pickup._id,
    trackingId: pickup.trackingId,
    itemLabel: pickup.itemLabel,
    aboutRole: about,
    aboutUserId: people[about],
    reason,
    details: text,
  });
  await reportFiled(report);
  return report;
}

const PERSON_FIELDS = 'email role status businessName receiverName driverName contactNo';

/** Reports for the admin list, newest first, with who sent them and who they're about. */
async function listReports({ status = 'open' } = {}) {
  if (!['open', 'resolved'].includes(status)) throw new ApiError(400, 'Unknown report status.');
  const reports = await Report.find({ status })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('reporterId', PERSON_FIELDS)
    .populate('aboutUserId', PERSON_FIELDS)
    .lean({ virtuals: true });
  return reports.map(({ reporterId, aboutUserId, ...report }) => ({
    ...report,
    reasonLabel: REPORT_REASONS[report.reason],
    reporter: person(reporterId),
    about: person(aboutUserId),
  }));
}

function person(user) {
  if (!user) return null;
  return {
    _id: user._id,
    email: user.email,
    role: user.role,
    status: user.status || 'VERIFIED',
    contactNo: user.contactNo || '',
    name: user.businessName || user.receiverName || user.driverName || user.email,
  };
}

/** Close a report and tell the person who sent it what was done. */
async function resolveReport(reportId, note) {
  if (!mongoose.isValidObjectId(reportId)) throw new ApiError(404, 'Report not found.');
  const text = String(note || '').trim();
  if (!text) throw new ApiError(400, 'Say what was done. The person who reported it will see this.');
  if (text.length > 500) throw new ApiError(400, 'Keep it under 500 characters.');

  const report = await Report.findOneAndUpdate(
    { _id: reportId, status: 'open' },
    { status: 'resolved', resolution: text, resolvedAt: new Date() },
    { new: true }
  );
  if (!report) {
    throw new ApiError((await Report.exists({ _id: reportId })) ? 409 : 404, 'This report is already closed.');
  }

  const reporter = await User.findById(report.reporterId).select('role').lean();
  const home = { DONOR: '/donor', RECEIVER: '/receiver', DRIVER: '/driver' }[reporter?.role] || '/';
  await notify(report.reporterId, {
    kind: 'account',
    title: `We looked into your report about ${report.itemLabel || 'a delivery'}`,
    body: text,
    link: home,
    tone: 'blue',
    key: `report:${report._id}:resolved`,
  });
  return report;
}

module.exports = { fileReport, listReports, resolveReport, REPORT_REASONS };
