const Donation = require('../models/Donation');
const DonationClaim = require('../models/DonationClaim');
const User = require('../models/User');
const {
  ensureDonorForUser,
  ensureReceiverForUser,
} = require('../services/roleProfile.service');
const Donor = require('../models/Donor');
const {
  normalizeExpiryDate,
  createPickupForClaim,
} = require('../services/donationBridge.service');
const { geocodeAddress } = require('../services/geocode.service');
const { checkClaimWindow, checkWindow } = require('../services/deliveryWindow.service');
const { haversineKm } = require('../utils/geo');
const Receiver = require('../models/Receiver');
const { ALLERGENS } = require('../config/constants');
const notificationEvents = require('../services/notificationEvents.service');

/** A Date from an ISO string or date, or null when absent; NaN date when invalid. */
function parseDate(value) {
  if (value == null || value === '') return null;
  return new Date(value);
}

const isBadDate = (d) => d != null && Number.isNaN(d.getTime());

/** { lat, lng } from user input, or null when absent. Throws on a bad point. */
function parsePoint(value, label) {
  if (value == null || value.lat == null || value.lng == null) return null;
  const lat = Number(value.lat);
  const lng = Number(value.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    const error = new Error(`${label} is not a valid map point`);
    error.statusCode = 400;
    throw error;
  }
  return { lat, lng };
}

const hasPoint = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);

// Food must be safe for at least this long after posting to be worth listing
const MIN_SHELF_MINUTES = 45;
const MAX_WEIGHT_KG = 2000;
const MAX_SERVINGS = 10000;

/** A positive number from the form, null when left empty, NaN when invalid. */
function optionalNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

async function loadAuthUser(req) {
  if (req.user?._id && req.user.email) return req.user;
  const id = req.user?.id || req.user?._id;
  return User.findById(id);
}

// Units a donation can be listed in, and the ones that can only be whole numbers
const UNITS = ['pieces', 'portions', 'kg', 'liters', 'boxes'];
const WHOLE_UNITS = ['pieces', 'portions', 'boxes'];
// Far above any real single donation; stops typos like 50000 kg
const MAX_QUANTITY = 5000;

/** An error message for a bad quantity in `unit`, or null when it is fine. */
function quantityProblem(quantity, unit) {
  if (!Number.isFinite(quantity) || quantity <= 0) return 'Quantity must be greater than zero';
  if (quantity > MAX_QUANTITY) return `Quantity can't be more than ${MAX_QUANTITY}`;
  if (WHOLE_UNITS.includes(unit) && !Number.isInteger(quantity)) {
    return `Quantity in ${unit} must be a whole number`;
  }
  return null;
}

// Create a new donation (donor only). Drivers see it once a receiver claims it.
exports.createDonation = async (req, res) => {
  const { description } = req.body || {};
  const unit = String(req.body?.unit || 'pieces').trim().toLowerCase();
  const foodName = String(req.body?.foodName || '').trim();
  const pickupAddress = String(req.body?.pickupAddress || '').trim();
  const totalQuantity = Number(req.body?.totalQuantity);

  try {
    if (!foodName) {
      return res.status(400).json({ error: 'Food name is required' });
    }
    if (!pickupAddress) {
      return res.status(400).json({ error: 'Pickup address is required' });
    }
    if (!UNITS.includes(unit)) {
      return res.status(400).json({ error: `Unit must be one of: ${UNITS.join(', ')}` });
    }
    const badQuantity = quantityProblem(totalQuantity, unit);
    if (badQuantity) {
      return res.status(400).json({ error: badQuantity });
    }

    // Food sold by the kilo already says its weight
    let weightKg = optionalNumber(req.body?.weightKg);
    if (weightKg == null && unit === 'kg') weightKg = totalQuantity;
    if (weightKg == null) {
      return res.status(400).json({ error: 'Give the approximate total weight in kg' });
    }
    if (Number.isNaN(weightKg) || weightKg <= 0 || weightKg > MAX_WEIGHT_KG) {
      return res.status(400).json({ error: `Weight must be between 0 and ${MAX_WEIGHT_KG} kg` });
    }
    // The form always asks; [] means "none of these". Left out, it's shown as
    // "allergens not stated" rather than as allergen-free.
    const allergens = req.body?.allergens;
    const declared = allergens !== undefined && allergens !== null;
    if (declared && (!Array.isArray(allergens) || !allergens.every((a) => ALLERGENS.includes(a)))) {
      return res.status(400).json({
        error: `Say which allergens it contains, from: ${ALLERGENS.join(', ')}. Send an empty list for none of these.`,
      });
    }
    const keepCold = req.body?.keepCold === true;
    const servings = optionalNumber(req.body?.servings);
    if (servings != null && (!Number.isInteger(servings) || servings < 1 || servings > MAX_SERVINGS)) {
      return res.status(400).json({ error: `"Feeds about" must be a whole number from 1 to ${MAX_SERVINGS}` });
    }

    // Expiry is a date and time; a bare date still means the end of that day
    const now = new Date();
    const expiryDate = normalizeExpiryDate(req.body?.expiryDate);
    const pickupFrom = parseDate(req.body?.pickupFrom) || now;
    const pickupUntil = parseDate(req.body?.pickupUntil) || expiryDate;
    if ([expiryDate, pickupFrom, pickupUntil].some(isBadDate)) {
      return res.status(400).json({ error: 'One of the dates or times is not valid' });
    }
    if (expiryDate.getTime() < now.getTime() + MIN_SHELF_MINUTES * 60000) {
      return res.status(400).json({
        error: `The food must stay safe for at least ${MIN_SHELF_MINUTES} minutes from now, or there's no time to deliver it`,
      });
    }
    if (pickupUntil > expiryDate) {
      return res.status(400).json({ error: "Pickup can't end after the food expires" });
    }
    if (pickupUntil <= now) {
      return res.status(400).json({ error: 'The pickup window has already ended' });
    }
    if (pickupFrom >= pickupUntil) {
      return res.status(400).json({ error: 'Pickup must start before it ends' });
    }

    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);

    // A pin the donor placed on the map beats a geocoded guess from the text
    const location =
      parsePoint(req.body?.location, 'Pickup location') || (await geocodeAddress(pickupAddress));

    const donation = new Donation({
      donorId: donor._id,
      foodName,
      totalQuantity,
      remainingQuantity: totalQuantity,
      description,
      pickupAddress,
      ...(location ? { location } : {}),
      expiryDate,
      pickupFrom,
      pickupUntil,
      unit,
      weightKg: Number(weightKg.toFixed(1)),
      ...(servings != null ? { servings } : {}),
      ...(declared ? { allergens: [...new Set(allergens)], allergensDeclared: true } : {}),
      keepCold,
    });
    await donation.save();
    // Not awaited: telling every nearby receiver shouldn't hold up the donor
    notificationEvents.donationPosted(donation, donor);

    res.status(201).json(donation.toObject());
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

// Get all active donations (receiver only)
exports.getActiveDonations = async (req, res) => {
  try {
    // Hide anything past its expiry or its pickup window, to the minute
    const now = new Date();
    const donations = await Donation.find({
      status: 'active',
      remainingQuantity: { $gt: 0 },
      $and: [
        { $or: [{ expiryDate: { $gt: now } }, { expiryDate: null }] },
        { $or: [{ pickupUntil: { $gt: now } }, { pickupUntil: null }] },
      ],
    })
      .populate('donorId', 'businessName kitchenAddress contactPhone')
      .sort({ createdAt: -1 })
      .lean();

    // ?lat=&lng= (the receiver's drop-off point) lists the nearest food first
    const from = parsePoint(req.query, 'Your location');
    if (from) {
      for (const d of donations) {
        d.distanceKm = hasPoint(d.location) ? haversineKm(from, d.location) : null;
      }
      donations.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
    res.json(donations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// Claim a donation (receiver only) + create the delivery Pickup for this claim.
// Body: { quantity, dropoff?: { lat, lng, address }, receiveUntil?, collection?: 'driver' | 'self' }
exports.claimDonation = async (req, res) => {
  const quantity = Number(req.body?.quantity);
  const donationId = req.params.id;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ error: 'Invalid quantity' });
  }
  const collection = req.body?.collection ?? 'driver';
  if (!['driver', 'self'].includes(collection)) {
    return res.status(400).json({ error: 'collection must be "driver" or "self"' });
  }

  try {
    const user = await loadAuthUser(req);
    const receiver = await ensureReceiverForUser(user);

    // Read first so the reply can say exactly why a claim is refused
    const now = new Date();
    const donation = await Donation.findById(donationId);
    if (!donation) {
      return res.status(404).json({ error: 'This donation no longer exists' });
    }
    if (donation.status !== 'active' || donation.remainingQuantity <= 0) {
      return res.status(409).json({ error: 'This donation is no longer available' });
    }
    if (donation.expiryDate && donation.expiryDate <= now) {
      return res.status(409).json({ error: 'This food has expired and can no longer be claimed' });
    }
    if (donation.pickupUntil && donation.pickupUntil <= now) {
      return res.status(409).json({ error: 'The pickup time for this food has ended' });
    }
    const badQuantity = quantityProblem(quantity, donation.unit || 'pieces');
    if (badQuantity) {
      return res.status(400).json({ error: badQuantity });
    }

    // Where to deliver: the point chosen in the claim dialog, else the receiver's saved one
    const dropoffAddress =
      String(req.body?.dropoff?.address || '').trim() || receiver.pickupAddress || '';
    const chosen = parsePoint(req.body?.dropoff, 'Drop-off location');
    const dropoffLocation =
      chosen ||
      (hasPoint(receiver.location) ? { lat: receiver.location.lat, lng: receiver.location.lng } : null) ||
      (await geocodeAddress(dropoffAddress));

    // "Save as my usual drop-off" in the claim dialog
    if (chosen && req.body?.saveDropoff === true) {
      await Receiver.updateOne(
        { _id: receiver._id },
        { $set: { location: chosen, ...(req.body?.dropoff?.address ? { pickupAddress: dropoffAddress } : {}) } }
      );
    }

    const receiveUntil = parseDate(req.body?.receiveUntil);
    if (isBadDate(receiveUntil)) {
      return res.status(400).json({ error: 'The "receive until" time is not valid' });
    }
    if (receiveUntil && receiveUntil <= now) {
      return res.status(400).json({ error: 'The "receive until" time has already passed' });
    }

    // Refuse claims that can't reach the receiver in time, before taking any stock
    const pickupPoint = hasPoint(donation.location) ? donation.location : await geocodeAddress(donation.pickupAddress);
    const window = {
      pickupFrom: donation.pickupFrom,
      pickupUntil: donation.pickupUntil,
      expiresAt: donation.expiryDate,
      receiveUntil,
    };
    const verdict =
      pickupPoint && dropoffLocation
        ? await checkClaimWindow(window, pickupPoint, dropoffLocation, now)
        : checkWindow(window, { driveMinutes: 20 }, now);
    if (!verdict.ok) {
      return res.status(409).json({ error: verdict.reason, details: { code: verdict.code } });
    }

    // Quantity, status and expiry are checked again here, atomically, so two
    // receivers claiming the last portions at once can't both succeed
    const updatedDonation = await Donation.findOneAndUpdate(
      {
        _id: donationId,
        remainingQuantity: { $gte: quantity },
        status: 'active',
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
      },
      { $inc: { remainingQuantity: -quantity } },
      { new: true }
    );

    if (!updatedDonation) {
      return res.status(400).json({
        error: 'Not enough quantity or donation is no longer available'
      });
    }

    let claim;
    let pickup;
    try {
      claim = await DonationClaim.create({
        donationId: donationId,
        receiverId: receiver._id,
        claimedQuantity: quantity,
        status: 'pending',
        ...(dropoffLocation ? { dropoffLocation } : {}),
        dropoffAddress,
        ...(receiveUntil ? { receiveUntil } : {}),
        collection,
      });

      const donor = await Donor.findById(updatedDonation.donorId);
      pickup = await createPickupForClaim({
        donation: updatedDonation,
        claim,
        donor,
        receiver,
      });
    } catch (err) {
      // Give the quantity back so a failed claim does not lose stock
      if (claim) await DonationClaim.deleteOne({ _id: claim._id });
      await Donation.findByIdAndUpdate(donationId, { $inc: { remainingQuantity: quantity } });
      throw err;
    }

    if (updatedDonation.remainingQuantity === 0) {
      updatedDonation.status = 'fulfilled';
      await updatedDonation.save();
    }
    await notificationEvents.claimMade({ donation: updatedDonation, claim, pickup, receiver });

    res.json({
      donation: updatedDonation,
      claim,
      pickupId: pickup?._id || null,
      trackingId: pickup?.trackingId || null,
      message: `Claimed ${quantity} item(s). Remaining: ${updatedDonation.remainingQuantity}`
    });
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

// Receiver: where deliveries go by default (their saved address and map point)
exports.getReceiverDropoff = async (req, res) => {
  try {
    const user = await loadAuthUser(req);
    const receiver = await ensureReceiverForUser(user);
    res.json({
      address: receiver.pickupAddress || '',
      location: hasPoint(receiver.location) ? { lat: receiver.location.lat, lng: receiver.location.lng } : null,
    });
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

// Get all donations for the logged-in donor
exports.getDonorDonations = async (req, res) => {
  try {
    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);
    const donations = await Donation.find({ donorId: donor._id })
      .sort({ createdAt: -1 })
      .lean();
    const uncollected = await uncollectedDonationIds(donations.map((d) => d._id));
    const now = new Date();
    res.json(
      donations.map((d) => ({
        ...d,
        canWithdraw:
          (d.status === 'active' && !(d.expiryDate && d.expiryDate <= now)) ||
          (d.status === 'fulfilled' && uncollected.has(String(d._id))),
      }))
    );
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

const Pickup = require('../models/Pickup');

// Deliveries still on their way to the receiver
const OPEN_PICKUP = ['available', 'assigned', 'in_transit'];

/** Of these donations, the ids with claimed food nobody has collected yet. */
async function uncollectedDonationIds(donationIds) {
  const ids = await Pickup.distinct('donationId', {
    donationId: { $in: donationIds },
    status: { $in: ['available', 'assigned'] },
  });
  return new Set(ids.map(String));
}

/** Pickups keyed by claim id, so each claim can show its delivery state. */
async function pickupsByClaim(claimIds, codeField = null) {
  const pickups = await Pickup.find({ claimId: { $in: claimIds } })
    .select(
      `claimId trackingId status mode pickupUntil expiresAt pickupLocation pickupApproximate updatedAt${
        codeField ? ` +${codeField}` : ''
      }`
    )
    .lean();
  return new Map(pickups.map((p) => [String(p.claimId), p]));
}

// Receiver: the claims they have made, newest first, with each delivery's state
exports.getReceiverClaims = async (req, res) => {
  try {
    const user = await loadAuthUser(req);
    const receiver = await ensureReceiverForUser(user);
    const claims = await DonationClaim.find({ receiverId: receiver._id })
      .sort({ claimedAt: -1 })
      .limit(200)
      .populate({
        path: 'donationId',
        select: 'foodName unit pickupAddress donorId',
        populate: { path: 'donorId', select: 'businessName' },
      })
      .lean();
    const pickups = await pickupsByClaim(claims.map((c) => c._id), 'dropoffCode');

    res.json(
      claims.map((c) => {
        const pickup = pickups.get(String(c._id));
        return {
          _id: c._id,
          quantity: c.claimedQuantity,
          status: c.status,
          claimedAt: c.claimedAt,
          foodName: c.donationId?.foodName || 'Donation',
          unit: c.donationId?.unit || '',
          pickupAddress: c.donationId?.pickupAddress || '',
          donorName: c.donationId?.donorId?.businessName || '',
          trackingId: pickup?.trackingId || null,
          deliveryStatus: pickup?.status || null,
          deliveryUpdatedAt: pickup?.updatedAt || null,
          collection: pickup?.mode || c.collection || 'driver',
          pickupUntil: pickup?.pickupUntil || pickup?.expiresAt || null,
          pickupLocation: pickup?.pickupLocation || null,
          pickupApproximate: Boolean(pickup?.pickupApproximate),
          // Shown to the driver at the door, or to the donor when collecting it
          // yourself; only useful until it's handed over
          handoverCode: OPEN_PICKUP.includes(pickup?.status) ? pickup.dropoffCode || null : null,
        };
      })
    );
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

// Donor: claims receivers have made on this donor's donations, newest first
exports.getDonorClaims = async (req, res) => {
  try {
    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);
    const donations = await Donation.find({ donorId: donor._id }).select('_id foodName unit').lean();
    const byId = new Map(donations.map((d) => [String(d._id), d]));
    const claims = await DonationClaim.find({ donationId: { $in: donations.map((d) => d._id) } })
      .sort({ claimedAt: -1 })
      .limit(200)
      .populate('receiverId', 'orgName')
      .lean();
    const pickups = await pickupsByClaim(claims.map((c) => c._id), 'pickupCode');

    res.json(
      claims.map((c) => {
        const donation = byId.get(String(c.donationId));
        return {
          _id: c._id,
          donationId: c.donationId,
          quantity: c.claimedQuantity,
          status: c.status,
          claimedAt: c.claimedAt,
          foodName: donation?.foodName || 'Donation',
          unit: donation?.unit || '',
          receiverName: c.receiverId?.orgName || 'A community receiver',
          trackingId: pickups.get(String(c._id))?.trackingId || null,
          deliveryStatus: pickups.get(String(c._id))?.status || null,
          collection: pickups.get(String(c._id))?.mode || c.collection || 'driver',
          pickupUntil: pickups.get(String(c._id))?.pickupUntil || pickups.get(String(c._id))?.expiresAt || null,
          // Read out to the driver at collection; only useful until it's
          // collected. A receiver collecting it shows the donor their code instead.
          handoverCode:
            pickups.get(String(c._id))?.mode !== 'self' &&
            ['available', 'assigned'].includes(pickups.get(String(c._id))?.status)
              ? pickups.get(String(c._id)).pickupCode || null
              : null,
        };
      })
    );
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

const mongoose = require('mongoose');
const { cancelUncollected, switchToSelfCollect, confirmSelfCollect } = require('../services/pickup.service');

// Receiver: no driver has taken it, so fetch it yourselves instead
exports.selfCollect = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Claim id is invalid' });
    }
    const user = await loadAuthUser(req);
    const receiver = await ensureReceiverForUser(user);
    const claim = await DonationClaim.findOne({ _id: req.params.id, receiverId: receiver._id });
    if (!claim) return res.status(404).json({ error: 'Claim not found' });
    if (claim.status !== 'pending') {
      return res.status(409).json({
        error:
          claim.status === 'approved'
            ? 'A driver has already accepted this delivery.'
            : 'This claim has already moved on.',
      });
    }
    const pickup = await switchToSelfCollect(claim._id);
    if (!pickup) return res.status(409).json({ error: 'A driver has already accepted this delivery.' });
    res.json({ claimId: claim._id, collection: 'self', trackingId: pickup.trackingId });
  } catch (err) {
    sendError(res, err);
  }
};

// Donor: a receiver collecting it themselves showed their code; hand it over
exports.confirmCollection = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Claim id is invalid' });
    }
    const code = req.body?.code;
    if (code != null && !/^\d{4}$/.test(String(code).trim())) {
      return res.status(400).json({ error: 'The handover code is 4 digits' });
    }
    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);
    const claim = await DonationClaim.findById(req.params.id);
    const donation = claim && (await Donation.findOne({ _id: claim.donationId, donorId: donor._id }).select('_id'));
    if (!donation) return res.status(404).json({ error: 'Claim not found' });

    const pickup = await confirmSelfCollect(claim._id, code);
    res.json({ claimId: claim._id, status: 'delivered', trackingId: pickup.trackingId });
  } catch (err) {
    if (err.details) {
      return res.status(err.statusCode).json({ error: err.message, details: err.details });
    }
    sendError(res, err);
  }
};

function sendError(res, err) {
  // Refusals (4xx) are expected answers, not crashes
  if (!err.statusCode || err.statusCode >= 500) console.error(err);
  res.status(err.statusCode || 500).json({ error: err.message || 'Server error' });
}

// Donor: take a donation down. Deliveries not collected yet are called off;
// food a driver already has keeps going to its receiver.
exports.withdrawDonation = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Donation id is invalid' });
    }
    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);
    // Once all of it is claimed and collected there is nothing left to withdraw
    const uncollected = await uncollectedDonationIds([req.params.id]);
    const withdrawable = uncollected.size ? ['active', 'fulfilled'] : ['active'];
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.id, donorId: donor._id, status: { $in: withdrawable } },
      { status: 'withdrawn', remainingQuantity: 0 },
      { new: true }
    );
    if (!donation) {
      const exists = await Donation.exists({ _id: req.params.id, donorId: donor._id });
      return res
        .status(exists ? 409 : 404)
        .json({ error: exists ? 'This donation has already closed.' : 'Donation not found' });
    }

    const cancelled = await cancelUncollected(
      { donationId: donation._id },
      'The donor withdrew this donation before it was collected'
    );
    // Claims that never got a pickup (should not happen, but don't leave them open)
    await DonationClaim.updateMany({ donationId: donation._id, status: 'pending' }, { status: 'cancelled' });
    const onTheWay = await Pickup.countDocuments({ donationId: donation._id, status: 'in_transit' });

    res.json({ donation, cancelledDeliveries: cancelled.length, stillOnTheWay: onTheWay });
  } catch (err) {
    sendError(res, err);
  }
};

// Receiver: cancel a claim while the food is still at the donor. The quantity
// goes back on the listing if it's still open.
exports.cancelClaim = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Claim id is invalid' });
    }
    const user = await loadAuthUser(req);
    const receiver = await ensureReceiverForUser(user);
    const claim = await DonationClaim.findOne({ _id: req.params.id, receiverId: receiver._id });
    if (!claim) return res.status(404).json({ error: 'Claim not found' });
    if (!['pending', 'approved'].includes(claim.status)) {
      return res.status(409).json({
        error:
          claim.status === 'picked_up'
            ? 'The driver has already collected this food, so it can’t be cancelled now.'
            : 'This claim has already closed.',
      });
    }

    const hasPickup = await Pickup.exists({ claimId: claim._id });
    if (hasPickup) {
      const cancelled = await cancelUncollected({ claimId: claim._id }, 'The receiver cancelled this claim');
      if (!cancelled.length) {
        // The driver collected it a moment ago
        return res
          .status(409)
          .json({ error: 'The driver has already collected this food, so it can’t be cancelled now.' });
      }
    } else {
      const updated = await DonationClaim.updateOne(
        { _id: claim._id, status: { $in: ['pending', 'approved'] } },
        { status: 'cancelled' }
      );
      if (!updated.modifiedCount) return res.status(409).json({ error: 'This claim has already closed.' });
    }

    // Give the quantity back, unless the listing has since expired or been withdrawn
    const now = new Date();
    const donation = await Donation.findOneAndUpdate(
      {
        _id: claim.donationId,
        status: { $in: ['active', 'fulfilled'] },
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
      },
      { $inc: { remainingQuantity: claim.claimedQuantity }, $set: { status: 'active' } },
      { new: true }
    );

    res.json({ claimId: claim._id, status: 'cancelled', returnedToListing: Boolean(donation) });
  } catch (err) {
    sendError(res, err);
  }
};
