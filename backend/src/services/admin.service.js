const User = require('../models/User');
const Donor = require('../models/Donor');
const Receiver = require('../models/Receiver');
const Donation = require('../models/Donation');
const DonationClaim = require('../models/DonationClaim');
const Pickup = require('../models/Pickup');
const Report = require('../models/Report');
const ApiError = require('../utils/ApiError');
const notificationEvents = require('./notificationEvents.service');
const { closeOpenWork } = require('./suspension.service');
const { USER_ROLES, ACCOUNT_STATUS } = require('../config/constants');

const { PENDING, VERIFIED, REJECTED, SUSPENDED } = ACCOUNT_STATUS;
const MEMBER_ROLES = [USER_ROLES.DONOR, USER_ROLES.RECEIVER, USER_ROLES.DRIVER];
// A delivery someone has taken on but not finished
const IN_PROGRESS = ['assigned', 'in_transit'];

// What each review action does, and which states it can start from
const ACTIONS = {
  approve: { from: [PENDING, REJECTED], to: VERIFIED, needsReason: false },
  reject: { from: [PENDING], to: REJECTED, needsReason: true },
  suspend: { from: [VERIFIED, PENDING], to: SUSPENDED, needsReason: true },
  reinstate: { from: [SUSPENDED], to: VERIFIED, needsReason: false },
};

const STATUS_FILTERS = new Set(Object.values(ACCOUNT_STATUS));

/** Accounts for the admin review list, newest first, optionally by status and role. */
async function listAccounts({ status, role } = {}) {
  const query = { role: { $in: MEMBER_ROLES } };
  if (status) {
    if (!STATUS_FILTERS.has(status)) throw new ApiError(400, 'Unknown account status.');
    // Older accounts may have no stored status; they count as approved
    query.status = status === VERIFIED ? { $in: [VERIFIED, null] } : status;
  }
  if (role) {
    if (!MEMBER_ROLES.includes(role)) throw new ApiError(400, 'Unknown role.');
    query.role = role;
  }
  const users = await User.find(query).sort({ createdAt: -1 }).limit(200);
  return users.map((u) => u.toJSON({ virtuals: true }));
}

/** Approve, reject, suspend or reinstate one account. Returns { user, cleanup }. */
async function reviewAccount(userId, action, reason) {
  const rule = ACTIONS[action];
  if (!rule) throw new ApiError(400, 'Unknown review action.');

  const note = String(reason || '').trim();
  if (rule.needsReason && !note) {
    throw new ApiError(400, 'Give a reason. The account owner will see it.');
  }
  if (note.length > 500) throw new ApiError(400, 'Keep the reason under 500 characters.');

  const user = await User.findById(userId);
  if (!user || !MEMBER_ROLES.includes(user.role)) throw new ApiError(404, 'Account not found.');

  const current = user.status || VERIFIED;
  if (!rule.from.includes(current)) {
    throw new ApiError(409, `This account is ${current.toLowerCase()}, so it can’t be ${pastTense(action)}.`);
  }

  user.status = rule.to;
  user.reviewNote = rule.to === VERIFIED ? '' : note;
  user.reviewedAt = new Date();
  await user.save({ validateBeforeSave: false });

  // Donor and receiver profiles carry their own "verified" flag; keep it in step
  const verified = rule.to === VERIFIED;
  if (user.role === USER_ROLES.DONOR) {
    await Donor.updateOne({ userId: user._id }, { isVerifiedByAdmin: verified });
  } else if (user.role === USER_ROLES.RECEIVER) {
    await Receiver.updateOne({ userId: user._id }, { isVerifiedByAdmin: verified });
  }

  // A suspended account's listings, claims and jobs don't carry on without it
  const cleanup = rule.to === SUSPENDED ? await closeOpenWork(user) : null;

  await notificationEvents.accountReviewed(user, action);
  return { user: user.toJSON({ virtuals: true }), cleanup };
}

function pastTense(action) {
  return { approve: 'approved', reject: 'rejected', suspend: 'suspended', reinstate: 'reinstated' }[action];
}

/** Headline numbers for the admin overview, from data the app already keeps. */
async function overview() {
  const [accountRows, activeDonations, pendingClaims, pickupRows, inProgress, openReports] = await Promise.all([
    User.aggregate([
      { $match: { role: { $in: MEMBER_ROLES } } },
      { $group: { _id: { role: '$role', status: { $ifNull: ['$status', VERIFIED] } }, count: { $sum: 1 } } },
    ]),
    Donation.countDocuments({ status: 'active' }),
    DonationClaim.countDocuments({ status: 'pending' }),
    Pickup.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Pickup.find({ status: { $in: IN_PROGRESS } })
      .sort({ updatedAt: -1 })
      .limit(10)
      .select('trackingId itemLabel donorName recipientLabel status driver updatedAt')
      .populate('driver', 'name')
      .lean(),
    Report.countDocuments({ status: 'open' }),
  ]);

  const accounts = {};
  for (const role of MEMBER_ROLES) {
    accounts[role] = { [PENDING]: 0, [VERIFIED]: 0, [REJECTED]: 0, [SUSPENDED]: 0 };
  }
  for (const row of accountRows) {
    if (accounts[row._id.role]) accounts[row._id.role][row._id.status] = row.count;
  }

  const deliveries = Object.fromEntries(pickupRows.map((r) => [r._id, r.count]));

  return {
    accounts,
    waitingForApproval: MEMBER_ROLES.reduce((n, role) => n + accounts[role][PENDING], 0),
    activeDonations,
    pendingClaims,
    openReports,
    deliveries: {
      waitingForDriver: deliveries.available || 0,
      inProgress: IN_PROGRESS.reduce((n, s) => n + (deliveries[s] || 0), 0),
      completed: deliveries.completed || 0,
    },
    inProgress: inProgress.map((p) => ({
      trackingId: p.trackingId,
      itemLabel: p.itemLabel,
      donorName: p.donorName,
      recipientLabel: p.recipientLabel,
      status: p.status,
      driverName: p.driver?.name || '',
      updatedAt: p.updatedAt,
    })),
  };
}

module.exports = { listAccounts, reviewAccount, overview, ACTIONS };
