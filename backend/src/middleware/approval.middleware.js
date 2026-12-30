const tokenService = require('../services/token.service');
const User = require('../models/User');
const { ACCOUNT_STATUS } = require('../config/constants');

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const MESSAGES = {
  [ACCOUNT_STATUS.PENDING]:
    'Your account is waiting for approval. You can do this once a FoodLoop admin approves it.',
  [ACCOUNT_STATUS.REJECTED]:
    'Your account was not approved, so it can’t do this. Please contact FoodLoop support.',
  [ACCOUNT_STATUS.SUSPENDED]: 'Your account has been suspended.',
};

/**
 * Mounted in front of the donation and pickup routes. An account that isn't
 * approved can still look, but can't post food, claim it or take a delivery;
 * a suspended one is turned away entirely, even with a token issued earlier.
 *
 * Requests without a token pass through: the routes themselves decide whether
 * they need one.
 */
const requireApproved = async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();

  let user;
  try {
    const decoded = tokenService.verifyToken(header.split(' ')[1]);
    user = await User.findById(decoded.id).select('status').lean();
  } catch {
    return next(); // a bad token is the route's own auth to reject
  }
  if (!user) return next();

  const status = user.status || ACCOUNT_STATUS.VERIFIED;
  if (status === ACCOUNT_STATUS.VERIFIED) return next();
  if (status !== ACCOUNT_STATUS.SUSPENDED && READ_METHODS.has(req.method)) return next();

  // Sent as both `message` (ApiError routes) and `error` (the donation routes'
  // older shape), so every screen shows the reason instead of a generic failure
  const message = MESSAGES[status] || MESSAGES[ACCOUNT_STATUS.PENDING];
  return res.status(403).json({ success: false, statusCode: 403, message, error: message });
};

module.exports = { requireApproved };
