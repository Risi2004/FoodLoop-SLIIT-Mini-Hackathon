const Donor = require('../models/Donor');
const User = require('../models/User');
const Receiver = require('../models/Receiver');
const ApiError = require('../utils/ApiError');
const { USER_ROLES } = require('../config/constants');

function mapBusinessType(donorType) {
  const value = String(donorType || '').toLowerCase();
  if (value.includes('hotel')) return 'hotel';
  if (value.includes('cater')) return 'caterer';
  if (value.includes('restaurant') || value.includes('bakery') || value.includes('cafe')) {
    return 'restaurant';
  }
  return 'other';
}

function mapOrgType(receiverType) {
  const value = String(receiverType || '').toLowerCase();
  if (value.includes('ngo')) return 'ngo';
  if (value.includes('kitchen') || value.includes('soup')) return 'soup_kitchen';
  if (value.includes('religious') || value.includes('temple') || value.includes('church')) {
    return 'religious';
  }
  if (value.includes('community') || value.includes('shelter') || value.includes('orphan')) {
    return 'community_center';
  }
  return 'other';
}

/**
 * Donation APIs use a separate Donor collection. Auth signup only creates User —
 * bridge them so deployed donors don't hit "Donor profile not found".
 */
async function ensureDonorForUser(user) {
  if (!user?._id) {
    throw new ApiError(401, 'Authentication required');
  }

  const role = String(user.role || '').toUpperCase();
  if (role !== USER_ROLES.DONOR) {
    throw new ApiError(403, 'Only donor accounts can access donor profiles');
  }

  let donor = await Donor.findOne({ userId: user._id });
  if (donor) return donor;

  donor = await Donor.create({
    userId: user._id,
    businessName: user.businessName || user.email?.split('@')[0] || 'Donor',
    businessType: mapBusinessType(user.donorType),
    fssaiLicense: 'PENDING',
    kitchenAddress: user.address || '',
    contactPhone: user.contactNo || '',
    isVerifiedByAdmin: true,
  });

  return donor;
}

async function ensureReceiverForUser(user) {
  if (!user?._id) {
    throw new ApiError(401, 'Authentication required');
  }

  const role = String(user.role || '').toUpperCase();
  if (role !== USER_ROLES.RECEIVER) {
    throw new ApiError(403, 'Only receiver accounts can access receiver profiles');
  }

  let receiver = await Receiver.findOne({ userId: user._id });
  if (receiver) return receiver;

  receiver = await Receiver.create({
    userId: user._id,
    orgName: user.receiverName || user.email?.split('@')[0] || 'Receiver',
    orgType: mapOrgType(user.receiverType),
    registrationNumber: '',
    pickupAddress: user.address || '',
    contactPhone: user.contactNo || '',
    isVerifiedByAdmin: true,
  });

  return receiver;
}

/**
 * Save a donor's or receiver's own profile changes ({ name, contactNo, address })
 * on the User, and mirror them onto the Donor or Receiver record that the
 * donation and pickup flows read, so every screen shows the same details.
 */
async function updateMyProfile(user, updates) {
  const role = String(user?.role || '').toUpperCase();
  if (role !== USER_ROLES.DONOR && role !== USER_ROLES.RECEIVER) {
    throw new ApiError(403, 'Only donor and receiver accounts can edit their profile here');
  }

  const isDonor = role === USER_ROLES.DONOR;
  const userSet = {};
  if (updates.name !== undefined) userSet[isDonor ? 'businessName' : 'receiverName'] = updates.name;
  if (updates.contactNo !== undefined) userSet.contactNo = updates.contactNo;
  if (updates.address !== undefined) userSet.address = updates.address;

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: userSet },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw new ApiError(404, 'User profile not found.');
  }

  if (isDonor) {
    const donor = await ensureDonorForUser(updated);
    const set = {};
    if (updates.name !== undefined) set.businessName = updates.name;
    if (updates.contactNo !== undefined) set.contactPhone = updates.contactNo;
    if (updates.address !== undefined) set.kitchenAddress = updates.address;
    await Donor.updateOne({ _id: donor._id }, { $set: set });
  } else {
    const receiver = await ensureReceiverForUser(updated);
    const set = {};
    const change = { $set: set };
    if (updates.name !== undefined) set.orgName = updates.name;
    if (updates.contactNo !== undefined) set.contactPhone = updates.contactNo;
    if (updates.address !== undefined && updates.address !== receiver.pickupAddress) {
      set.pickupAddress = updates.address;
      // The cached map point belonged to the old address; it is geocoded again on the next claim
      change.$unset = { location: '' };
    }
    await Receiver.updateOne({ _id: receiver._id }, change);
  }

  return updated;
}

module.exports = {
  ensureDonorForUser,
  ensureReceiverForUser,
  updateMyProfile,
};
