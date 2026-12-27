const ApiError = require('../utils/ApiError');

// Matches the ids the frontend builds, e.g. "don-claim-<24 hex>" or "drv-done-<24 hex>"
const ID_PATTERN = /^[a-z]{2,8}-[a-z]{2,8}-[a-f0-9]{24}$/;
const MAX_PER_REQUEST = 100;

/** Check a list of notification ids to dismiss; returns them de-duplicated. */
function parseNotificationIds(body = {}) {
  const { ids } = body;
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ApiError(400, 'ids must be a non-empty list');
  }
  if (ids.length > MAX_PER_REQUEST) {
    throw new ApiError(400, `At most ${MAX_PER_REQUEST} notifications can be dismissed at once`);
  }
  if (!ids.every((id) => typeof id === 'string' && ID_PATTERN.test(id))) {
    throw new ApiError(400, 'ids contains an invalid notification id');
  }
  return [...new Set(ids)];
}

function validateDismissNotifications(req, res, next) {
  try {
    req.validatedIds = parseNotificationIds(req.body);
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { parseNotificationIds, validateDismissNotifications, MAX_PER_REQUEST };
