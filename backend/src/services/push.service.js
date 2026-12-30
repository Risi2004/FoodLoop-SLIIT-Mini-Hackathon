const webpush = require('web-push');
const AppSetting = require('../models/AppSetting');
const PushSubscription = require('../models/PushSubscription');

/*
 * Browser push alerts. Push needs a key pair (VAPID) that identifies this
 * server to the browsers' push services. Rather than asking the host to set
 * one up, the server makes its own the first time it needs it and keeps it in
 * the database, so every restart and every instance uses the same pair.
 */

const SETTING_KEY = 'vapid';
// Shown to push services as the sender; the public site is enough
const SUBJECT = process.env.PUSH_SUBJECT || 'https://food-loop-sliit-mini-hackathon.vercel.app';

let cachedKeys = null;
// Tests swap this out so nothing leaves the machine
let send = (subscription, payload, options) => webpush.sendNotification(subscription, payload, options);

function pushDisabled() {
  return process.env.PUSH_DISABLED === 'true';
}

async function vapidKeys() {
  if (cachedKeys) return cachedKeys;
  let setting = await AppSetting.findOne({ key: SETTING_KEY }).lean();
  if (!setting) {
    try {
      // $setOnInsert: if two instances race, the first pair wins for both
      await AppSetting.updateOne(
        { key: SETTING_KEY },
        { $setOnInsert: { value: webpush.generateVAPIDKeys() } },
        { upsert: true }
      );
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
    setting = await AppSetting.findOne({ key: SETTING_KEY }).lean();
  }
  cachedKeys = setting.value;
  return cachedKeys;
}

/** The public half, which browsers need to subscribe. */
async function publicKey() {
  return (await vapidKeys()).publicKey;
}

/** Save a browser's subscription for this account (re-saving moves it between accounts). */
async function subscribe(userId, subscription) {
  const endpoint = String(subscription?.endpoint || '');
  const p256dh = String(subscription?.keys?.p256dh || '');
  const auth = String(subscription?.keys?.auth || '');
  if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return null;
  return PushSubscription.findOneAndUpdate(
    { endpoint },
    { userId, endpoint, keys: { p256dh, auth } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function unsubscribe(userId, endpoint) {
  await PushSubscription.deleteOne({ userId, endpoint: String(endpoint || '') });
}

/**
 * Show { title, body, link, tag } on every device this account turned alerts
 * on for. Never throws: an alert that can't be sent mustn't break the action
 * that caused it.
 */
async function sendToUser(userId, payload) {
  if (pushDisabled()) return 0;
  try {
    const subscriptions = await PushSubscription.find({ userId }).lean();
    if (!subscriptions.length) return 0;
    const keys = await vapidKeys();
    const options = {
      TTL: 6 * 60 * 60, // food moves fast; an alert older than this isn't worth showing
      vapidDetails: { subject: SUBJECT, publicKey: keys.publicKey, privateKey: keys.privateKey },
    };
    const body = JSON.stringify(payload);
    let delivered = 0;
    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await send({ endpoint: sub.endpoint, keys: sub.keys }, body, options);
          delivered += 1;
        } catch (err) {
          // 404/410: the browser dropped this subscription, so forget it
          if (err.statusCode === 404 || err.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id });
          } else {
            console.error('[push] send failed:', err.statusCode || err.message);
          }
        }
      })
    );
    return delivered;
  } catch (err) {
    console.error('[push]', err.message);
    return 0;
  }
}

module.exports = {
  publicKey,
  subscribe,
  unsubscribe,
  sendToUser,
  // For tests
  _setSender(fn) {
    send = fn;
  },
  _resetKeys() {
    cachedKeys = null;
  },
};
