const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const User = require('../models/User');
const { NOTIFICATION_KINDS } = require('../models/Notification');
const notifyService = require('../services/notify.service');
const push = require('../services/push.service');

/** ids: an array of notification ids, at most 100. */
function readIds(value, { required = false } = {}) {
  if (value == null && !required) return null;
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) {
    throw new ApiError(400, 'ids must be a list of 1 to 100 notification ids.');
  }
  if (!value.every((id) => mongoose.isValidObjectId(id))) {
    throw new ApiError(400, 'One of the notification ids is not valid.');
  }
  return value.map(String);
}

/** GET /api/notifications?limit=  (limit=0 gives just the unread count) */
const list = asyncHandler(async (req, res) => {
  const limit = req.query.limit == null ? undefined : Math.max(0, Number(req.query.limit) || 0);
  const result = await notifyService.listFor(req.user._id, { limit });
  res.json(new ApiResponse(200, result, 'Notifications retrieved.'));
});

/** POST /api/notifications/read  { ids? }  — no ids marks everything read */
const markRead = asyncHandler(async (req, res) => {
  await notifyService.markRead(req.user._id, readIds(req.body?.ids));
  res.json(new ApiResponse(200, await notifyService.listFor(req.user._id, { limit: 0 }), 'Marked as read.'));
});

/** POST /api/notifications/dismiss  { ids } */
const dismiss = asyncHandler(async (req, res) => {
  await notifyService.dismiss(req.user._id, readIds(req.body?.ids, { required: true }));
  res.json(new ApiResponse(200, await notifyService.listFor(req.user._id, { limit: 0 }), 'Dismissed.'));
});

/** GET /api/notifications/push-key */
const pushKey = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { publicKey: await push.publicKey() }, 'Push key retrieved.'));
});

/** POST /api/notifications/push-subscriptions  { subscription } from PushManager.subscribe() */
const subscribe = asyncHandler(async (req, res) => {
  const saved = await push.subscribe(req.user._id, req.body?.subscription);
  if (!saved) throw new ApiError(400, 'That browser subscription is not valid.');
  res.status(201).json(new ApiResponse(201, { subscribed: true }, 'Alerts turned on for this device.'));
});

/** DELETE /api/notifications/push-subscriptions  { endpoint } */
const unsubscribe = asyncHandler(async (req, res) => {
  await push.unsubscribe(req.user._id, req.body?.endpoint);
  res.json(new ApiResponse(200, { subscribed: false }, 'Alerts turned off for this device.'));
});

/** GET /api/notifications/prefs */
const getPrefs = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, notifyService.prefsOf(req.user), 'Preferences retrieved.'));
});

/** PATCH /api/notifications/prefs  { alerts?: { kind: boolean }, nearbyKm?: number | null } */
const updatePrefs = asyncHandler(async (req, res) => {
  const { alerts, nearbyKm } = req.body || {};
  const user = await User.findById(req.user._id);
  const muted = new Set(user.notificationPrefs?.muted || []);

  if (alerts != null) {
    if (typeof alerts !== 'object' || Array.isArray(alerts)) throw new ApiError(400, 'alerts must be an object.');
    for (const [kind, on] of Object.entries(alerts)) {
      if (!NOTIFICATION_KINDS.includes(kind) || typeof on !== 'boolean') {
        throw new ApiError(400, `Unknown alert setting: ${kind}.`);
      }
      if (on) muted.delete(kind);
      else muted.add(kind);
    }
  }

  let km = user.notificationPrefs?.nearbyKm;
  if (nearbyKm !== undefined) {
    if (nearbyKm === null) km = undefined;
    else if (!Number.isFinite(Number(nearbyKm)) || Number(nearbyKm) < 1 || Number(nearbyKm) > 100) {
      throw new ApiError(400, 'Distance must be between 1 and 100 km.');
    } else km = Math.round(Number(nearbyKm));
  }

  user.notificationPrefs = { muted: [...muted], ...(km != null ? { nearbyKm: km } : {}) };
  await user.save({ validateBeforeSave: false });
  res.json(new ApiResponse(200, notifyService.prefsOf(user), 'Preferences saved.'));
});

module.exports = { list, markRead, dismiss, pushKey, subscribe, unsubscribe, getPrefs, updatePrefs };
