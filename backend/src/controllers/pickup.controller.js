const asyncHandler = require("../utils/asyncHandler");
const pickupService = require("../services/pickup.service");
const driverService = require("../services/driver.service");

/** The acting driver always comes from the token, never from the request. */
async function currentDriverId(req) {
  const driver = await driverService.ensureDriverForUser(req.user);
  return driver._id;
}

/** The signed-in driver's id, or null for anyone else (tracking is public). */
async function viewerDriverId(req) {
  if (String(req.user?.role || "").toUpperCase() !== "DRIVER") return null;
  try {
    return await currentDriverId(req);
  } catch {
    return null;
  }
}

/** Where the driver is right now, if the app sent it ({ lat, lng, accuracy }). */
function locationFrom(source) {
  if (source?.lat == null || source?.lng == null) return null;
  return { lat: source.lat, lng: source.lng, accuracy: source.accuracy };
}

const getAvailable = asyncHandler(async (req, res) => {
  // ?lat=&lng= sorts the board nearest first
  const result = await pickupService.getAvailablePickups(locationFrom(req.query));
  res.json(result);
});

const getMyPickups = asyncHandler(async (req, res) => {
  const result = await pickupService.getDriverPickups(await currentDriverId(req));
  res.json(result);
});

const getTracking = asyncHandler(async (req, res) => {
  const pickup = await pickupService.getTrackingDetails(req.params.trackingId, {
    driverId: await viewerDriverId(req),
    userId: req.user?._id || null,
  });
  res.json(pickup);
});

const confirmPickup = asyncHandler(async (req, res) => {
  const pickup = await pickupService.confirmPickup(
    req.params.id,
    await currentDriverId(req),
    locationFrom(req.body)
  );
  res.json(pickup);
});

const releasePickup = asyncHandler(async (req, res) => {
  const pickup = await pickupService.releasePickup(req.params.id, await currentDriverId(req));
  res.json(pickup);
});

const collectPickup = asyncHandler(async (req, res) => {
  const pickup = await pickupService.collectPickup(req.params.id, await currentDriverId(req), {
    location: locationFrom(req.body),
    force: req.body?.force === true,
    code: req.body?.code,
  });
  res.json(pickup);
});

const updateLocation = asyncHandler(async (req, res) => {
  const pickup = await pickupService.updateDriverLocation(
    req.params.id,
    await currentDriverId(req),
    locationFrom(req.body)
  );
  res.json(pickup);
});

const completePickup = asyncHandler(async (req, res) => {
  const pickup = await pickupService.completePickup(req.params.id, await currentDriverId(req), {
    location: locationFrom(req.body),
    force: req.body?.force === true,
    code: req.body?.code,
  });
  res.json(pickup);
});

module.exports = {
  getAvailable,
  getMyPickups,
  getTracking,
  confirmPickup,
  releasePickup,
  collectPickup,
  updateLocation,
  completePickup,
};
