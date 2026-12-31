const crypto = require("crypto");
const Pickup = require("../models/Pickup");
const Driver = require("../models/Driver");
const DonationClaim = require("../models/DonationClaim");
const Donation = require("../models/Donation");
const Donor = require("../models/Donor");
const Receiver = require("../models/Receiver");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const { haversineKm } = require("../utils/geo");
const { checkDriverWindow } = require("./deliveryWindow.service");
const notificationEvents = require("./notificationEvents.service");

/**
 * A delivery moves through these stages:
 *   available  -> a receiver has claimed food and it needs a driver
 *   assigned   -> a driver accepted and is heading to the donor
 *   in_transit -> the driver collected the food and is heading to the receiver
 *   completed  -> handed over
 *   expired    -> the food passed its expiry before it was delivered
 *   cancelled  -> the donor withdrew the food or the receiver cancelled,
 *                 before it was collected
 */
const ACTIVE_STATUSES = ["assigned", "in_transit"];
const OPEN_CLAIM_STATUSES = ["pending", "approved", "picked_up"];

// How close the driver must be to the donor or receiver before the app stops
// asking "are you sure?". Phone GPS in a city is often 50-100 m out.
const ARRIVAL_RADIUS_KM = 0.3;
// Fixes rougher than this (wi-fi or cell-tower guesses) are not stored
const MAX_ACCURACY_M = 150;
// A driver who accepted a job but hasn't collected it this long after, and
// hasn't sent a position for a while, has probably given up: the job goes back
// on the board so the food isn't stranded
const STALE_ASSIGNED_MIN = 45;
const SILENT_MIN = 15;
// Jobs a driver or someone else can still call off: the food hasn't moved yet
const UNCOLLECTED = ["available", "assigned"];
// Average city speed for time estimates
const CITY_SPEED_KMH = 25;

function etaMinutesFor(km) {
  return km == null ? null : Math.max(1, Math.round((km / CITY_SPEED_KMH) * 60));
}

function isExpired(pickup, now = new Date()) {
  return Boolean(pickup.expiresAt && pickup.expiresAt <= now);
}

function expiryText(date) {
  return new Date(date).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });
}

function stepTime(date) {
  return date ? new Date(date).toLocaleString() : "";
}

/**
 * Keep the receiver's claim in step with its delivery, and tell the people
 * on it. Every stage change goes through here.
 */
async function syncClaimStatus(pickup, status) {
  if (pickup.claimId) {
    await DonationClaim.updateOne({ _id: pickup.claimId }, { status });
  } else if (pickup.donationId && status === "delivered") {
    // Pickups made before claims were linked close every open claim on the donation
    await DonationClaim.updateMany(
      { donationId: pickup.donationId, status: { $in: OPEN_CLAIM_STATUSES } },
      { status }
    );
  }
  await notificationEvents.deliveryChanged(pickup, status);
}

/** The four steps everyone sees, worked out from the pickup's own timestamps. */
function buildJourney(pickup, driverName) {
  const stage = pickup.status;
  const recipient = pickup.recipientLabel || "the receiver";
  const step = (title, detail, at, status, extra = {}) => ({
    title,
    detail,
    timeLabel: stepTime(at),
    status,
    tone: extra.tone || "green",
    badge: extra.badge || "",
  });

  if (stage === "expired" || stage === "cancelled") {
    const fallback =
      stage === "expired"
        ? `The food passed its expiry (${expiryText(pickup.expiresAt)}) before delivery`
        : "This delivery was called off";
    return [
      step("Donation claimed", `${pickup.itemLabel} claimed by ${recipient}`, pickup.createdAt, "done"),
      step("Closed", pickup.closedReason || fallback, pickup.updatedAt || new Date(), "done", {
        tone: "red",
        badge: stage === "expired" ? "Expired" : "Cancelled",
      }),
    ];
  }

  if (pickup.mode === "self") {
    return [
      step("Donation claimed", `${pickup.itemLabel} claimed by ${recipient}`, pickup.createdAt, "done"),
      step(
        "Collecting from the donor",
        `${recipient} is collecting it from ${pickup.donorName}`,
        null,
        stage === "completed" ? "done" : "active",
        { tone: "blue", badge: stage === "completed" ? "" : "Self-collect" }
      ),
      step(
        "Collected",
        `Handed over to ${recipient}`,
        pickup.deliveredAt,
        stage === "completed" ? "done" : "pending",
        { badge: stage === "completed" ? "Collected" : "" }
      ),
    ];
  }

  const collected = ["in_transit", "completed"].includes(stage);
  return [
    step("Donation claimed", `${pickup.itemLabel} claimed by ${recipient}`, pickup.createdAt, "done"),
    step(
      "Driver on the way to the donor",
      driverName ? `${driverName} is heading to ${pickup.donorName}` : "Waiting for a driver",
      pickup.assignedAt,
      stage === "available" ? "active" : stage === "assigned" ? "active" : "done",
      { tone: "blue", badge: stage === "assigned" ? "Heading to pickup" : "" }
    ),
    step(
      "Food collected",
      `Collected from ${pickup.donorName}`,
      pickup.collectedAt,
      collected ? (stage === "in_transit" ? "active" : "done") : "pending",
      { tone: "blue", badge: stage === "in_transit" ? "On the way" : "" }
    ),
    step(
      "Delivered",
      stage === "completed" ? `Delivered to ${recipient}` : `Deliver to ${recipient}`,
      pickup.deliveredAt,
      stage === "completed" ? "done" : "pending",
      { badge: stage === "completed" ? "Delivered" : "" }
    ),
  ];
}

/**
 * Close deliveries whose food expired before it was delivered, and tell the
 * receiver through their claim. Runs whenever drivers load their boards, so
 * no scheduler is needed.
 */
async function expireStalePickups(now = new Date()) {
  const stale = await Pickup.find({
    $or: [
      // Food that went off before it was delivered
      { status: { $in: ["available", ...ACTIVE_STATUSES] }, expiresAt: { $ne: null, $lte: now } },
      // Food nobody collected before the donor's pickup window closed
      { status: { $in: ["available", "assigned"] }, pickupUntil: { $ne: null, $lte: now } },
    ],
  });
  for (const pickup of stale) {
    const missedPickup = pickup.pickupUntil && pickup.pickupUntil <= now && !(pickup.expiresAt <= now);
    pickup.status = "expired";
    pickup.etaMinutes = 0;
    pickup.closedReason = missedPickup
      ? `It wasn't collected before pickup closed at ${expiryText(pickup.pickupUntil)}`
      : `The food passed its expiry (${expiryText(pickup.expiresAt)}) before delivery`;
    pickup.journey = buildJourney(pickup);
    await pickup.save();
    await syncClaimStatus(pickup, "expired");
  }
  await releaseStaleAssignments(now);
  return stale.length;
}

/** Put jobs back on the board when their driver went quiet without collecting. */
async function releaseStaleAssignments(now = new Date()) {
  const acceptedBefore = new Date(now.getTime() - STALE_ASSIGNED_MIN * 60000);
  const silentSince = new Date(now.getTime() - SILENT_MIN * 60000);
  const filter = {
    status: "assigned",
    assignedAt: { $ne: null, $lte: acceptedBefore },
    $or: [{ driverLocationAt: null }, { driverLocationAt: { $lte: silentSince } }],
  };
  const stale = await Pickup.find(filter).select("_id");
  let released = 0;
  for (const { _id } of stale) {
    // Re-check while updating, so a driver collecting right now isn't undone
    const pickup = await Pickup.findOneAndUpdate(
      { _id, ...filter },
      { status: "available", driver: null, assignedAt: null, driverLocation: null, driverLocationAt: null },
      { new: true }
    );
    if (!pickup) continue;
    pickup.distanceKm = haversineKm(pickup.pickupLocation, pickup.dropoffLocation) ?? pickup.distanceKm;
    pickup.journey = buildJourney(pickup);
    await pickup.save();
    await syncClaimStatus(pickup, "pending");
    released += 1;
  }
  return released;
}

/**
 * Call off deliveries whose food hasn't been collected yet, for a withdrawn
 * donation or a cancelled claim. Returns the pickups that were cancelled.
 */
async function cancelUncollected(filter, reason) {
  const open = await Pickup.find({ ...filter, status: { $in: UNCOLLECTED } }).select("_id");
  const cancelled = [];
  for (const { _id } of open) {
    const pickup = await Pickup.findOneAndUpdate(
      { _id, status: { $in: UNCOLLECTED } },
      { status: "cancelled", closedReason: reason, etaMinutes: 0 },
      { new: true }
    );
    if (!pickup) continue;
    pickup.journey = buildJourney(pickup);
    await pickup.save();
    await syncClaimStatus(pickup, "cancelled");
    cancelled.push(pickup);
  }
  return cancelled;
}

function windowOf(pickup) {
  return {
    pickupFrom: pickup.pickupFrom,
    pickupUntil: pickup.pickupUntil,
    expiresAt: pickup.expiresAt,
    receiveUntil: pickup.receiveUntil,
  };
}

/** Throw a 409 the app turns into "You're 2.4 km away. Continue anyway?". */
function checkArrival(target, location, force, what) {
  if (force || !location || !target) return null;
  const km = haversineKm(location, target);
  if (km != null && km > ARRIVAL_RADIUS_KM) {
    const error = new ApiError(409, `You're ${km} km from the ${what}.`);
    error.details = { code: "TOO_FAR", distanceKm: km };
    throw error;
  }
  return km;
}

const MAX_CODE_ATTEMPTS = 5;
const CODE_LOCK_MINUTES = 10;

function codeError(status, message, code) {
  const error = new ApiError(status, message);
  error.details = { code };
  return error;
}

/**
 * Check the handover code the driver typed. Returns true when the pickup has a
 * code and it matched, false for older pickups that have no code. Too many
 * wrong guesses lock the step for a few minutes.
 */
async function checkHandoverCode(pickup, field, given, who) {
  const expected = pickup[field];
  if (!expected) return false;

  const now = new Date();
  if (pickup.codeLockedUntil && pickup.codeLockedUntil > now) {
    const minutes = Math.ceil((pickup.codeLockedUntil - now) / 60000);
    throw codeError(429, `Too many wrong codes. Try again in ${minutes} min.`, "CODE_LOCKED");
  }
  const typed = given == null ? "" : String(given).trim();
  if (!typed) {
    throw codeError(400, `Ask the ${who} for the 4-digit handover code.`, "CODE_REQUIRED");
  }

  const matches =
    typed.length === expected.length && crypto.timingSafeEqual(Buffer.from(typed), Buffer.from(expected));
  if (!matches) {
    pickup.codeAttempts = (pickup.codeAttempts || 0) + 1;
    const left = MAX_CODE_ATTEMPTS - pickup.codeAttempts;
    if (left <= 0) {
      pickup.codeAttempts = 0;
      pickup.codeLockedUntil = new Date(now.getTime() + CODE_LOCK_MINUTES * 60000);
    }
    await pickup.save();
    throw codeError(
      409,
      left > 0
        ? `That code doesn't match. Check it with the ${who}. ${left} ${left === 1 ? "try" : "tries"} left.`
        : `That code doesn't match, and that was the last try. Wait ${CODE_LOCK_MINUTES} min and check it with the ${who}.`,
      "WRONG_CODE"
    );
  }
  pickup.codeAttempts = 0;
  pickup.codeLockedUntil = null;
  return true;
}

function readLocation(input) {
  const lat = Number(input?.lat);
  const lng = Number(input?.lng);
  if (input?.lat == null || input?.lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
}

async function getAvailablePickups(near = null) {
  await expireStalePickups();

  // Only real jobs: a donation-backed pickup needs a receiver's claim.
  // Pickups with no donation at all are seed/demo data and are always shown.
  const now = new Date();
  const pickups = await Pickup.find({
    status: "available",
    mode: { $ne: "self" },
    $and: [
      { $or: [{ claimId: { $ne: null } }, { donationId: null }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ],
  })
    .sort({ expiresAt: 1, createdAt: -1 })
    .lean();

  const origin = readLocation(near);
  if (origin) {
    // Nearest first, so a driver sees the jobs around them
    for (const pickup of pickups) {
      pickup.distanceFromYouKm = haversineKm(origin, pickup.pickupLocation);
      // Can this driver get to the donor, then the receiver, in time?
      const verdict = checkDriverWindow(
        windowOf(pickup),
        origin,
        pickup.pickupLocation,
        pickup.dropoffLocation,
        now
      );
      pickup.reachable = verdict.ok;
      if (!verdict.ok) pickup.unreachableReason = verdict.reason;
    }
    pickups.sort(
      (a, b) => (a.distanceFromYouKm ?? Infinity) - (b.distanceFromYouKm ?? Infinity)
    );
  }

  return { count: pickups.length, pickups };
}

async function getDriverPickups(driverId) {
  await expireStalePickups();
  const [inTransit, completed] = await Promise.all([
    Pickup.find({ driver: driverId, status: { $in: ACTIVE_STATUSES } })
      .sort({ updatedAt: -1 })
      .lean(),
    Pickup.find({ driver: driverId, status: { $in: ["completed", "expired", "cancelled"] } })
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  return { inTransit, completed };
}

/** The Donor and Receiver on one delivery, with their user ids and phones. */
async function partiesOf(pickup) {
  const [claim, donation] = await Promise.all([
    pickup.claimId ? DonationClaim.findById(pickup.claimId).select("receiverId").lean() : null,
    pickup.donationId ? Donation.findById(pickup.donationId).select("donorId").lean() : null,
  ]);
  const [receiver, donor] = await Promise.all([
    claim ? Receiver.findById(claim.receiverId).select("userId contactPhone").lean() : null,
    donation ? Donor.findById(donation.donorId).select("userId contactPhone").lean() : null,
  ]);
  return { receiver, donor };
}

/** Who the viewer is to this delivery: 'driver', 'receiver', 'donor' or null. */
function viewerRole(pickup, parties, { driverId = null, userId = null } = {}) {
  if (driverId && pickup.driver && String(pickup.driver._id || pickup.driver) === String(driverId)) {
    return "driver";
  }
  if (!userId) return null;
  if (parties.receiver && String(parties.receiver.userId) === String(userId)) return "receiver";
  if (parties.donor && String(parties.donor.userId) === String(userId)) return "donor";
  return null;
}

/** A phone number for a Donor or Receiver: their own, else their account's. */
async function phoneOf(profile) {
  if (!profile) return null;
  if (profile.contactPhone) return profile.contactPhone;
  const user = await User.findById(profile.userId).select("contactNo").lean();
  return user?.contactNo || null;
}

/**
 * Numbers the people on one delivery need while it's under way: the driver
 * gets the donor's and receiver's, they get the driver's. Nobody gets any once
 * it's over, and strangers never do.
 */
async function contactsFor(pickup, parties, role) {
  if (!role || !ACTIVE_STATUSES.includes(pickup.status)) return null;
  if (role === "driver") {
    const [donor, receiver] = await Promise.all([phoneOf(parties.donor), phoneOf(parties.receiver)]);
    return { donor, receiver };
  }
  const driver = pickup.driver?._id ? await Driver.findById(pickup.driver._id).select("contactNo").lean() : null;
  return { driver: driver?.contactNo || null };
}

/**
 * Public tracking (the ID is printed on receipts). The driver's live position
 * goes only to the people on the delivery: the driver, the receiver waiting for
 * it, and the donor while the driver is on the way to them.
 */
async function getTrackingDetails(trackingId, viewer = {}) {
  await expireStalePickups();
  const pickup = await Pickup.findOne({ trackingId })
    .populate("driver", "name role vehicleType vehicleNumber stats")
    .lean();

  if (!pickup) {
    throw new ApiError(404, "Tracking ID not found");
  }

  const parties = await partiesOf(pickup);
  const role = viewerRole(pickup, parties, viewer);
  const seesDriver =
    role === "driver" || role === "receiver" || (role === "donor" && pickup.status === "assigned");
  if (!seesDriver) {
    delete pickup.driverLocation;
    delete pickup.driverLocationAt;
  }
  pickup.viewerRole = role;
  pickup.contacts = await contactsFor(pickup, parties, role);

  return pickup;
}

async function loadOwnPickup(pickupId, driverId, statuses, { withCodes = false } = {}) {
  const query = Pickup.findOne({
    _id: pickupId,
    driver: driverId,
    status: { $in: statuses },
  });
  if (withCodes) query.select("+pickupCode +dropoffCode +codeAttempts +codeLockedUntil");
  const pickup = await query;
  if (!pickup) {
    throw new ApiError(404, "This delivery isn't assigned to you, or has already moved on.");
  }
  return pickup;
}

/** Close a delivery as expired and explain why, instead of letting it go ahead. */
async function refuseExpired(pickup, action) {
  pickup.status = "expired";
  pickup.etaMinutes = 0;
  pickup.closedReason = `The food passed its expiry (${expiryText(pickup.expiresAt)}) before delivery`;
  pickup.journey = buildJourney(pickup);
  await pickup.save();
  await syncClaimStatus(pickup, "expired");
  const error = new ApiError(
    409,
    `This food expired at ${expiryText(pickup.expiresAt)}, so it can't be ${action}. The delivery has been closed.`
  );
  error.details = { code: "EXPIRED" };
  throw error;
}

function populated(pickupId) {
  return Pickup.findById(pickupId)
    .populate("driver", "name role vehicleType vehicleNumber stats")
    .lean();
}

/** A driver accepts a job and heads to the donor from wherever they are. */
async function confirmPickup(pickupId, driverId, location = null) {
  const driver = await Driver.findById(driverId);
  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  // One delivery at a time, so no job sits waiting while the driver does another
  const busy = await Pickup.exists({ driver: driver._id, status: { $in: ACTIVE_STATUSES } });
  if (busy) {
    const error = new ApiError(409, "Finish or hand back your current delivery before taking another.");
    error.details = { code: "BUSY" };
    throw error;
  }

  const current = await Pickup.findOne({ _id: pickupId, status: "available", mode: { $ne: "self" } });
  if (!current) {
    throw new ApiError(409, "This pickup has already been taken.");
  }
  if (isExpired(current)) {
    await refuseExpired(current, "collected");
  }

  const here = readLocation(location);
  const toDonorKm = here ? haversineKm(here, current.pickupLocation) : null;
  if (here) {
    const verdict = checkDriverWindow(
      windowOf(current),
      here,
      current.pickupLocation,
      current.dropoffLocation
    );
    if (!verdict.ok) {
      const error = new ApiError(409, `From where you are, ${verdict.reason.charAt(0).toLowerCase()}${verdict.reason.slice(1)}`);
      error.details = { code: verdict.code };
      throw error;
    }
  }

  // Only one driver can win: the update only matches while still available
  const pickup = await Pickup.findOneAndUpdate(
    { _id: pickupId, status: "available", mode: { $ne: "self" } },
    {
      status: "assigned",
      driver: driver._id,
      assignedAt: new Date(),
      driverLocation: here,
      driverLocationAt: here ? new Date() : null,
      ...(toDonorKm != null
        ? { distanceKm: toDonorKm, etaMinutes: etaMinutesFor(toDonorKm) }
        : {}),
    },
    { new: true }
  );

  if (!pickup) {
    throw new ApiError(409, "This pickup has already been taken.");
  }

  pickup.journey = buildJourney(pickup, driver.name);
  await pickup.save();
  await syncClaimStatus(pickup, "approved");

  return populated(pickup._id);
}

/** Give a job back before collecting it, so another driver can take it. */
async function releasePickup(pickupId, driverId) {
  const pickup = await loadOwnPickup(pickupId, driverId, ["assigned"]);
  pickup.status = "available";
  pickup.driver = null;
  pickup.assignedAt = null;
  pickup.driverLocation = null;
  pickup.driverLocationAt = null;
  pickup.distanceKm = haversineKm(pickup.pickupLocation, pickup.dropoffLocation) ?? pickup.distanceKm;
  pickup.journey = buildJourney(pickup);
  await pickup.save();
  await syncClaimStatus(pickup, "pending");
  return populated(pickup._id);
}

/**
 * Put every job a driver accepted but hasn't collected back on the board,
 * e.g. when their account is suspended. Food already in their vehicle stays
 * with them. Returns how many jobs went back.
 */
async function releaseJobsOf(driverId) {
  const held = await Pickup.find({ driver: driverId, status: "assigned" }).select("_id");
  let released = 0;
  for (const { _id } of held) {
    const pickup = await Pickup.findOneAndUpdate(
      { _id, driver: driverId, status: "assigned" },
      { status: "available", driver: null, assignedAt: null, driverLocation: null, driverLocationAt: null },
      { new: true }
    );
    if (!pickup) continue; // collected a moment ago
    pickup.distanceKm = haversineKm(pickup.pickupLocation, pickup.dropoffLocation) ?? pickup.distanceKm;
    pickup.journey = buildJourney(pickup);
    await pickup.save();
    await syncClaimStatus(pickup, "pending");
    released += 1;
  }
  return released;
}

/** The driver has the food: the route switches to the receiver. */
async function collectPickup(pickupId, driverId, { location = null, force = false, code = null } = {}) {
  const pickup = await loadOwnPickup(pickupId, driverId, ["assigned"], { withCodes: true });
  if (isExpired(pickup)) {
    await refuseExpired(pickup, "collected");
  }

  if (!force && pickup.pickupFrom && pickup.pickupFrom > new Date()) {
    const error = new ApiError(409, `The donor said pickup starts at ${expiryText(pickup.pickupFrom)}.`);
    error.details = { code: "TOO_EARLY" };
    throw error;
  }

  // The donor's code proves the driver is there; GPS is only the check for older pickups
  const verified = await checkHandoverCode(pickup, "pickupCode", code, "donor");
  const here = readLocation(location);
  checkArrival(pickup.pickupLocation, here, verified || force || pickup.pickupApproximate, "pickup");

  const from = here || pickup.pickupLocation;
  const remainingKm = haversineKm(from, pickup.dropoffLocation);
  pickup.status = "in_transit";
  pickup.collectedAt = new Date();
  if (here) {
    pickup.driverLocation = here;
    pickup.driverLocationAt = new Date();
  }
  if (remainingKm != null) {
    pickup.distanceKm = remainingKm;
    pickup.etaMinutes = etaMinutesFor(remainingKm);
  }

  const driver = await Driver.findById(driverId).select("name").lean();
  pickup.journey = buildJourney(pickup, driver?.name);
  await pickup.save();
  await syncClaimStatus(pickup, "picked_up");
  return populated(pickup._id);
}

/** A live GPS fix from the driver's phone. Rough fixes are ignored. */
async function updateDriverLocation(pickupId, driverId, location) {
  const here = readLocation(location);
  if (!here) {
    throw new ApiError(400, "Valid lat and lng are required");
  }

  const pickup = await loadOwnPickup(pickupId, driverId, ACTIVE_STATUSES);

  const accuracy = Number(location?.accuracy);
  if (Number.isFinite(accuracy) && accuracy > MAX_ACCURACY_M) {
    // Too rough to show as the driver's position; keep the last good one
    return populated(pickup._id);
  }

  pickup.driverLocation = here;
  pickup.driverLocationAt = new Date();

  // Distance and time to wherever the driver is heading next
  const target = pickup.status === "assigned" ? pickup.pickupLocation : pickup.dropoffLocation;
  const remainingKm = haversineKm(here, target);
  if (remainingKm != null) {
    pickup.distanceKm = remainingKm;
    pickup.etaMinutes = etaMinutesFor(remainingKm);
  }

  await pickup.save();
  return populated(pickup._id);
}

async function completePickup(pickupId, driverId, { location = null, force = false, code = null } = {}) {
  const pickup = await loadOwnPickup(pickupId, driverId, ["in_transit"], { withCodes: true });
  if (isExpired(pickup)) {
    await refuseExpired(pickup, "handed over");
  }

  if (!force && pickup.receiveUntil && pickup.receiveUntil < new Date()) {
    const error = new ApiError(
      409,
      `The receiver said they could take it in until ${expiryText(pickup.receiveUntil)}. Check with them first.`
    );
    error.details = { code: "TOO_LATE" };
    throw error;
  }

  const verified = await checkHandoverCode(pickup, "dropoffCode", code, "receiver");
  const here = readLocation(location);
  checkArrival(pickup.dropoffLocation, here, verified || force || pickup.dropoffApproximate, "drop-off");

  // Only the donor's own figure counts as meals; nothing is invented
  const mealsSaved = pickup.servings || 0;
  // The trip is the donor-to-receiver leg; distanceKm held the distance still to go
  const tripKm =
    haversineKm(pickup.pickupLocation, pickup.dropoffLocation) ?? pickup.distanceKm ?? 0;
  const traveledKm = Number(tripKm.toFixed(1));

  if (here) {
    // The real last position, not the drop-off point
    pickup.driverLocation = here;
    pickup.driverLocationAt = new Date();
  }
  pickup.status = "completed";
  pickup.deliveredAt = new Date();
  pickup.distanceKm = traveledKm;
  pickup.etaMinutes = 0;

  const driver = await Driver.findById(driverId).select("name").lean();
  pickup.journey = buildJourney(pickup, driver?.name);
  await pickup.save();
  await syncClaimStatus(pickup, "delivered");

  await Driver.findByIdAndUpdate(driverId, {
    $inc: {
      "stats.deliveriesCompleted": 1,
      "stats.distanceKm": traveledKm,
      "stats.impactCurrent": 1,
      "stats.mealsSaved": mealsSaved,
    },
  });

  const completed = await populated(pickup._id);
  return {
    ...completed,
    impact: {
      distanceKm: traveledKm,
      peopleFed: pickup.servings || null,
    },
  };
}

/**
 * Before any driver accepts, the receiver can decide to fetch the food
 * themselves. Returns the pickup, or null when a driver already has it.
 */
async function switchToSelfCollect(claimId) {
  const pickup = await Pickup.findOneAndUpdate(
    { claimId, status: "available", mode: { $ne: "self" } },
    { mode: "self" },
    { new: true }
  );
  if (!pickup) return null;
  pickup.journey = buildJourney(pickup);
  await pickup.save();
  await DonationClaim.updateOne({ _id: claimId }, { collection: "self" });
  await notificationEvents.selfCollectChosen(pickup);
  return pickup;
}

/**
 * The donor hands food to a receiver collecting it themselves. The receiver
 * shows their code and the donor types it in, so the donor confirms they met.
 */
async function confirmSelfCollect(claimId, code) {
  const pickup = await Pickup.findOne({ claimId, mode: "self" }).select(
    "+pickupCode +dropoffCode +codeAttempts +codeLockedUntil"
  );
  if (!pickup || pickup.status !== "available") {
    throw new ApiError(409, "This collection has already closed.");
  }
  if (isExpired(pickup)) {
    await refuseExpired(pickup, "handed over");
  }
  // Pickups from before handover codes have none to check; the donor's word stands
  await checkHandoverCode(pickup, "dropoffCode", code, "receiver");
  const now = new Date();
  pickup.status = "completed";
  pickup.collectedAt = now;
  pickup.deliveredAt = now;
  pickup.etaMinutes = 0;
  pickup.journey = buildJourney(pickup);
  await pickup.save();
  await syncClaimStatus(pickup, "delivered");
  return populated(pickup._id);
}

module.exports = {
  switchToSelfCollect,
  confirmSelfCollect,
  ARRIVAL_RADIUS_KM,
  MAX_ACCURACY_M,
  buildJourney,
  expireStalePickups,
  releaseStaleAssignments,
  cancelUncollected,
  UNCOLLECTED,
  getAvailablePickups,
  getDriverPickups,
  getTrackingDetails,
  confirmPickup,
  releasePickup,
  releaseJobsOf,
  collectPickup,
  updateDriverLocation,
  completePickup,
};
