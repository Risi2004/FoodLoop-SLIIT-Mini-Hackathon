const express = require("express");
const controller = require("../controllers/pickup.controller");
const validation = require("../validations/pickup.validation");
const { authenticate, authorize, identify } = require("../middleware/auth.middleware");
const { USER_ROLES } = require("../config/constants");

const router = express.Router();

const driverOnly = [authenticate, authorize(USER_ROLES.DRIVER)];

// Public: the tracking ID is what gets shared for receipts. Only the driver
// doing the delivery also gets their live position back.
router.get("/tracking/:trackingId", identify, controller.getTracking);

router.get("/available", driverOnly, controller.getAvailable);
// "/my/:driverId" is kept for older clients; the id in the path is ignored
router.get(["/my", "/my/:driverId"], driverOnly, controller.getMyPickups);
router.post(
  "/:id/confirm",
  driverOnly,
  validation.confirmPickup,
  controller.confirmPickup
);
router.post("/:id/release", driverOnly, validation.releasePickup, controller.releasePickup);
router.post("/:id/collect", driverOnly, validation.collectPickup, controller.collectPickup);
router.patch(
  "/:id/location",
  driverOnly,
  validation.updateLocation,
  controller.updateLocation
);
router.post(
  "/:id/complete",
  driverOnly,
  validation.completePickup,
  controller.completePickup
);

module.exports = router;
