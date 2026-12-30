const crypto = require('crypto');
const Pickup = require('../models/Pickup');
const { haversineKm } = require('../utils/geo');
const { geocodeAddress } = require('./geocode.service');

/** Treat HTML date (YYYY-MM-DD) as end of that calendar day in Sri Lanka (+0530). */
function normalizeExpiryDate(expiryDate) {
  if (!expiryDate) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    fallback.setHours(23, 59, 59, 999);
    return fallback;
  }

  // Already a date and time (a stored value, or an ISO string with a time): keep it exactly
  if (expiryDate instanceof Date) return new Date(expiryDate.getTime());
  const raw = String(expiryDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T23:59:59.999+05:30`);
  }
  if (raw.includes('T')) {
    const exact = new Date(raw);
    if (!Number.isNaN(exact.getTime())) return exact;
  }

  const parsed = new Date(expiryDate);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    fallback.setHours(23, 59, 59, 999);
    return fallback;
  }

  // If midnight UTC from a date-only parse, push to end of that day (+0530)
  if (
    parsed.getUTCHours() === 0 &&
    parsed.getUTCMinutes() === 0 &&
    parsed.getUTCSeconds() === 0
  ) {
    const y = parsed.getUTCFullYear();
    const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
    const d = String(parsed.getUTCDate()).padStart(2, '0');
    return new Date(`${y}-${m}-${d}T23:59:59.999+05:30`);
  }

  return parsed;
}

/**
 * This claim's share of what the donor said: the donation's weight and
 * servings split by quantity. Donations from before donors gave a weight fall
 * back to a rough guess from the unit, flagged so it isn't shown as real.
 */
function shareOf(donation, quantity) {
  const total = Number(donation.totalQuantity) || 0;
  const part = total > 0 ? Math.min(1, Number(quantity) / total) : 1;
  if (Number(donation.weightKg) > 0) {
    return {
      weightKg: Math.max(0.1, Number((donation.weightKg * part).toFixed(1))),
      weightEstimated: false,
      servings: Number(donation.servings) > 0 ? Math.max(1, Math.round(donation.servings * part)) : null,
    };
  }
  return { weightKg: estimateWeightKg(quantity, donation.unit), weightEstimated: true, servings: null };
}

/** Rough weight from the unit, only for donations made before donors gave one. */
function estimateWeightKg(quantity, unit) {
  const qty = Math.max(0.1, Number(quantity) || 1);
  const u = String(unit || 'pieces').toLowerCase();
  if (u === 'kg') return qty;
  if (u === 'liters') return qty * 1;
  if (u === 'boxes') return qty * 2;
  if (u === 'portions') return qty * 0.4;
  return qty * 0.5;
}

/** Two different 4-digit handover codes. */
function makeHandoverCodes() {
  const code = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');
  const pickupCode = code();
  let dropoffCode = code();
  while (dropoffCode === pickupCode) dropoffCode = code();
  return { pickupCode, dropoffCode };
}

function makeTrackingId() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `FL-${stamp}-${rand}`;
}

/**
 * Fallback only: a rough Colombo-area point, used when an address cannot be
 * geocoded so the tracking UI still has coordinates to draw.
 */
function defaultPickupLocation(seed = '') {
  const hash = [...String(seed)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const jitter = ((hash % 100) / 1000) - 0.05;
  return {
    lat: 6.9271 + jitter,
    lng: 79.8612 + jitter * 0.6,
  };
}

function toPoint(location) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  return location?.lat != null && location?.lng != null && Number.isFinite(lat) && Number.isFinite(lng)
    ? { lat, lng }
    : null;
}

/**
 * Real coordinates for a Donation or Receiver: the stored location if there
 * is one, otherwise geocode its address and remember the result on the record.
 */
async function resolveLocation(doc, address) {
  const stored = toPoint(doc?.location);
  if (stored) return stored;

  const point = await geocodeAddress(address);
  if (point && doc?._id) {
    await doc.constructor.updateOne({ _id: doc._id }, { $set: { location: point } });
  }
  return point;
}

/**
 * Create the driver-facing Pickup for one receiver claim.
 * A delivery job only exists once someone has claimed food, so every pickup
 * has a real drop-off, and a donation split between receivers gets one
 * pickup per claim.
 */
async function createPickupForClaim({ donation, claim, donor, receiver }) {
  if (!donation?._id || !claim?._id) return null;

  const itemLabel = donation.foodName;
  const recipientLabel = receiver?.orgName || 'Community receiver';

  // A guessed point is flagged, so drivers are told to go by the address instead
  const foundPickup = await resolveLocation(donation, donation.pickupAddress);
  const pickupLoc = foundPickup || defaultPickupLocation(donation.pickupAddress || donation._id);
  // The drop-off chosen in the claim wins over the receiver's saved address
  const dropoffAddress = claim.dropoffAddress || receiver?.pickupAddress || '';
  const foundDrop =
    toPoint(claim.dropoffLocation) || (await resolveLocation(receiver, receiver?.pickupAddress));
  const dropLoc = foundDrop || { lat: pickupLoc.lat + 0.01, lng: pickupLoc.lng - 0.008 };

  const distanceKm = haversineKm(pickupLoc, dropLoc) ?? 0;

  return Pickup.create({
    trackingId: makeTrackingId(),
    donationId: donation._id,
    claimId: claim._id,
    donorName: donor?.businessName || 'FoodLoop Donor',
    itemLabel,
    ...shareOf(donation, claim.claimedQuantity),
    itemQuantity: claim.claimedQuantity,
    itemUnit: donation.unit,
    allergens: donation.allergens || [],
    allergensDeclared: Boolean(donation.allergensDeclared),
    keepCold: Boolean(donation.keepCold),
    locationLabel: donation.pickupAddress || 'Pickup location TBC',
    recipientLabel,
    expiresAt: normalizeExpiryDate(donation.expiryDate),
    pickupFrom: donation.pickupFrom || null,
    pickupUntil: donation.pickupUntil || null,
    receiveUntil: claim.receiveUntil || null,
    status: 'available',
    mode: claim.collection === 'self' ? 'self' : 'driver',
    ...makeHandoverCodes(),
    distanceKm,
    pickupLocation: pickupLoc,
    dropoffLocation: dropLoc,
    pickupAddress: donation.pickupAddress || '',
    dropoffAddress,
    pickupApproximate: !foundPickup,
    dropoffApproximate: !foundDrop,
    // No driver yet: the driver's own position is reported once one accepts
    driverLocation: null,
    // Same 25 km/h estimate the live location updates use
    etaMinutes: Math.max(1, Math.round((distanceKm / 25) * 60)),
    journey: [
      {
        title: 'Donation claimed',
        detail: `${itemLabel} claimed by ${recipientLabel}`,
        timeLabel: new Date().toLocaleString(),
        status: 'done',
        tone: 'green',
      },
      {
        title: 'Waiting for driver',
        detail: 'Available on the Delivery board',
        timeLabel: '',
        status: 'active',
        tone: 'blue',
      },
      {
        title: 'Collect from donor',
        detail: `Collect from ${donor?.businessName || 'the donor'}`,
        timeLabel: '',
        status: 'pending',
        tone: 'blue',
      },
      {
        title: 'Deliver to receiver',
        detail: `Deliver to ${recipientLabel}`,
        timeLabel: '',
        status: 'pending',
        tone: 'green',
      },
    ],
  });
}

module.exports = {
  shareOf,
  normalizeExpiryDate,
  createPickupForClaim,
};
