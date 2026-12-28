const mongoose = require("mongoose");
const ApiError = require("../utils/ApiError");

function validateObjectId(value, label) {
  if (!value) {
    throw new ApiError(400, `${label} is required`);
  }
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new ApiError(400, `${label} is invalid`);
  }
}

function requirePickupId(req, res, next) {
  try {
    validateObjectId(req.params.id, "Pickup id");
    next();
  } catch (error) {
    next(error);
  }
}

/** Checks a { lat, lng, accuracy } location; `required` decides if it may be absent. */
function checkLocation(body, required) {
  const present = body?.lat != null || body?.lng != null;
  if (!present) {
    if (required) throw new ApiError(400, "Valid lat and lng are required");
    return;
  }
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new ApiError(400, "Valid lat and lng are required");
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new ApiError(400, "lat/lng out of range");
  }
  if (body.accuracy != null) {
    const accuracy = Number(body.accuracy);
    if (!Number.isFinite(accuracy) || accuracy < 0) {
      throw new ApiError(400, "accuracy must be a positive number of metres");
    }
  }
}

function pickupWithLocation(required) {
  return (req, res, next) => {
    try {
      validateObjectId(req.params.id, "Pickup id");
      checkLocation(req.body, required);
      if (req.body?.force != null && typeof req.body.force !== "boolean") {
        throw new ApiError(400, "force must be true or false");
      }
      if (req.body?.code != null && !/^\d{4}$/.test(String(req.body.code).trim())) {
        throw new ApiError(400, "The handover code is 4 digits");
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  confirmPickup: pickupWithLocation(false),
  releasePickup: requirePickupId,
  collectPickup: pickupWithLocation(false),
  completePickup: pickupWithLocation(false),
  updateLocation: pickupWithLocation(true),
};
