const asyncHandler = require("../utils/asyncHandler");
const pickupService = require("../services/pickup.service");
const driverService = require("../services/driver.service");

/** The acting driver always comes from the token, never from the request. */
async function currentDriverId(req) {
  const driver = await driverService.ensureDriverForUser(req.user);
  return driver._id;
}

const getAvailable = asyncHandler(async (req, res) => {
  const result = await pickupService.getAvailablePickups();
  res.json(result);
});

const getMyPickups = asyncHandler(async (req, res) => {
  const result = await pickupService.getDriverPickups(await currentDriverId(req));
  res.json(result);
});

const getTracking = asyncHandler(async (req, res) => {
  const pickup = await pickupService.getTrackingDetails(req.params.trackingId);
  res.json(pickup);
});

const confirmPickup = asyncHandler(async (req, res) => {
  const pickup = await pickupService.confirmPickup(
    req.params.id,
    await currentDriverId(req)
  );
  res.json(pickup);
});

const updateLocation = asyncHandler(async (req, res) => {
  const pickup = await pickupService.updateDriverLocation(
    req.params.id,
    await currentDriverId(req),
    { lat: req.body.lat, lng: req.body.lng }
  );
  res.json(pickup);
});

const completePickup = asyncHandler(async (req, res) => {
  const pickup = await pickupService.completePickup(
    req.params.id,
    await currentDriverId(req)
  );
  res.json(pickup);
});

module.exports = {
  getAvailable,
  getMyPickups,
  getTracking,
  confirmPickup,
  updateLocation,
  completePickup,
};
