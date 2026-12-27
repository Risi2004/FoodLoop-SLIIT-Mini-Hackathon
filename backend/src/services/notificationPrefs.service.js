const User = require('../models/User');
const ApiError = require('../utils/ApiError');

// Only the most recent dismissals matter: older notifications drop off the list anyway
const KEEP = 300;

/** Merge newly dismissed ids into a stored list, newest last, capped at KEEP. */
function mergeDismissed(existing = [], added = []) {
  const addedSet = new Set(added);
  const merged = [...existing.filter((id) => !addedSet.has(id)), ...added];
  return merged.slice(-KEEP);
}

async function getDismissed(userId) {
  const user = await User.findById(userId).select('+dismissedNotifications');
  if (!user) throw new ApiError(404, 'User profile not found.');
  return user.dismissedNotifications || [];
}

async function dismiss(userId, ids) {
  const current = await getDismissed(userId);
  const next = mergeDismissed(current, ids);
  await User.updateOne({ _id: userId }, { $set: { dismissedNotifications: next } });
  return next;
}

module.exports = { mergeDismissed, getDismissed, dismiss, KEEP };
