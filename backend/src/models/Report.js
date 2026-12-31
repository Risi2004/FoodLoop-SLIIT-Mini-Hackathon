const mongoose = require('mongoose');

// What went wrong, in the words the reporter picks from
const REPORT_REASONS = {
  no_show: 'Didn’t turn up',
  late: 'Much later than agreed',
  food_quality: 'Food was spoiled or unsafe',
  wrong_food: 'Less or different food than promised',
  behaviour: 'Rude or unsafe behaviour',
  other: 'Something else',
};
const PARTY_ROLES = ['donor', 'receiver', 'driver'];

/** Someone on a delivery telling the admins about a problem with another person on it. */
const ReportSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reporterRole: { type: String, enum: PARTY_ROLES, required: true },
    pickupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pickup', required: true },
    trackingId: { type: String, required: true },
    itemLabel: { type: String, default: '' },
    aboutRole: { type: String, enum: PARTY_ROLES, required: true },
    aboutUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, enum: Object.keys(REPORT_REASONS), required: true },
    details: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
    // What the admin did, shown to the reporter
    resolution: { type: String, trim: true, maxlength: 500, default: '' },
    resolvedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

module.exports = mongoose.model('Report', ReportSchema);
module.exports.REPORT_REASONS = REPORT_REASONS;
module.exports.PARTY_ROLES = PARTY_ROLES;
