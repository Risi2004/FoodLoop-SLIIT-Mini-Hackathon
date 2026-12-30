const Notification = require('../models/Notification');
const { NOTIFICATION_KINDS } = require('../models/Notification');
const User = require('../models/User');
const push = require('./push.service');

const LIST_LIMIT = 50;

/**
 * Save a notification for each user and alert their devices.
 *   n = { kind, title, body, link, tone, key }
 * `key` makes it once-only per user: sending the same key again does nothing.
 * Never throws, so a failed notification can't undo the action behind it.
 * Returns how many were saved.
 */
async function notify(userIds, n) {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(String))];
  if (!ids.length) return 0;

  let saved = 0;
  try {
    const users = await User.find({ _id: { $in: ids } }).select('notificationPrefs').lean();
    const mutedBy = new Map(users.map((u) => [String(u._id), u.notificationPrefs?.muted || []]));

    for (const userId of ids) {
      if (!mutedBy.has(userId)) continue; // account no longer exists
      let doc;
      try {
        doc = await Notification.create({ userId, ...n, key: n.key || null });
      } catch (err) {
        if (err.code === 11000) continue; // already told them
        throw err;
      }
      saved += 1;
      if (!mutedBy.get(userId).includes(n.kind)) {
        // Not awaited: the push services can be slow and the request shouldn't wait
        push.sendToUser(userId, { title: n.title, body: n.body, link: n.link, tag: n.key || String(doc._id) });
      }
    }
  } catch (err) {
    console.error('[notify]', err.message);
  }
  return saved;
}

/** The latest notifications for one account, with how many are unread. */
async function listFor(userId, { limit = LIST_LIMIT } = {}) {
  const shown = { userId, dismissedAt: null };
  const [items, unread] = await Promise.all([
    limit > 0
      ? Notification.find(shown).sort({ createdAt: -1 }).limit(Math.min(limit, LIST_LIMIT)).lean()
      : [],
    Notification.countDocuments({ ...shown, readAt: null }),
  ]);
  return { items, unread };
}

/** Mark some (ids) or all of an account's notifications as read. */
async function markRead(userId, ids = null) {
  const filter = { userId, readAt: null };
  if (ids) filter._id = { $in: ids };
  await Notification.updateMany(filter, { readAt: new Date() });
}

/** Hide notifications from the list; they also count as read. */
async function dismiss(userId, ids) {
  const now = new Date();
  const mine = { userId, _id: { $in: ids } };
  await Notification.updateMany({ ...mine, readAt: null }, { readAt: now });
  await Notification.updateMany(mine, { dismissedAt: now });
}

/** Which kinds alert this account's devices, and how far "near you" reaches. */
function prefsOf(user) {
  const muted = user?.notificationPrefs?.muted || [];
  return {
    alerts: Object.fromEntries(NOTIFICATION_KINDS.map((k) => [k, !muted.includes(k)])),
    nearbyKm: user?.notificationPrefs?.nearbyKm ?? null,
  };
}

module.exports = { notify, listFor, markRead, dismiss, prefsOf, LIST_LIMIT };
