const DonationClaim = require('../models/DonationClaim');
const Donation = require('../models/Donation');
const Donor = require('../models/Donor');
const Receiver = require('../models/Receiver');
const Driver = require('../models/Driver');
const Pickup = require('../models/Pickup');
const User = require('../models/User');
const { REPORT_REASONS } = require('../models/Report');
const { notify } = require('./notify.service');
const { haversineKm } = require('../utils/geo');

/*
 * Who hears about what. Each function works out the people involved, writes
 * the words, and hands them to notify(), which never throws.
 */

// How far "near you" reaches when someone hasn't chosen
const DEFAULT_NEARBY_KM = { DRIVER: 10, RECEIVER: 15 };

function clock(date) {
  return new Date(date).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Colombo',
  });
}

/** "10 boxes" or "about 3 kg": what the donor said, else the weight. */
function loadText(pickup) {
  if (pickup.itemQuantity && pickup.itemUnit) return `${pickup.itemQuantity} ${pickup.itemUnit}`;
  return pickup.weightKg ? `about ${pickup.weightKg} kg` : 'food';
}

/** Account ids of the donor, receiver and driver on one delivery. */
async function peopleOn(pickup) {
  const [claim, donation, driver] = await Promise.all([
    pickup.claimId ? DonationClaim.findById(pickup.claimId).select('receiverId').lean() : null,
    pickup.donationId ? Donation.findById(pickup.donationId).select('donorId').lean() : null,
    pickup.driver ? Driver.findById(pickup.driver._id || pickup.driver).select('userId name').lean() : null,
  ]);
  const [receiver, donor] = await Promise.all([
    claim ? Receiver.findById(claim.receiverId).select('userId').lean() : null,
    donation ? Donor.findById(donation.donorId).select('userId').lean() : null,
  ]);
  return {
    donor: donor?.userId || null,
    receiver: receiver?.userId || null,
    driver: driver?.userId || null,
    driverName: driver?.name || 'A volunteer driver',
  };
}

/** Of these account ids, the ones still allowed to act (approved, or from before approval). */
async function activeOnly(userIds) {
  if (!userIds.length) return [];
  const users = await User.find({
    _id: { $in: userIds },
    status: { $in: ['VERIFIED', null] },
  })
    .select('_id notificationPrefs')
    .lean();
  return users;
}

function withinReach(user, role, from, to) {
  const km = haversineKm(from, to);
  if (km == null) return { ok: true, km: null }; // no location: better to tell them than miss them
  const reach = user.notificationPrefs?.nearbyKm ?? DEFAULT_NEARBY_KM[role];
  return { ok: km <= reach, km };
}

/**
 * A delivery changed stage. `status` is the claim's new status: approved
 * (driver accepted), pending (driver handed it back), picked_up, delivered,
 * expired or cancelled.
 */
async function deliveryChanged(pickup, status) {
  const p = await peopleOn(pickup);
  const item = pickup.itemLabel;
  const tid = pickup.trackingId;
  const follow = tid ? `/follow/${tid}` : '/receiver/claims';
  const receipt = tid ? `/receipt/${tid}` : '/receiver/claims';
  const key = (suffix) => `${pickup._id}:${status}${suffix ? `:${suffix}` : ''}`;

  switch (status) {
    case 'approved':
      await notify(p.receiver, {
        kind: 'deliveries',
        title: `${p.driverName} is collecting ${item}`,
        body: `They’re heading to ${pickup.donorName}. Have your code ready for when they reach you.`,
        link: follow,
        tone: 'blue',
        key: key(p.driver),
      });
      await notify(p.donor, {
        kind: 'deliveries',
        title: `${p.driverName} is coming for ${item}`,
        body: 'Give them your pickup code when they arrive.',
        link: '/donor/donations',
        tone: 'blue',
        key: key(p.driver),
      });
      return;

    case 'pending':
      // No key: a job can be handed back more than once
      await notify([p.receiver, p.donor], {
        kind: 'deliveries',
        title: `${item} needs a new driver`,
        body: 'The driver handed the job back, so it’s open to other drivers again.',
        link: p.receiver ? '/receiver/claims' : '/donor/donations',
        tone: 'amber',
      });
      safely(jobAvailable)(pickup, { again: true });
      return;

    case 'picked_up':
      await notify(p.receiver, {
        kind: 'deliveries',
        title: `${item} is on the way`,
        body: `${p.driverName} collected it from ${pickup.donorName}.`,
        link: follow,
        tone: 'blue',
        key: key(),
      });
      await notify(p.donor, {
        kind: 'deliveries',
        title: `${item} was collected`,
        body: `${p.driverName} is taking it to ${pickup.recipientLabel || 'the receiver'}.`,
        link: '/donor/donations',
        tone: 'green',
        key: key(),
      });
      return;

    case 'delivered':
      if (pickup.mode === 'self') {
        // The donor confirmed it themselves, so only the receiver needs telling
        await notify(p.receiver, {
          kind: 'deliveries',
          title: `You collected ${item}`,
          body: `${pickup.donorName} confirmed the handover. Your receipt is ready.`,
          link: receipt,
          tone: 'green',
          key: key(),
        });
        return;
      }
      await notify(p.receiver, {
        kind: 'deliveries',
        title: `${item} was delivered`,
        body: `${loadText(pickup)} from ${pickup.donorName}. Your receipt is ready.`,
        link: receipt,
        tone: 'green',
        key: key(),
      });
      await notify(p.donor, {
        kind: 'deliveries',
        title: `${item} reached ${pickup.recipientLabel || 'the receiver'}`,
        body: 'Thank you for donating. The receipt is ready.',
        link: receipt,
        tone: 'green',
        key: key(),
      });
      return;

    case 'expired':
      await notify([p.receiver, p.donor, p.driver], {
        kind: 'deliveries',
        title: `${item} didn’t make it`,
        body: `${pickup.closedReason || 'It expired before it could be delivered'}.`,
        link: p.receiver ? '/receiver/claims' : '/donor/donations',
        tone: 'muted',
        key: key(),
      });
      return;

    case 'cancelled': {
      const byDonor = /donor/i.test(pickup.closedReason || '');
      if (byDonor) {
        await notify(p.receiver, {
          kind: 'deliveries',
          title: `${pickup.donorName} withdrew ${item}`,
          body: 'It hadn’t been collected yet, so this delivery is off.',
          link: '/receiver/claims',
          tone: 'muted',
          key: key(),
        });
      } else {
        await notify(p.donor, {
          kind: 'claims',
          title: `${pickup.recipientLabel || 'A receiver'} cancelled their claim on ${item}`,
          body: 'If your listing is still open, what they claimed is back on it.',
          link: '/donor/donations',
          tone: 'muted',
          key: key(),
        });
      }
      await notify(p.driver, {
        kind: 'jobs',
        title: `Job called off: ${item}`,
        body: `${byDonor ? 'The donor withdrew it' : 'The receiver cancelled'}. You’re free to take another job.`,
        link: '/delivery',
        tone: 'muted',
        key: key(),
      });
      return;
    }

    default:
  }
}

/** A receiver claimed food: tell the donor, and nearby drivers if it needs one. */
async function claimMade({ donation, claim, pickup, receiver }) {
  const donor = await Donor.findById(donation.donorId).select('userId').lean();
  const self = claim.collection === 'self';
  await notify(donor?.userId, {
    kind: 'claims',
    title: `${receiver.orgName || pickup?.recipientLabel || 'A receiver'} claimed ${claim.claimedQuantity} ${donation.unit} of ${donation.foodName}`,
    body: self
      ? 'They’ll collect it themselves. Ask for their code when they arrive.'
      : 'A volunteer driver will collect it. You’ll hear when one accepts.',
    link: '/donor/donations',
    tone: 'green',
    key: `claim:${claim._id}`,
  });
  // Not awaited: telling every nearby driver shouldn't hold up the receiver
  if (pickup && !self) safely(jobAvailable)(pickup);
}

/** The receiver will fetch it themselves instead of waiting for a driver. */
async function selfCollectChosen(pickup) {
  const p = await peopleOn(pickup);
  await notify(p.donor, {
    kind: 'claims',
    title: `${pickup.recipientLabel || 'The receiver'} will collect ${pickup.itemLabel} themselves`,
    body: 'Ask for their 4-digit code when they arrive, then hand it over.',
    link: '/donor/donations',
    tone: 'blue',
    key: `${pickup._id}:self`,
  });
}

/**
 * A job needs a driver: tell approved drivers near the donor who aren't
 * already on a delivery. `again` for a job handed back, `urgent` when pickup
 * is about to close.
 */
async function jobAvailable(pickup, { again = false, urgent = false } = {}) {
  if (pickup.mode === 'self') return;
  const drivers = await Driver.find({ userId: { $ne: null } }).select('_id userId lastLocation').lean();
  const busy = new Set(
    (await Pickup.find({ status: { $in: ['assigned', 'in_transit'] }, driver: { $ne: null } }).select('driver').lean()).map(
      (b) => String(b.driver)
    )
  );
  const free = drivers.filter((d) => !busy.has(String(d._id)));
  const users = new Map((await activeOnly(free.map((d) => d.userId))).map((u) => [String(u._id), u]));

  for (const driver of free) {
    const user = users.get(String(driver.userId));
    if (!user) continue;
    const reach = withinReach(user, 'DRIVER', driver.lastLocation, pickup.pickupLocation);
    if (!reach.ok) continue;
    const away = reach.km != null ? ` · ${reach.km} km from you` : '';
    const closes = pickup.pickupUntil ? ` Pickup closes ${clock(pickup.pickupUntil)}.` : '';
    await notify(user._id, {
      kind: 'jobs',
      title: urgent ? `Still needs a driver: ${pickup.itemLabel}` : `New job near you: ${pickup.itemLabel}`,
      body: `${loadText(pickup)} from ${pickup.donorName} to ${pickup.recipientLabel || 'a receiver'}${away}.${closes}`,
      link: '/delivery',
      tone: urgent ? 'amber' : 'blue',
      key: urgent ? `job:${pickup._id}:urgent` : again ? null : `job:${pickup._id}`,
    });
  }
}

/** New food was posted: tell approved receivers near it. */
async function donationPosted(donation, donor) {
  const receivers = await Receiver.find({ userId: { $ne: null } }).select('userId location').lean();
  const users = new Map((await activeOnly(receivers.map((r) => r.userId))).map((u) => [String(u._id), u]));
  for (const receiver of receivers) {
    const user = users.get(String(receiver.userId));
    if (!user) continue;
    const reach = withinReach(user, 'RECEIVER', receiver.location, donation.location);
    if (!reach.ok) continue;
    const away = reach.km != null ? ` · ${reach.km} km away` : '';
    const until = donation.pickupUntil ? ` Pickup until ${clock(donation.pickupUntil)}.` : '';
    await notify(user._id, {
      kind: 'food',
      title: `New food: ${donation.foodName}`,
      body: `${donation.totalQuantity} ${donation.unit} from ${donor.businessName || 'a donor'}${away}.${until}`,
      link: '/receiver/find',
      tone: 'blue',
      key: `food:${donation._id}`,
    });
  }
}

/** Nobody has taken a job and its pickup window is closing. */
async function noDriverYet(pickup) {
  const p = await peopleOn(pickup);
  const closes = clock(pickup.pickupUntil);
  await notify(p.receiver, {
    kind: 'deliveries',
    title: `No driver yet for ${pickup.itemLabel}`,
    body: `Pickup closes ${closes}. You can collect it yourselves from My claims.`,
    link: '/receiver/claims',
    tone: 'amber',
    key: `${pickup._id}:nodriver`,
  });
  await notify(p.donor, {
    kind: 'deliveries',
    title: `No driver yet for ${pickup.itemLabel}`,
    body: `Pickup closes ${closes}. ${pickup.recipientLabel || 'The receiver'} may come for it themselves.`,
    link: '/donor/donations',
    tone: 'amber',
    key: `${pickup._id}:nodriver`,
  });
  await safely(jobAvailable)(pickup, { urgent: true });
}

/** An admin approved, rejected, suspended or reinstated this account. */
async function accountReviewed(user, action) {
  const words = {
    approve: ['Your account is approved', 'You can now use everything on FoodLoop.', 'green'],
    reinstate: ['Your account is active again', 'You can use FoodLoop as before.', 'green'],
    reject: ['Your account wasn’t approved', user.reviewNote ? `Reason: ${user.reviewNote}` : 'Contact us if you think this is a mistake.', 'muted'],
  }[action];
  // A suspended account can't sign in to read it, so there's nothing to send
  if (!words) return;
  const [title, body, tone] = words;
  const home = { DONOR: '/donor', RECEIVER: '/receiver', DRIVER: '/driver' }[user.role] || '/';
  await notify(user._id, { kind: 'account', title, body, link: home, tone, key: `account:${action}:${Date.now()}` });
}

/** Account ids of every admin who can still sign in. */
async function adminIds() {
  const admins = await User.find({ role: 'ADMIN', status: { $ne: 'SUSPENDED' } }).select('_id').lean();
  return admins.map((a) => a._id);
}

/** Someone signed up and can't do anything until an admin approves them. */
async function accountWaiting(user) {
  const name = user.businessName || user.receiverName || user.driverName || 'Someone';
  const role = { DONOR: 'a donor', RECEIVER: 'a receiver', DRIVER: 'a driver' }[user.role] || 'a member';
  await notify(await adminIds(), {
    kind: 'signups',
    title: `${name} is waiting for approval`,
    body: `They signed up as ${role}. Check their details to approve or reject them.`,
    link: '/admin/users',
    tone: 'amber',
    key: `signup:${user._id}`,
  });
}

/** Someone on a delivery reported a problem with someone else on it. */
async function reportFiled(report) {
  await notify(await adminIds(), {
    kind: 'reports',
    title: `Problem reported on ${report.itemLabel || 'a delivery'}`,
    body: `The ${report.reporterRole} reported the ${report.aboutRole}: ${REPORT_REASONS[report.reason]}.`,
    link: '/admin/reports',
    tone: 'amber',
    key: `report:${report._id}:filed`,
  });
}

/** A notification problem is logged, never passed on to the action that caused it. */
function safely(fn) {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      console.error(`[notifications] ${fn.name}:`, err.message);
      return undefined;
    }
  };
}

module.exports = {
  deliveryChanged: safely(deliveryChanged),
  claimMade: safely(claimMade),
  selfCollectChosen: safely(selfCollectChosen),
  jobAvailable: safely(jobAvailable),
  donationPosted: safely(donationPosted),
  noDriverYet: safely(noDriverYet),
  accountReviewed: safely(accountReviewed),
  accountWaiting: safely(accountWaiting),
  reportFiled: safely(reportFiled),
  // Not wrapped: callers outside notifications need its errors
  peopleOn,
  DEFAULT_NEARBY_KM,
};
