/**
 * API tests against a real MongoDB. They run only when TEST_MONGODB_URI points
 * at a local database, because they wipe it first:
 *
 *   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/foodloop_test npm test
 *
 * Without it they are skipped, so `npm test` never touches a shared database.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const uri = process.env.TEST_MONGODB_URI || '';
const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(uri);
const skip = !uri ? 'set TEST_MONGODB_URI to a local database to run' : !isLocal ? 'TEST_MONGODB_URI must be a local database' : false;

test.describe('API', { skip }, () => {
  let mongoose, server, base;
  const tokens = {};

  test.before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    // Many logins from one address; the limits have their own test
    process.env.RATE_LIMIT_DISABLED = 'true';
    mongoose = require('mongoose');
    const User = require('../src/models/User');
    const app = require('../src/app');

    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase();
    await User.create([
      { role: 'DONOR', email: 'donor@example.com', password: 'pass1234', businessName: 'Old Bakery', donorType: 'Bakery', contactNo: '0771', address: 'Old road' },
      { role: 'RECEIVER', email: 'receiver@example.com', password: 'pass1234', receiverName: 'Old Kitchen', receiverType: 'NGO', contactNo: '0772', address: 'Old lane' },
      { role: 'DRIVER', email: 'driver@example.com', password: 'pass1234', driverName: 'Old Driver', vehicleType: 'car', vehicleNumber: 'AB-1', contactNo: '0773', address: 'Depot' },
    ]);

    await new Promise((resolve) => { server = app.listen(0, resolve); });
    base = `http://127.0.0.1:${server.address().port}/api`;

    for (const role of ['donor', 'receiver', 'driver']) {
      const res = await call('POST', '/auth/login', { body: { email: `${role}@example.com`, password: 'pass1234' } });
      assert.equal(res.status, 200, `${role} login`);
      tokens[role] = res.body.data.token;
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

  test('five wrong passwords pause sign-in for that account', async () => {
    const User = require('../src/models/User');
    await User.create({ role: 'DONOR', email: 'locked@example.com', password: 'pass1234', businessName: 'Lock Bakery', donorType: 'Bakery', contactNo: '0779', address: 'Lock road' });
    const login = (password) => call('POST', '/auth/login', { body: { email: 'locked@example.com', password } });

    for (let i = 1; i <= 4; i += 1) {
      assert.equal((await login('wrong-pass')).status, 401, `attempt ${i}`);
    }
    let res = await login('wrong-pass');
    assert.equal(res.status, 429, 'the fifth wrong password locks it');
    assert.match(res.body.message, /paused for 15 min/);
    res = await login('pass1234');
    assert.equal(res.status, 429, 'even the right password waits');

    // Once the pause is over the right password works, and the count starts again
    await User.updateOne({ email: 'locked@example.com' }, { lockUntil: new Date(Date.now() - 1000) });
    res = await login('pass1234');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.user.failedLogins, undefined, 'never sent to the browser');
    assert.equal(res.body.data.user.lockUntil, undefined);
    const stored = await User.findOne({ email: 'locked@example.com' }).select('+failedLogins +lockUntil').lean();
    assert.equal(stored.failedLogins, 0);
    assert.equal(stored.lockUntil, null);
  });

  test('login rejects a wrong password', async () => {
    const res = await call('POST', '/auth/login', { body: { email: 'donor@example.com', password: 'nope' } });
    assert.equal(res.status, 401);
  });

  test('a donor can update their profile, and the Donor record follows', async () => {
    const res = await call('PATCH', '/auth/me', {
      as: 'donor',
      body: { name: ' New Bakery ', contactNo: '+94 11 222 3333', address: '12 New Road', email: 'x@example.com', role: 'ADMIN' },
    });
    assert.equal(res.status, 200);
    const user = res.body.data.user;
    assert.equal(user.businessName, 'New Bakery');
    assert.equal(user.contactNo, '+94 11 222 3333');
    assert.equal(user.address, '12 New Road');
    assert.equal(user.email, 'donor@example.com', 'email is not changeable here');
    assert.equal(user.role, 'DONOR', 'role is not changeable here');

    const donor = await mongoose.connection.db.collection('donors').findOne({ userId: new mongoose.Types.ObjectId(user._id) });
    assert.equal(donor.businessName, 'New Bakery');
    assert.equal(donor.contactPhone, '+94 11 222 3333');
    assert.equal(donor.kitchenAddress, '12 New Road');

    const me = await call('GET', '/auth/me', { as: 'donor' });
    assert.equal(me.body.data.user.businessName, 'New Bakery');
  });

  test('a receiver changing address drops the old map point; keeping it does not', async () => {
    const receivers = mongoose.connection.db.collection('receivers');
    await receivers.updateOne({}, { $set: { location: { lat: 6.9, lng: 79.8 } } });

    await call('PATCH', '/auth/me', { as: 'receiver', body: { name: 'New Kitchen', address: 'Old lane' } });
    let receiver = await receivers.findOne({});
    assert.equal(receiver.orgName, 'New Kitchen');
    assert.deepEqual(receiver.location, { lat: 6.9, lng: 79.8 }, 'same address keeps the point');

    await call('PATCH', '/auth/me', { as: 'receiver', body: { address: '5 New Lane, Kandy' } });
    receiver = await receivers.findOne({});
    assert.equal(receiver.pickupAddress, '5 New Lane, Kandy');
    assert.equal(receiver.location, undefined, 'new address clears the point');
  });

  test('profile updates are refused for drivers, strangers and bad input', async () => {
    assert.equal((await call('PATCH', '/auth/me', { as: 'driver', body: { name: 'x' } })).status, 403);
    assert.equal((await call('PATCH', '/auth/me', { body: { name: 'x' } })).status, 401);
    assert.equal((await call('PATCH', '/auth/me', { as: 'donor', body: { name: '' } })).status, 400);
    assert.equal((await call('PATCH', '/auth/me', { as: 'donor', body: {} })).status, 400);
  });

  test('dismissed notifications are stored per account and hidden from the profile', async () => {
    const a = 'don-claim-aaaaaaaaaaaaaaaaaaaaaaaa';
    const b = 'don-exp-bbbbbbbbbbbbbbbbbbbbbbbb';

    let res = await call('GET', '/auth/me/dismissed-notifications', { as: 'donor' });
    assert.deepEqual(res.body.data.ids, []);

    res = await call('POST', '/auth/me/dismissed-notifications', { as: 'donor', body: { ids: [a, b] } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.ids, [a, b]);

    res = await call('GET', '/auth/me/dismissed-notifications', { as: 'donor' });
    assert.deepEqual(res.body.data.ids, [a, b]);

    res = await call('GET', '/auth/me/dismissed-notifications', { as: 'receiver' });
    assert.deepEqual(res.body.data.ids, [], 'another account sees its own list');

    const me = await call('GET', '/auth/me', { as: 'donor' });
    assert.equal(me.body.data.user.dismissedNotifications, undefined);

    res = await call('POST', '/auth/me/dismissed-notifications', { as: 'donor', body: { ids: ['nope'] } });
    assert.equal(res.status, 400);
    res = await call('GET', '/auth/me/dismissed-notifications');
    assert.equal(res.status, 401);
  });

  test('claim lists are limited to the right role', async () => {
    assert.equal((await call('GET', '/donations/claims/mine', { as: 'receiver' })).status, 200);
    assert.equal((await call('GET', '/donations/claims/mine', { as: 'donor' })).status, 403);
    assert.equal((await call('GET', '/donations/mine/claims', { as: 'donor' })).status, 200);
    assert.equal((await call('GET', '/donations/mine/claims', { as: 'receiver' })).status, 403);
  });

  // ---------- Delivery flow ----------

  const DONOR_SPOT = { lat: 6.9147, lng: 79.8778 };
  const RECEIVER_SPOT = { lat: 6.9022, lng: 79.8607 };
  const FAR_AWAY = { lat: 7.2906, lng: 80.6337 };

  function tomorrow() {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }

  /**
   * Post a donation, pin it, and have the receiver claim it. Returns the pickup.
   * Without `codes`, the handover codes are removed, as for pickups made before
   * codes existed, so the GPS arrival checks are what's tested.
   */
  async function claimedPickup(foodName, { codes = false } = {}) {
    const Donation = require('../src/models/Donation');
    const Pickup = require('../src/models/Pickup');
    let res = await call('POST', '/donations', {
      as: 'donor',
      body: { foodName, totalQuantity: 10, unit: 'portions', weightKg: 5, servings: 10, pickupAddress: 'Somewhere', expiryDate: tomorrow() },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    await Donation.updateOne({ _id: res.body._id }, { location: DONOR_SPOT });

    res = await call('PUT', `/donations/${res.body._id}/claim`, { as: 'receiver', body: { quantity: 4 } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    // Give the drop-off a real point too, as if the receiver's address was found
    await Pickup.updateOne(
      { _id: res.body.pickupId },
      { dropoffLocation: RECEIVER_SPOT, dropoffApproximate: false, ...(codes ? {} : { pickupCode: null, dropoffCode: null }) }
    );
    return Pickup.findById(res.body.pickupId).select('+pickupCode +dropoffCode').lean();
  }

  test('donations and claims refuse bad units, quantities and expired food', async () => {
    const Donation = require('../src/models/Donation');
    const base = { foodName: 'Rice', weightKg: 3, pickupAddress: 'Somewhere', expiryDate: tomorrow() };

    let res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 2.5, unit: 'boxes' } });
    assert.equal(res.status, 400);
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 9999999, unit: 'kg' } });
    assert.equal(res.status, 400);
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 3, unit: 'buckets' } });
    assert.equal(res.status, 400);

    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 5, unit: 'pieces' } });
    assert.equal(res.status, 201);
    const id = res.body._id;
    res = await call('PUT', `/donations/${id}/claim`, { as: 'receiver', body: { quantity: 1.5 } });
    assert.equal(res.status, 400, 'half a piece');

    // Expired while the receiver's page was still open
    await Donation.updateOne({ _id: id }, { expiryDate: new Date(Date.now() - 60000) });
    res = await call('PUT', `/donations/${id}/claim`, { as: 'receiver', body: { quantity: 1 } });
    assert.equal(res.status, 409);
    assert.match(res.body.error, /expired/i);
  });

  test("weights and meals come from the donor, split by each claim's share", async () => {
    const base = { foodName: 'Rice packets', pickupAddress: 'Somewhere', expiryDate: tomorrow(), location: DONOR_SPOT };
    let res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 10, unit: 'boxes' } });
    assert.equal(res.status, 400, 'a weight is needed');
    assert.match(res.body.error, /weight/);
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 10, unit: 'boxes', weightKg: -1 } });
    assert.equal(res.status, 400);
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 10, unit: 'boxes', weightKg: 3, servings: 2.5 } });
    assert.equal(res.status, 400, 'half a person');
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 4, unit: 'kg' } });
    assert.equal(res.status, 201, 'kg is its own weight');
    assert.equal(res.body.weightKg, 4);

    // 10 rice packets, 3 kg, feeding 10: a claim of 4 is 1.2 kg and 4 meals
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, totalQuantity: 10, unit: 'boxes', weightKg: 3, servings: 10 } });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    res = await call('PUT', `/donations/${res.body._id}/claim`, { as: 'receiver', body: { quantity: 4 } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const Pickup = require('../src/models/Pickup');
    const pickup = await Pickup.findById(res.body.pickupId).lean();
    assert.equal(pickup.weightKg, 1.2);
    assert.equal(pickup.servings, 4);
    assert.equal(pickup.weightEstimated, false);
    assert.equal(pickup.itemQuantity, 4);
    assert.equal(pickup.itemUnit, 'boxes');
  });

  test('a delivery goes driver -> donor -> receiver, with arrival checks', async () => {
    const DonationClaim = require('../src/models/DonationClaim');
    const pickup = await claimedPickup('Curry');
    assert.equal(pickup.status, 'available');
    assert.equal(pickup.driverLocation, null, 'no driver position before a driver accepts');

    // The board sorts by distance from the driver
    let res = await call('GET', `/pickups/available?lat=${FAR_AWAY.lat}&lng=${FAR_AWAY.lng}`, { as: 'driver' });
    assert.equal(res.status, 200);
    const listed = res.body.pickups.find((p) => p._id === String(pickup._id));
    assert.ok(listed.distanceFromYouKm > 50, 'distance from the driver, not the trip length');

    res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver', body: FAR_AWAY });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.status, 'assigned');
    assert.equal((await DonationClaim.findById(pickup.claimId)).status, 'approved');

    // Strangers see the delivery but not where the driver is
    res = await call('GET', `/pickups/tracking/${pickup.trackingId}`);
    assert.equal(res.body.driverLocation, undefined);
    res = await call('GET', `/pickups/tracking/${pickup.trackingId}`, { as: 'driver' });
    assert.deepEqual(res.body.driverLocation, FAR_AWAY);

    // Too far from the donor: asked to confirm, then allowed
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: FAR_AWAY });
    assert.equal(res.status, 409);
    assert.equal(res.body.details.code, 'TOO_FAR');
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: DONOR_SPOT });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.status, 'in_transit');
    assert.equal((await DonationClaim.findById(pickup.claimId)).status, 'picked_up');

    // A rough wi-fi fix is ignored
    res = await call('PATCH', `/pickups/${pickup._id}/location`, { as: 'driver', body: { ...FAR_AWAY, accuracy: 900 } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.driverLocation, DONOR_SPOT);

    res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver', body: FAR_AWAY });
    assert.equal(res.body.details?.code, 'TOO_FAR');
    res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver', body: { ...FAR_AWAY, force: true } });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'completed');
    assert.deepEqual(res.body.driverLocation, FAR_AWAY, 'the real last position is kept');
    assert.equal((await DonationClaim.findById(pickup.claimId)).status, 'delivered');
  });

  test('handover codes prove collection and delivery, and only the right people see them', async () => {
    const pickup = await claimedPickup('Kottu', { codes: true });
    assert.match(pickup.pickupCode, /^\d{4}$/);
    assert.notEqual(pickup.pickupCode, pickup.dropoffCode);

    // The donor sees the pickup code, the receiver the drop-off code, the driver neither
    let res = await call('GET', '/donations/mine/claims', { as: 'donor' });
    const donorView = res.body.find((c) => c._id === String(pickup.claimId));
    assert.equal(donorView.handoverCode, pickup.pickupCode);
    res = await call('GET', '/donations/claims/mine', { as: 'receiver' });
    const receiverView = res.body.find((c) => c._id === String(pickup.claimId));
    assert.equal(receiverView.handoverCode, pickup.dropoffCode);
    res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver', body: DONOR_SPOT });
    assert.equal(res.status, 200);
    assert.equal(res.body.pickupCode, undefined);
    assert.equal(res.body.dropoffCode, undefined);
    res = await call('GET', `/pickups/tracking/${pickup.trackingId}`, { as: 'driver' });
    assert.equal(res.body.pickupCode, undefined);
    assert.ok(!JSON.stringify(res.body).includes(`"${pickup.dropoffCode}"`));

    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: DONOR_SPOT });
    assert.equal(res.status, 400);
    assert.equal(res.body.details.code, 'CODE_REQUIRED');
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: { code: 'abcd' } });
    assert.equal(res.status, 400, 'not 4 digits');
    const wrong = pickup.pickupCode === '0000' ? '1111' : '0000';
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: { code: wrong } });
    assert.equal(res.status, 409);
    assert.equal(res.body.details.code, 'WRONG_CODE');
    assert.match(res.body.message, /4 tries left/);

    // The right code works even with GPS far away: the code is the proof
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: { ...FAR_AWAY, code: pickup.pickupCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.status, 'in_transit');

    res = await call('GET', '/donations/mine/claims', { as: 'donor' });
    assert.equal(res.body.find((c) => c._id === String(pickup.claimId)).handoverCode, null, 'hidden once collected');

    // Five wrong drop-off codes lock it for a while, even if the sixth is right
    for (let i = 0; i < 5; i += 1) {
      res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver', body: { code: wrong === pickup.dropoffCode ? '2222' : wrong } });
      assert.equal(res.status, 409);
    }
    res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver', body: { code: pickup.dropoffCode } });
    assert.equal(res.status, 429);
    assert.equal(res.body.details.code, 'CODE_LOCKED');

    const Pickup = require('../src/models/Pickup');
    await Pickup.updateOne({ _id: pickup._id }, { codeLockedUntil: new Date(Date.now() - 1000) });
    res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver', body: { ...RECEIVER_SPOT, code: pickup.dropoffCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.status, 'completed');
  });

  test('expired food cannot be collected or handed over', async () => {
    const Pickup = require('../src/models/Pickup');
    const DonationClaim = require('../src/models/DonationClaim');
    const pickup = await claimedPickup('Bread');

    let res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver', body: DONOR_SPOT });
    assert.equal(res.status, 200);
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver', body: DONOR_SPOT });
    assert.equal(res.status, 200);

    // Midnight passes on the way
    await Pickup.updateOne({ _id: pickup._id }, { expiresAt: new Date(Date.now() - 60000) });
    res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver', body: RECEIVER_SPOT });
    assert.equal(res.status, 409);
    assert.equal(res.body.details.code, 'EXPIRED');
    assert.equal((await Pickup.findById(pickup._id)).status, 'expired');
    assert.equal((await DonationClaim.findById(pickup.claimId)).status, 'expired');
  });

  // ---------- Time windows ----------

  const inMinutes = (m) => new Date(Date.now() + m * 60000).toISOString();

  async function postDonation(body) {
    return call('POST', '/donations', {
      as: 'donor',
      body: { foodName: 'Rice', totalQuantity: 5, unit: 'portions', weightKg: 2, pickupAddress: 'Somewhere', location: DONOR_SPOT, ...body },
    });
  }

  test('posting checks the expiry time and the pickup window', async () => {
    assert.equal((await postDonation({ expiryDate: inMinutes(20) })).status, 400, 'too close to expiry');
    assert.equal(
      (await postDonation({ expiryDate: inMinutes(120), pickupUntil: inMinutes(180) })).status,
      400,
      'pickup after expiry'
    );
    assert.equal(
      (await postDonation({ expiryDate: inMinutes(120), pickupFrom: inMinutes(90), pickupUntil: inMinutes(60) })).status,
      400,
      'pickup ends before it starts'
    );
    const res = await postDonation({ expiryDate: inMinutes(180), pickupUntil: inMinutes(120) });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.location, DONOR_SPOT, 'the pin the donor placed is kept');
  });

  test('claims that cannot be delivered in time are refused', async () => {
    // Expires in 50 minutes: no time to find a driver and drive 95 km
    let res = await postDonation({ expiryDate: inMinutes(50) });
    assert.equal(res.status, 201);
    res = await call('PUT', `/donations/${res.body._id}/claim`, {
      as: 'receiver',
      body: { quantity: 1, dropoff: { ...FAR_AWAY, address: 'Kandy' } },
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.details.code, 'TOO_LATE');

    // Plenty of shelf life, but the receiver stops receiving in 20 minutes
    res = await postDonation({ expiryDate: inMinutes(300) });
    const id = res.body._id;
    res = await call('PUT', `/donations/${id}/claim`, {
      as: 'receiver',
      body: { quantity: 1, dropoff: RECEIVER_SPOT, receiveUntil: inMinutes(20) },
    });
    assert.equal(res.status, 409);

    // Same food, nearby, no deadline: fine, and the chosen drop-off is used
    res = await call('PUT', `/donations/${id}/claim`, {
      as: 'receiver',
      body: { quantity: 1, dropoff: { ...RECEIVER_SPOT, address: 'Kitchen, Wellawatte' } },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const Pickup = require('../src/models/Pickup');
    const pickup = await Pickup.findById(res.body.pickupId).lean();
    assert.deepEqual(pickup.dropoffLocation, RECEIVER_SPOT);
    assert.equal(pickup.dropoffAddress, 'Kitchen, Wellawatte');
    assert.equal(pickup.dropoffApproximate, false);
  });

  test('drivers are told when they cannot make a job in time, and missed pickups close', async () => {
    const Pickup = require('../src/models/Pickup');
    let res = await postDonation({ expiryDate: inMinutes(100) });
    res = await call('PUT', `/donations/${res.body._id}/claim`, { as: 'receiver', body: { quantity: 1, dropoff: RECEIVER_SPOT } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const pickupId = res.body.pickupId;

    // From Kandy, 95 km away, the food would expire on the way
    res = await call('GET', `/pickups/available?lat=${FAR_AWAY.lat}&lng=${FAR_AWAY.lng}`, { as: 'driver' });
    const far = res.body.pickups.find((p) => p._id === String(pickupId));
    assert.equal(far.reachable, false);
    res = await call('POST', `/pickups/${pickupId}/confirm`, { as: 'driver', body: FAR_AWAY });
    assert.equal(res.status, 409);

    // Nearby it's fine
    res = await call('GET', `/pickups/available?lat=${DONOR_SPOT.lat}&lng=${DONOR_SPOT.lng}`, { as: 'driver' });
    assert.equal(res.body.pickups.find((p) => p._id === String(pickupId)).reachable, true);

    // The donor's pickup window closes before anyone collects it
    await Pickup.updateOne({ _id: pickupId }, { pickupUntil: new Date(Date.now() - 60000) });
    await call('GET', '/pickups/available', { as: 'driver' });
    const closed = await Pickup.findById(pickupId).lean();
    assert.equal(closed.status, 'expired');
    assert.match(closed.closedReason, /pickup closed/);
  });

  test('receivers see the nearest food first and can save their drop-off', async () => {
    let res = await postDonation({ expiryDate: inMinutes(400), foodName: 'Near food' });
    assert.equal(res.status, 201);
    const nearId = res.body._id;
    res = await postDonation({ expiryDate: inMinutes(400), foodName: 'Far food', location: FAR_AWAY });
    const farId = res.body._id;

    res = await call('GET', `/donations?lat=${RECEIVER_SPOT.lat}&lng=${RECEIVER_SPOT.lng}`, { as: 'receiver' });
    assert.equal(res.status, 200);
    const order = res.body.map((d) => d._id);
    assert.ok(order.indexOf(nearId) < order.indexOf(farId), 'nearer food first');
    assert.ok(res.body.find((d) => d._id === nearId).distanceKm < 5);

    res = await call('PUT', `/donations/${nearId}/claim`, {
      as: 'receiver',
      body: { quantity: 1, dropoff: { ...RECEIVER_SPOT, address: 'New kitchen' }, saveDropoff: true },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    res = await call('GET', '/donations/receiver/dropoff', { as: 'receiver' });
    assert.deepEqual(res.body, { address: 'New kitchen', location: RECEIVER_SPOT });
  });

  test('a driver can hand a job back before collecting it', async () => {
    const pickup = await claimedPickup('Soup');
    let res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('POST', `/pickups/${pickup._id}/release`, { as: 'driver' });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'available');
    assert.equal(res.body.driver, null);

    res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200, 'it can be taken again');
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('POST', `/pickups/${pickup._id}/release`, { as: 'driver' });
    assert.equal(res.status, 404, 'not once the food is collected');
  });
  // ---------- Calling things off ----------

  /** Finish whatever earlier tests left the driver holding, since drivers get one job at a time. */
  async function freeDriver() {
    const Pickup = require('../src/models/Pickup');
    await Pickup.updateMany({ status: { $in: ['assigned', 'in_transit'] } }, { status: 'completed' });
  }

  test('a driver takes one job at a time, and a quiet driver loses the job', async () => {
    await freeDriver();
    const Pickup = require('../src/models/Pickup');
    const DonationClaim = require('../src/models/DonationClaim');
    const first = await claimedPickup('Hoppers');
    const second = await claimedPickup('Lamprais');

    let res = await call('POST', `/pickups/${first._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('POST', `/pickups/${second._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 409);
    assert.equal(res.body.details.code, 'BUSY');

    // Accepted an hour ago, no position for 20 minutes: back on the board
    await Pickup.updateOne(
      { _id: first._id },
      { assignedAt: new Date(Date.now() - 60 * 60000), driverLocationAt: new Date(Date.now() - 20 * 60000) }
    );
    res = await call('GET', '/pickups/available', { as: 'driver' });
    assert.ok(res.body.pickups.some((p) => p._id === String(first._id)), 'released');
    assert.equal((await DonationClaim.findById(first.claimId)).status, 'pending');

    // A driver still sending positions keeps the job, however long it takes
    res = await call('POST', `/pickups/${second._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200, 'free again');
    await Pickup.updateOne(
      { _id: second._id },
      { assignedAt: new Date(Date.now() - 60 * 60000), driverLocationAt: new Date(Date.now() - 2 * 60000) }
    );
    res = await call('GET', '/pickups/available', { as: 'driver' });
    assert.ok(!res.body.pickups.some((p) => p._id === String(second._id)), 'kept');
    res = await call('POST', `/pickups/${second._id}/release`, { as: 'driver' });
    assert.equal(res.status, 200);
  });

  test('a receiver can cancel before collection and the food goes back on the listing', async () => {
    await freeDriver();
    const Donation = require('../src/models/Donation');
    const Pickup = require('../src/models/Pickup');
    const pickup = await claimedPickup('Pittu');
    assert.equal((await Donation.findById(pickup.donationId)).remainingQuantity, 6);

    let res = await call('POST', `/donations/claims/${pickup.claimId}/cancel`, { as: 'donor' });
    assert.equal(res.status, 403, 'only receivers');
    res = await call('POST', `/donations/claims/${pickup.claimId}/cancel`, { as: 'receiver' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.returnedToListing, true);
    assert.equal((await Donation.findById(pickup.donationId)).remainingQuantity, 10);
    const closed = await Pickup.findById(pickup._id);
    assert.equal(closed.status, 'cancelled');
    assert.match(closed.closedReason, /receiver cancelled/);
    res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 409, 'no longer on the board');

    // Once the driver has the food, it can't be cancelled
    const moving = await claimedPickup('Kiribath');
    await call('POST', `/pickups/${moving._id}/confirm`, { as: 'driver' });
    res = await call('POST', `/pickups/${moving._id}/collect`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('POST', `/donations/claims/${moving.claimId}/cancel`, { as: 'receiver' });
    assert.equal(res.status, 409);
    res = await call('POST', `/pickups/${moving._id}/complete`, { as: 'driver' });
    assert.equal(res.status, 200);
  });

  test('food that was already collected can no longer be withdrawn', async () => {
    await freeDriver();
    const Donation = require('../src/models/Donation');
    const pickup = await claimedPickup('Collected loaves');
    const canWithdraw = async () => {
      const { body } = await call('GET', '/donations/mine', { as: 'donor' });
      return body.find((d) => d._id === String(pickup.donationId)).canWithdraw;
    };
    await Donation.updateOne({ _id: pickup.donationId }, { status: 'fulfilled', remainingQuantity: 0 });
    assert.equal(await canWithdraw(), true, 'claimed, but still at the donor');

    await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver' });
    await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver' });
    assert.equal(await canWithdraw(), false);
    const res = await call('POST', `/donations/${pickup.donationId}/withdraw`, { as: 'donor' });
    assert.equal(res.status, 409);
    assert.equal((await Donation.findById(pickup.donationId)).status, 'fulfilled');
    await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver' });
  });

  test('a donor can withdraw a donation; uncollected deliveries are called off', async () => {
    await freeDriver();
    const Donation = require('../src/models/Donation');
    const Pickup = require('../src/models/Pickup');
    const DonationClaim = require('../src/models/DonationClaim');
    const pickup = await claimedPickup('Wade');
    let res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200);

    res = await call('POST', `/donations/${pickup.donationId}/withdraw`, { as: 'receiver' });
    assert.equal(res.status, 403);
    res = await call('POST', `/donations/${pickup.donationId}/withdraw`, { as: 'donor' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.cancelledDeliveries, 1);
    assert.equal((await Donation.findById(pickup.donationId)).status, 'withdrawn');
    assert.equal((await Pickup.findById(pickup._id)).status, 'cancelled');
    assert.equal((await DonationClaim.findById(pickup.claimId)).status, 'cancelled');

    // Gone from Find food, can't be claimed, can't be withdrawn twice
    res = await call('GET', '/donations', { as: 'receiver' });
    assert.ok(!res.body.some((d) => d._id === String(pickup.donationId)));
    res = await call('PUT', `/donations/${pickup.donationId}/claim`, { as: 'receiver', body: { quantity: 1 } });
    assert.equal(res.status, 409);
    res = await call('POST', `/donations/${pickup.donationId}/withdraw`, { as: 'donor' });
    assert.equal(res.status, 409);

    // The driver is free for another job
    const next = await claimedPickup('Roti');
    res = await call('POST', `/pickups/${next._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('POST', `/pickups/${next._id}/release`, { as: 'driver' });
    assert.equal(res.status, 200);
  });
  test('the receiver and donor can follow the driver, and phone numbers go only to the people on the job', async () => {
    await freeDriver();
    const pickup = await claimedPickup('String hoppers');

    let res = await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver', body: FAR_AWAY });
    assert.equal(res.status, 200);
    const track = `/pickups/tracking/${pickup.trackingId}`;

    res = await call('GET', track, { as: 'receiver' });
    assert.equal(res.body.viewerRole, 'receiver');
    assert.deepEqual(res.body.driverLocation, FAR_AWAY, 'the receiver sees the driver coming');
    assert.equal(res.body.contacts.driver, '0773');
    assert.equal(res.body.contacts.donor, undefined);

    res = await call('GET', track, { as: 'donor' });
    assert.equal(res.body.viewerRole, 'donor');
    assert.deepEqual(res.body.driverLocation, FAR_AWAY, 'the donor sees the driver on the way to them');
    assert.equal(res.body.contacts.driver, '0773');

    res = await call('GET', track, { as: 'driver' });
    assert.equal(res.body.viewerRole, 'driver');
    assert.ok(res.body.contacts.donor, 'the driver can call the donor');
    assert.ok(res.body.contacts.receiver, 'and the receiver');

    res = await call('GET', track);
    assert.equal(res.body.viewerRole, null);
    assert.equal(res.body.contacts, null);
    assert.equal(res.body.driverLocation, undefined);

    // Once collected the donor is done; once delivered nobody gets numbers
    res = await call('POST', `/pickups/${pickup._id}/collect`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('GET', track, { as: 'donor' });
    assert.equal(res.body.driverLocation, undefined);
    res = await call('POST', `/pickups/${pickup._id}/complete`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('GET', track, { as: 'receiver' });
    assert.equal(res.body.contacts, null);
  });
  // ---------- No driver: the receiver collects it ----------

  test('a receiver can collect it themselves, and the donor confirms with their code', async () => {
    await freeDriver();
    const Donation = require('../src/models/Donation');
    const Pickup = require('../src/models/Pickup');
    const DonationClaim = require('../src/models/DonationClaim');
    let res = await call('POST', '/donations', {
      as: 'donor',
      body: { foodName: 'Dhal', totalQuantity: 6, unit: 'portions', weightKg: 3, pickupAddress: 'Somewhere', expiryDate: tomorrow(), location: DONOR_SPOT },
    });
    assert.equal(res.status, 201);
    const donationId = res.body._id;

    res = await call('PUT', `/donations/${donationId}/claim`, { as: 'receiver', body: { quantity: 2, collection: 'taxi' } });
    assert.equal(res.status, 400, 'only driver or self');
    res = await call('PUT', `/donations/${donationId}/claim`, { as: 'receiver', body: { quantity: 2, collection: 'self' } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const pickupId = res.body.pickupId;
    const claimId = res.body.claim._id;
    assert.equal((await Pickup.findById(pickupId)).mode, 'self');

    // Not a job for drivers
    res = await call('GET', '/pickups/available', { as: 'driver' });
    assert.ok(!res.body.pickups.some((p) => p._id === pickupId));
    res = await call('POST', `/pickups/${pickupId}/confirm`, { as: 'driver' });
    assert.equal(res.status, 409);

    // The receiver has a code to show; the donor has none to read out
    res = await call('GET', '/donations/claims/mine', { as: 'receiver' });
    const mine = res.body.find((c) => c._id === claimId);
    assert.equal(mine.collection, 'self');
    assert.match(mine.handoverCode, /^\d{4}$/);
    res = await call('GET', '/donations/mine/claims', { as: 'donor' });
    const theirs = res.body.find((c) => c._id === claimId);
    assert.equal(theirs.collection, 'self');
    assert.equal(theirs.handoverCode, null);

    res = await call('POST', `/donations/claims/${claimId}/collected`, { as: 'receiver', body: { code: mine.handoverCode } });
    assert.equal(res.status, 403, 'the donor confirms, not the receiver');
    res = await call('POST', `/donations/claims/${claimId}/collected`, { as: 'donor', body: {} });
    assert.equal(res.status, 400);
    assert.equal(res.body.details.code, 'CODE_REQUIRED');
    res = await call('POST', `/donations/claims/${claimId}/collected`, { as: 'donor', body: { code: mine.handoverCode === '0000' ? '1111' : '0000' } });
    assert.equal(res.status, 409);
    assert.equal(res.body.details.code, 'WRONG_CODE');
    res = await call('POST', `/donations/claims/${claimId}/collected`, { as: 'donor', body: { code: mine.handoverCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal((await Pickup.findById(pickupId)).status, 'completed');
    assert.equal((await DonationClaim.findById(claimId)).status, 'delivered');
    res = await call('POST', `/donations/claims/${claimId}/collected`, { as: 'donor', body: { code: mine.handoverCode } });
    assert.equal(res.status, 409, 'only once');
    assert.ok(await Donation.exists({ _id: donationId }));
  });

  test('a receiver can switch to collecting it only while no driver has it', async () => {
    await freeDriver();
    const Pickup = require('../src/models/Pickup');
    const waiting = await claimedPickup('Pol roti');
    let res = await call('POST', `/donations/claims/${waiting.claimId}/self-collect`, { as: 'donor' });
    assert.equal(res.status, 403);
    res = await call('POST', `/donations/claims/${waiting.claimId}/self-collect`, { as: 'receiver' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal((await Pickup.findById(waiting._id)).mode, 'self');
    res = await call('GET', '/pickups/available', { as: 'driver' });
    assert.ok(!res.body.pickups.some((p) => p._id === String(waiting._id)), 'off the board');

    const taken = await claimedPickup('Milk rice');
    res = await call('POST', `/pickups/${taken._id}/confirm`, { as: 'driver' });
    assert.equal(res.status, 200);
    res = await call('POST', `/donations/claims/${taken.claimId}/self-collect`, { as: 'receiver' });
    assert.equal(res.status, 409, 'a driver is already on the way');
    res = await call('POST', `/pickups/${taken._id}/release`, { as: 'driver' });
    assert.equal(res.status, 200);
  });
  test('allergens and keep-cold travel from the listing to the delivery', async () => {
    const Pickup = require('../src/models/Pickup');
    await freeDriver();
    const base = { foodName: 'Milk rice', totalQuantity: 6, unit: 'portions', weightKg: 3, pickupAddress: 'Somewhere', expiryDate: tomorrow(), location: DONOR_SPOT };

    let res = await call('POST', '/donations', { as: 'donor', body: { ...base, allergens: ['peanut butter'] } });
    assert.equal(res.status, 400, 'only the listed allergens');
    res = await call('POST', '/donations', { as: 'donor', body: { ...base, allergens: 'nuts' } });
    assert.equal(res.status, 400, 'a list, not a word');

    res = await call('POST', '/donations', { as: 'donor', body: { ...base, allergens: ['dairy', 'nuts', 'dairy'], keepCold: true } });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.deepEqual(res.body.allergens, ['dairy', 'nuts']);
    assert.equal(res.body.allergensDeclared, true);
    assert.equal(res.body.keepCold, true);

    res = await call('PUT', `/donations/${res.body._id}/claim`, { as: 'receiver', body: { quantity: 2 } });
    const pickup = await Pickup.findById(res.body.pickupId).lean();
    assert.deepEqual(pickup.allergens, ['dairy', 'nuts']);
    assert.equal(pickup.keepCold, true);
    const board = await call('GET', '/pickups/available', { as: 'driver' });
    assert.equal(board.body.pickups.find((p) => p._id === String(pickup._id)).keepCold, true, 'drivers see it');

    res = await call('POST', '/donations', { as: 'donor', body: { ...base, allergens: [] } });
    assert.equal(res.body.allergensDeclared, true, 'an empty list is "none of these"');
    res = await call('POST', '/donations', { as: 'donor', body: base });
    assert.equal(res.body.allergensDeclared, false, 'left out, it is "not stated"');
    assert.equal(res.body.keepCold, false);
  });
});
