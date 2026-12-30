const Pickup = require('../models/Pickup');
const { expireStalePickups } = require('./pickup.service');
const notificationEvents = require('./notificationEvents.service');

// Same lead time the app uses for its "no driver yet" warning
const NO_DRIVER_WARN_MIN = 60;
const EVERY_MS = 5 * 60 * 1000;

/**
 * Things nobody's action triggers: food expiring, and jobs still without a
 * driver as pickup is about to close. Each warning is sent once (notify's key).
 */
async function sweep(now = new Date()) {
  await expireStalePickups(now); // its stage changes notify on their own

  const soon = new Date(now.getTime() + NO_DRIVER_WARN_MIN * 60000);
  const waiting = await Pickup.find({
    status: 'available',
    mode: { $ne: 'self' },
    claimId: { $ne: null },
    pickupUntil: { $gt: now, $lte: soon },
  }).lean();
  for (const pickup of waiting) {
    await notificationEvents.noDriverYet(pickup);
  }
  return { warned: waiting.length };
}

let timer = null;

/** Run the sweep every few minutes while the server is up. */
function startNotificationSweep() {
  if (timer) return;
  const run = () => sweep().catch((err) => console.error('[sweep]', err.message));
  timer = setInterval(run, EVERY_MS);
  timer.unref(); // never keeps the process alive on its own
  setTimeout(run, 30 * 1000).unref();
}

module.exports = { sweep, startNotificationSweep, NO_DRIVER_WARN_MIN };
