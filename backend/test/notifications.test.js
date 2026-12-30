/**
 * Notifications and push alerts, against a real local MongoDB. Runs only when
 * TEST_MONGODB_URI points at a local database, in its own database (name +
 * "_notif"). Push sending is replaced, so nothing leaves the machine.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const baseUri = process.env.TEST_MONGODB_URI || '';
const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(baseUri);
const skip = !baseUri ? 'set TEST_MONGODB_URI to a local database to run' : !isLocal ? 'TEST_MONGODB_URI must be a local database' : false;
const uri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/$1_notif$2');

const DONOR_SPOT = { lat: 6.9147, lng: 79.8778 };
const NEAR_SPOT = { lat: 6.9022, lng: 79.8607 }; // about 2 km away
const FAR_SPOT = { lat: 7.2906, lng: 80.6337 }; // Kandy

test.describe('Notifications', { skip }, () => {
  let mongoose, server, base, push, Notification;
  const tokens = {};
  const ids = {};
  const sent = [];
  let failFor = new Map(); // endpoint -> status code the fake push service answers with

  test.before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    process.env.RATE_LIMIT_DISABLED = 'true';
    delete process.env.PUSH_DISABLED;
    mongoose = require('mongoose');
    const User = require('../src/models/User');
    Notification = require('../src/models/Notification');
    push = require('../src/services/push.service');
    push._setSender(async (subscription, payload) => {
      if (failFor.has(subscription.endpoint)) {
        const err = new Error('push refused');
        err.statusCode = failFor.get(subscription.endpoint);
        throw err;
      }
      sent.push({ endpoint: subscription.endpoint, ...JSON.parse(payload) });
    });
    const app = require('../src/app');

    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase();
    await Notification.syncIndexes();
    const people = [
      ['donor', { role: 'DONOR', businessName: 'Corner Bakery', donorType: 'Bakery' }],
      ['receiver', { role: 'RECEIVER', receiverName: 'Near Kitchen', receiverType: 'NGO' }],
      ['farReceiver', { role: 'RECEIVER', receiverName: 'Hill Kitchen', receiverType: 'NGO' }],
      ['driver', { role: 'DRIVER', driverName: 'Near Driver', vehicleType: 'car', vehicleNumber: 'AB-1' }],
      ['farDriver', { role: 'DRIVER', driverName: 'Far Driver', vehicleType: 'car', vehicleNumber: 'AB-2' }],
      ['admin', { role: 'ADMIN' }],
    ];
    for (const [name, fields] of people) {
      const user = await User.create({ email: `${name.toLowerCase()}@example.com`, password: 'pass1234', contactNo: '0771', address: 'Somewhere', ...fields });
      ids[name] = user._id;
    }

    await new Promise((resolve) => { server = app.listen(0, resolve); });
    base = `http://127.0.0.1:${server.address().port}/api`;
    for (const [name] of people) {
      const res = await call('POST', '/auth/login', { body: { email: `${name.toLowerCase()}@example.com`, password: 'pass1234' } });
      assert.equal(res.status, 200, `${name} login`);
      tokens[name] = res.body.data.token;
    }

    // Where everyone is: receivers by their saved drop-off, drivers by opening the board
    const receivers = mongoose.connection.db.collection('receivers');
    await receivers.updateOne({ userId: ids.receiver }, { $set: { location: NEAR_SPOT } });
    await receivers.updateOne({ userId: ids.farReceiver }, { $set: { location: FAR_SPOT } });
    await call('GET', `/pickups/available?lat=${NEAR_SPOT.lat}&lng=${NEAR_SPOT.lng}`, { as: 'driver' });
    await call('GET', `/pickups/available?lat=${FAR_SPOT.lat}&lng=${FAR_SPOT.lng}`, { as: 'farDriver' });

    for (const name of ['donor', 'receiver', 'farReceiver', 'driver', 'farDriver']) {
      const res = await call('POST', '/notifications/push-subscriptions', {
        as: name,
        body: { subscription: { endpoint: `https://push.example.com/${name}`, keys: { p256dh: 'key', auth: 'auth' } } },
      });
      assert.equal(res.status, 201, JSON.stringify(res.body));
    }
  });

  test.after(async () => {
    server?.close();
    await mongoose?.disconnect();
  });

  async function call(method, path, { body, as } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }

  /** Some notifications are sent in the background; wait for them. */
  async function waitFor(check, what) {
    for (let i = 0; i < 40; i += 1) {
      const value = await check();
      if (value) return value;
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.fail(`timed out waiting for ${what}`);
  }

  const titlesOf = async (name) =>
    (await Notification.find({ userId: ids[name] }).sort({ createdAt: -1 }).lean()).map((n) => n.title);
  const pushedTo = (name) => sent.filter((s) => s.endpoint.endsWith(`/${name}`)).map((s) => s.title);

  function tomorrow() {
    return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  }

  async function postDonation(foodName, extra = {}) {
    const res = await call('POST', '/donations', {
      as: 'donor',
      body: { foodName, totalQuantity: 10, unit: 'portions', weightKg: 5, pickupAddress: 'Somewhere', expiryDate: tomorrow(), location: DONOR_SPOT, ...extra },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body;
  }

  test('new food alerts receivers near it, not far away', async () => {
    await postDonation('Bread rolls');
    await waitFor(async () => (await titlesOf('receiver')).includes('New food: Bread rolls'), 'the near receiver');
    assert.ok(!(await titlesOf('farReceiver')).includes('New food: Bread rolls'));
    await waitFor(() => pushedTo('receiver').includes('New food: Bread rolls'), 'the push alert');
    assert.ok(!pushedTo('farReceiver').includes('New food: Bread rolls'));
  });

  test('a claim tells the donor, and free drivers near the donor', async () => {
    const donation = await postDonation('Rice packets');
    const res = await call('PUT', `/donations/${donation._id}/claim`, { as: 'receiver', body: { quantity: 4 } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    ids.ricePickup = res.body.pickupId;

    assert.ok((await titlesOf('donor')).includes('Near Kitchen claimed 4 portions of Rice packets'));
    await waitFor(async () => (await titlesOf('driver')).includes('New job near you: Rice packets'), 'the near driver');
    assert.ok(!(await titlesOf('farDriver')).includes('New job near you: Rice packets'), 'the far driver is left alone');
  });

  test('everyone on a delivery hears about each stage', async () => {
    const id = ids.ricePickup;
    const Pickup = require('../src/models/Pickup');
    const codes = await Pickup.findById(id).select('+pickupCode +dropoffCode').lean();
    let res = await call('POST', `/pickups/${id}/confirm`, { as: 'driver', body: NEAR_SPOT });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok((await titlesOf('receiver')).includes('Near Driver is collecting Rice packets'));
    assert.ok((await titlesOf('donor')).includes('Near Driver is coming for Rice packets'));

    res = await call('POST', `/pickups/${id}/collect`, { as: 'driver', body: { ...DONOR_SPOT, code: codes.pickupCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok((await titlesOf('receiver')).includes('Rice packets is on the way'));
    assert.ok((await titlesOf('donor')).includes('Rice packets was collected'));

    res = await call('POST', `/pickups/${id}/complete`, { as: 'driver', body: { ...NEAR_SPOT, code: codes.dropoffCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const delivered = await Notification.findOne({ userId: ids.receiver, title: 'Rice packets was delivered' }).lean();
    assert.match(delivered.link, /^\/receipt\/FL-/);
    assert.ok((await titlesOf('donor')).includes('Rice packets reached Near Kitchen'));
    assert.ok(!(await titlesOf('driver')).some((t) => /delivered|reached/.test(t)), 'the driver did it, so no alert');

    // The newest comes first, with the unread count
    res = await call('GET', '/notifications', { as: 'receiver' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.items[0].title, 'Rice packets was delivered');
    assert.equal(res.body.data.unread, res.body.data.items.length);
  });

  test('a withdrawn donation tells the receiver and the driver on it', async () => {
    const donation = await postDonation('Soup');
    let res = await call('PUT', `/donations/${donation._id}/claim`, { as: 'receiver', body: { quantity: 2 } });
    const pickupId = res.body.pickupId;
    res = await call('POST', `/pickups/${pickupId}/confirm`, { as: 'driver', body: NEAR_SPOT });
    assert.equal(res.status, 200, JSON.stringify(res.body));

    res = await call('POST', `/donations/${donation._id}/withdraw`, { as: 'donor' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok((await titlesOf('receiver')).includes('Corner Bakery withdrew Soup'));
    assert.ok((await titlesOf('driver')).includes('Job called off: Soup'));
  });

  test('read and dismiss affect only your own notifications', async () => {
    let res = await call('GET', '/notifications', { as: 'receiver' });
    const [first, second] = res.body.data.items;
    const before = res.body.data.unread;

    res = await call('POST', '/notifications/read', { as: 'donor', body: { ids: [first._id] } });
    assert.equal(res.status, 200);
    res = await call('GET', '/notifications?limit=0', { as: 'receiver' });
    assert.equal(res.body.data.unread, before, "another account can't mark yours read");
    assert.deepEqual(res.body.data.items, []);

    res = await call('POST', '/notifications/read', { as: 'receiver', body: { ids: [first._id] } });
    assert.equal(res.body.data.unread, before - 1);

    res = await call('POST', '/notifications/dismiss', { as: 'receiver', body: { ids: [second._id] } });
    assert.equal(res.body.data.unread, before - 2, 'dismissed counts as read');
    res = await call('GET', '/notifications', { as: 'receiver' });
    assert.ok(!res.body.data.items.some((n) => n._id === second._id), 'dismissed is hidden');

    res = await call('POST', '/notifications/read', { as: 'receiver', body: {} });
    assert.equal(res.body.data.unread, 0, 'no ids marks everything read');

    assert.equal((await call('POST', '/notifications/dismiss', { as: 'receiver', body: {} })).status, 400);
    assert.equal((await call('POST', '/notifications/read', { as: 'receiver', body: { ids: ['nope'] } })).status, 400);
    assert.equal((await call('GET', '/notifications')).status, 401);
  });

  test('muted kinds still show in the app but send no alert', async () => {
    let res = await call('PATCH', '/notifications/prefs', { as: 'receiver', body: { alerts: { food: false }, nearbyKm: 20 } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.alerts.food, false);
    assert.equal(res.body.data.alerts.deliveries, true);
    assert.equal(res.body.data.nearbyKm, 20);

    await postDonation('Muffins');
    await waitFor(async () => (await titlesOf('receiver')).includes('New food: Muffins'), 'the in-app notification');
    await new Promise((r) => setTimeout(r, 150));
    assert.ok(!pushedTo('receiver').includes('New food: Muffins'), 'no alert for a muted kind');

    assert.equal((await call('PATCH', '/notifications/prefs', { as: 'receiver', body: { alerts: { spam: true } } })).status, 400);
    assert.equal((await call('PATCH', '/notifications/prefs', { as: 'receiver', body: { nearbyKm: 500 } })).status, 400);
    res = await call('PATCH', '/notifications/prefs', { as: 'receiver', body: { alerts: { food: true }, nearbyKm: null } });
    assert.equal(res.body.data.alerts.food, true);
    assert.equal(res.body.data.nearbyKm, null, 'back to the usual distance');
  });

  test('devices that turned alerts off are forgotten; bad subscriptions are refused', async () => {
    const PushSubscription = require('../src/models/PushSubscription');
    let res = await call('POST', '/notifications/push-subscriptions', { as: 'donor', body: { subscription: { endpoint: 'http://insecure' } } });
    assert.equal(res.status, 400);

    failFor = new Map([['https://push.example.com/farReceiver', 410]]);
    await postDonation('Cakes', { location: FAR_SPOT });
    await waitFor(async () => !(await PushSubscription.exists({ endpoint: 'https://push.example.com/farReceiver' })), 'the gone subscription to be removed');
    failFor = new Map();

    res = await call('DELETE', '/notifications/push-subscriptions', { as: 'donor', body: { endpoint: 'https://push.example.com/donor' } });
    assert.equal(res.status, 200);
    assert.equal(await PushSubscription.exists({ endpoint: 'https://push.example.com/donor' }), null);
  });

  test('the push key is made once and kept in the database', async () => {
    const AppSetting = require('../src/models/AppSetting');
    const first = (await call('GET', '/notifications/push-key', { as: 'donor' })).body.data.publicKey;
    assert.ok(first.length > 40);
    push._resetKeys(); // as after a restart
    const again = (await call('GET', '/notifications/push-key', { as: 'driver' })).body.data.publicKey;
    assert.equal(again, first);
    assert.equal(await AppSetting.countDocuments({ key: 'vapid' }), 1);
  });

  test('a job with no driver as pickup closes is warned about once', async () => {
    const { sweep } = require('../src/services/notificationSweep.service');
    const soon = new Date(Date.now() + 40 * 60000).toISOString();
    const donation = await postDonation('Hoppers', { pickupUntil: soon });
    const res = await call('PUT', `/donations/${donation._id}/claim`, { as: 'receiver', body: { quantity: 1 } });
    assert.equal(res.status, 200, JSON.stringify(res.body));

    await sweep();
    await sweep();
    const warnings = await Notification.countDocuments({ title: 'No driver yet for Hoppers' });
    assert.equal(warnings, 2, 'one each for the receiver and the donor, not repeated');
  });

  test('approval and rejection reach the account owner', async () => {
    const User = require('../src/models/User');
    const pending = await User.create({ role: 'DRIVER', email: 'new@example.com', password: 'pass1234', driverName: 'New Driver', vehicleNumber: 'AB-3', contactNo: '0773', address: 'Depot', status: 'PENDING' });
    const res = await call('POST', `/admin/accounts/${pending._id}/approve`, { as: 'admin' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const note = await Notification.findOne({ userId: pending._id }).lean();
    assert.equal(note.title, 'Your account is approved');
    assert.equal(note.link, '/driver');
  });
});
