const ApiError = require('../utils/ApiError');

const LIMITS = { name: 120, contactNo: 30, address: 300 };
const PHONE_PATTERN = /^[+\d\s()-]*$/;

/**
 * Pick out and check the profile fields a donor or receiver may change about
 * themselves. Email and role are never accepted here: email is the login.
 * Returns the trimmed updates; throws a 400 ApiError listing every problem.
 */
function parseProfileUpdates(body = {}) {
  const updates = {};
  const errors = [];

  for (const field of Object.keys(LIMITS)) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string') {
      errors.push(`${field} must be text`);
      continue;
    }
    const value = body[field].trim();
    if (value.length > LIMITS[field]) {
      errors.push(`${field} must be ${LIMITS[field]} characters or fewer`);
      continue;
    }
    updates[field] = value;
  }

  if (updates.name !== undefined && !updates.name) {
    errors.push('name cannot be empty');
  }
  if (updates.contactNo && !PHONE_PATTERN.test(updates.contactNo)) {
    errors.push('contactNo may only contain digits, spaces, +, - and brackets');
  }
  if (errors.length === 0 && Object.keys(updates).length === 0) {
    errors.push('No profile fields to update');
  }

  if (errors.length > 0) {
    throw new ApiError(400, errors.join('. '));
  }
  return updates;
}

function validateUpdateMyProfile(req, res, next) {
  try {
    req.validatedUpdates = parseProfileUpdates(req.body);
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { parseProfileUpdates, validateUpdateMyProfile, LIMITS };
