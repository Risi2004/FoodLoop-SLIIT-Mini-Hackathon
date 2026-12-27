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
  const { description, expiryDate } = req.body || {};
  const unit = String(req.body?.unit || 'pieces').trim().toLowerCase();
  const foodName = String(req.body?.foodName || '').trim();
  const pickupAddress = String(req.body?.pickupAddress || '').trim();
  const totalQuantity = Number(req.body?.totalQuantity);
  const normalizedExpiry = normalizeExpiryDate(expiryDate);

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
  if (normalizedExpiry < new Date()) {
    return res.status(400).json({ error: 'Expiry date cannot be in the past' });
  }

  try {
    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);

    // Resolved up front so a later claim does not wait on the geocoder.
    // null (address not found / geocoder down) is fine: it is retried at claim time.
    const location = await geocodeAddress(pickupAddress);

    const donation = new Donation({
      donorId: donor._id,
      foodName,
      totalQuantity,
      remainingQuantity: totalQuantity,
      description,
      pickupAddress,
      ...(location ? { location } : {}),
      expiryDate: normalizedExpiry,
      unit
    });
    await donation.save();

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
    // Hide anything already past its expiry, to the minute
    const donations = await Donation.find({
      status: 'active',
      remainingQuantity: { $gt: 0 },
      $or: [
        { expiryDate: { $gt: new Date() } },
        { expiryDate: null },
      ],
    })
      .populate('donorId', 'businessName kitchenAddress contactPhone')
      .sort({ createdAt: -1 });
    res.json(donations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// Claim a donation (receiver only) + create the delivery Pickup for this claim
exports.claimDonation = async (req, res) => {
  const quantity = Number(req.body?.quantity);
  const donationId = req.params.id;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return res.status(400).json({ error: 'Invalid quantity' });
  }

  try {
    const user = await loadAuthUser(req);
    const receiver = await ensureReceiverForUser(user);

    // Read first so the reply can say exactly why a claim is refused
    const now = new Date();
    const donation = await Donation.findById(donationId).select('unit expiryDate status remainingQuantity');
    if (!donation) {
      return res.status(404).json({ error: 'This donation no longer exists' });
    }
    if (donation.expiryDate && donation.expiryDate <= now) {
      return res.status(409).json({ error: 'This food has expired and can no longer be claimed' });
    }
    const badQuantity = quantityProblem(quantity, donation.unit || 'pieces');
    if (badQuantity) {
      return res.status(400).json({ error: badQuantity });
    }

    // The expiry and quantity are checked again here, atomically, so two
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
        status: 'pending'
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

// Get all donations for the logged-in donor
exports.getDonorDonations = async (req, res) => {
  try {
    const user = await loadAuthUser(req);
    const donor = await ensureDonorForUser(user);
    const donations = await Donation.find({ donorId: donor._id })
      .sort({ createdAt: -1 });
    res.json(donations);
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};

const Pickup = require('../models/Pickup');

/** Pickups keyed by claim id, so each claim can show its delivery state. */
async function pickupsByClaim(claimIds) {
  const pickups = await Pickup.find({ claimId: { $in: claimIds } })
    .select('claimId trackingId status updatedAt')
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
    const pickups = await pickupsByClaim(claims.map((c) => c._id));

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
        };
      })
    );
  } catch (err) {
    console.error(err);
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || 'Server error' });
  }
};
