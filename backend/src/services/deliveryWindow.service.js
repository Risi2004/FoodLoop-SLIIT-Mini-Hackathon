/**
 * Can this food still be collected and delivered in time?
 *
 * Food has to be collected inside the donor's pickup window and arrive
 * before both its expiry and the time the receiver can still take it in.
 * A claim, or a driver taking a job, is refused when that is not possible,
 * so nobody finds out at the door.
 */
const { driveTime, estimateMinutes } = require('./routing.service');
const { haversineKm } = require('../utils/geo');

// Time to find a driver and for them to reach the donor, when no driver is known yet
const FIND_DRIVER_MIN = 30;
// Loading at the donor and handing over at the receiver
const HANDOVER_MIN = 10;

function minutesBetween(from, to) {
  return Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000);
}

function earliest(...dates) {
  const valid = dates.filter(Boolean).map((d) => new Date(d));
  return valid.length ? new Date(Math.min(...valid.map((d) => d.getTime()))) : null;
}

function clock(date) {
  return new Date(date).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Colombo',
  });
}

function durationText(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * @param {Object} window
 *   pickupFrom, pickupUntil: the donor's pickup window
 *   expiresAt: when the food stops being safe
 *   receiveUntil: the latest the receiver can take it in (optional)
 * @param {Object} route
 *   from, to: donor and receiver points; driveMinutes: donor -> receiver, if known
 *   toDonorMinutes: driver -> donor when a specific driver is asking, else a default allowance
 * @returns {{ ok: boolean, reason?: string, code?: string, arriveBy?: Date, earliestArrival?: Date }}
 */
function checkWindow(window, route, now = new Date()) {
  const { pickupFrom, pickupUntil, expiresAt, receiveUntil } = window;
  const driveMinutes = route.driveMinutes ?? 0;
  const toDonorMinutes = route.toDonorMinutes ?? FIND_DRIVER_MIN;

  const arriveBy = earliest(expiresAt, receiveUntil);
  const pickupCloses = earliest(pickupUntil, expiresAt);

  // The soonest a driver can be at the donor, but never before the donor opens
  const atDonor = new Date(
    Math.max(now.getTime() + toDonorMinutes * 60000, pickupFrom ? new Date(pickupFrom).getTime() : 0)
  );

  if (pickupCloses && atDonor > pickupCloses) {
    return {
      ok: false,
      code: 'PICKUP_CLOSED',
      reason: `A driver couldn’t reach the donor before pickup closes at ${clock(pickupCloses)}.`,
    };
  }

  const earliestArrival = new Date(atDonor.getTime() + (driveMinutes + HANDOVER_MIN) * 60000);
  if (arriveBy && earliestArrival > arriveBy) {
    const needed = minutesBetween(now, earliestArrival);
    const left = Math.max(0, minutesBetween(now, arriveBy));
    const what =
      receiveUntil && new Date(receiveUntil) < new Date(expiresAt || Infinity)
        ? `you stop receiving at ${clock(arriveBy)}`
        : `it expires at ${clock(arriveBy)}`;
    return {
      ok: false,
      code: 'TOO_LATE',
      reason: `This can’t be delivered in time: it needs about ${durationText(needed)}, and ${what} (${durationText(left)} from now).`,
      earliestArrival,
      arriveBy,
    };
  }

  return { ok: true, earliestArrival, arriveBy };
}

/** checkWindow with the donor -> receiver drive time looked up on the roads. */
async function checkClaimWindow(window, from, to, now = new Date()) {
  const drive = await driveTime(from, to);
  return { ...checkWindow(window, { driveMinutes: drive?.minutes ?? 0 }, now), drive };
}

/**
 * Fast check for a driver looking at the board: straight-line estimates for
 * driver -> donor and donor -> receiver, so a long list needs no network calls.
 */
function checkDriverWindow(window, driverAt, pickupAt, dropoffAt, now = new Date()) {
  const toDonor = estimateMinutes(haversineKm(driverAt, pickupAt));
  const drive = estimateMinutes(haversineKm(pickupAt, dropoffAt));
  return checkWindow(window, { toDonorMinutes: toDonor ?? FIND_DRIVER_MIN, driveMinutes: drive ?? 0 }, now);
}

module.exports = {
  FIND_DRIVER_MIN,
  HANDOVER_MIN,
  checkWindow,
  checkClaimWindow,
  checkDriverWindow,
};
