const Donation = require('../models/Donation');
const DonationClaim = require('../models/DonationClaim');
const Pickup = require('../models/Pickup');
const Donor = require('../models/Donor');
const Receiver = require('../models/Receiver');
const Driver = require('../models/Driver');
const { USER_ROLES } = require('../config/constants');
const { cancelUncollected, releaseJobsOf } = require('./pickup.service');

/*
 * When an admin suspends an account, its open work mustn't carry on without
 * it. Everything goes through the same paths as a donor withdrawing, a
 * receiver cancelling or a driver handing a job back, so the other people
 * involved are told in the usual way. Food already in a driver's vehicle
 * keeps going: stopping it would only waste it.
 */

/** A suspended donor's open listings come down, and uncollected deliveries are called off. */
async function closeDonorWork(userId) {
  const donor = await Donor.findOne({ userId }).select('_id').lean();
  if (!donor) return { withdrawnDonations: 0, cancelledDeliveries: 0, stillOnTheWay: 0 };

  const open = await Donation.find({ donorId: donor._id, status: { $in: ['active', 'fulfilled'] } }).select('_id').lean();
  const ids = open.map((d) => d._id);
  if (!ids.length) return { withdrawnDonations: 0, cancelledDeliveries: 0, stillOnTheWay: 0 };

  await Donation.updateMany({ _id: { $in: ids } }, { status: 'withdrawn', remainingQuantity: 0 });
  // The words matter: "donor" tells the receiver it was withdrawn
  const cancelled = await cancelUncollected(
    { donationId: { $in: ids } },
    'The donor’s account was suspended, so this donation was withdrawn'
  );
  await DonationClaim.updateMany({ donationId: { $in: ids }, status: 'pending' }, { status: 'cancelled' });
  const stillOnTheWay = await Pickup.countDocuments({ donationId: { $in: ids }, status: 'in_transit' });
  return { withdrawnDonations: ids.length, cancelledDeliveries: cancelled.length, stillOnTheWay };
}

/** A suspended receiver's uncollected claims are cancelled and the food goes back on its listing. */
async function closeReceiverWork(userId) {
  const receiver = await Receiver.findOne({ userId }).select('_id').lean();
  if (!receiver) return { cancelledClaims: 0, stillOnTheWay: 0 };

  const claims = await DonationClaim.find({ receiverId: receiver._id, status: { $in: ['pending', 'approved'] } }).lean();
  const now = new Date();
  let cancelledClaims = 0;
  for (const claim of claims) {
    const cancelled = await cancelUncollected({ claimId: claim._id }, 'The receiver’s account was suspended');
    if (!cancelled.length) {
      // No delivery (or it was collected a moment ago): close the claim only if it's still open
      const closed = await DonationClaim.updateOne(
        { _id: claim._id, status: { $in: ['pending', 'approved'] } },
        { status: 'cancelled' }
      );
      if (!closed.modifiedCount) continue;
    }
    cancelledClaims += 1;
    // What they'd claimed is free for someone else, if the listing is still open
    await Donation.updateOne(
      {
        _id: claim.donationId,
        status: { $in: ['active', 'fulfilled'] },
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
      },
      { $inc: { remainingQuantity: claim.claimedQuantity }, $set: { status: 'active' } }
    );
  }
  const stillOnTheWay = await DonationClaim.countDocuments({ receiverId: receiver._id, status: 'picked_up' });
  return { cancelledClaims, stillOnTheWay };
}

/** A suspended driver's accepted jobs go back on the board for other drivers. */
async function closeDriverWork(userId) {
  const driver = await Driver.findOne({ userId }).select('_id').lean();
  if (!driver) return { releasedJobs: 0, stillOnTheWay: 0 };
  const releasedJobs = await releaseJobsOf(driver._id);
  const stillOnTheWay = await Pickup.countDocuments({ driver: driver._id, status: 'in_transit' });
  return { releasedJobs, stillOnTheWay };
}

/** Close an account's open work; returns what was done, for the admin. */
async function closeOpenWork(user) {
  if (user.role === USER_ROLES.DONOR) return closeDonorWork(user._id);
  if (user.role === USER_ROLES.RECEIVER) return closeReceiverWork(user._id);
  if (user.role === USER_ROLES.DRIVER) return closeDriverWork(user._id);
  return {};
}

module.exports = { closeOpenWork };
