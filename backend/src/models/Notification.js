const mongoose = require('mongoose');

// What a notification is about; people choose per kind which ones alert them
const NOTIFICATION_KINDS = ['claims', 'deliveries', 'food', 'jobs', 'account', 'signups', 'reports'];

const NotificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: NOTIFICATION_KINDS, required: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, default: '', trim: true },
    // Where tapping it goes, inside the app
    link: { type: String, default: '' },
    tone: { type: String, enum: ['green', 'blue', 'amber', 'muted'], default: 'blue' },
    // Stops the same event being sent twice, e.g. a repeated "no driver yet"
    key: { type: String, default: null },
    readAt: { type: Date, default: null },
    dismissedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index(
  { userId: 1, key: 1 },
  { unique: true, partialFilterExpression: { key: { $type: 'string' } } }
);
// Old notifications clear themselves after 60 days
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

module.exports = mongoose.model('Notification', NotificationSchema);
module.exports.NOTIFICATION_KINDS = NOTIFICATION_KINDS;
