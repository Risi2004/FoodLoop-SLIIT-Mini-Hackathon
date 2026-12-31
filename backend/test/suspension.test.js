/**
 * What suspending an account closes, against a real local MongoDB. Runs only
 * when TEST_MONGODB_URI points at a local database, in its own database
 * (name + "_suspend").
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const baseUri = process.env.TEST_MONGODB_URI || '';
const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(baseUri);
const skip = !baseUri ? 'set TEST_MONGODB_URI to a local database to run' : !isLocal ? 'TEST_MONGODB_URI must be a local database' : false;
const uri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/$1_suspend$2');

const DONOR_SPOT = { lat: 6.9147, lng: 79.8778 };
const RECEIVER_SPOT = { lat: 6.9022, lng: 79.8607 };

test.describe('Suspension', { skip }, () => {
  let mongoose, server, base, Pickup, Donation, DonationClaim, Notification;
  const tokens = {};
  const ids = {};

  test.before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    process.env.RATE_LIMIT_DISABLED = 'true';
    process.env.PUSH_DISABLED = 'true';
    mongoose = require('mongoose');
    const User = require('../src/models/User');
    Pickup = require('../src/models/Pickup');
    Donation = require('../src/models/Donation');
    DonationClaim = require('../src/models/DonationClaim');
    Notification = require('../src/models/Notification');
    const app = require('../src/app');

    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase();
    const people = [
      ['donor', { role: 'DONOR', businessName: 'Corner Bakery', donorType: 'Bakery' }],
      ['receiver', { role: 'RECEIVER', receiverName: 'Lane Kitchen', receiverType: 'NGO' }],
      ['driver', { role: 'DRIVER', driverName: 'First Driver', vehicleType: 'car', vehicleNumber: 'AB-1' }],
      ['driver2', { role: 'DRIVER', driverName: 'Second Driver', vehicleType: 'car', vehicleNumber: 'AB-2' }],
      ['admin', { role: 'ADMIN' }],
    ];
    for (const [name, fields] of people) {
      const user = await User.create({ email: `${name}@example.com`, password: 'pass1234', contactNo: '0771', address: 'Somewhere', ...fields });
      ids[name] = user._id;
    }
    await new Promise((resolve) => { server = app.listen(0, resolve); });
    base = `http://127.0.0.1:${server.address().port}/api`;
    for (const [name] of people) {
      const res = await call('POST', '/auth/login', { body: { email: `${name}@example.com`, password: 'pass1234' } });
      assert.equal(res.status, 200, `${name} login`);
      tokens[name] = res.body.data.token;
    }
  });

  test.after(async () => {
    server?.close();
    await mongoose?.disconnect();
  });

  async function call(method, path, { body, as } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }

  const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  /** The donor posts food and the receiver claims some; returns the delivery. */
  async function claimed(foodName, quantity = 2) {
    let res = await call('POST', '/donations', {
      as: 'donor',
      body: { foodName, totalQuantity: 10, unit: 'portions', weightKg: 5, pickupAddress: 'Somewhere', expiryDate: tomorrow(), location: DONOR_SPOT },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    res = await call('PUT', `/donations/${res.body._id}/claim`, { as: 'receiver', body: { quantity } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    await Pickup.updateOne({ _id: res.body.pickupId }, { dropoffLocation: RECEIVER_SPOT, dropoffApproximate: false });
    return Pickup.findById(res.body.pickupId).select('+pickupCode +dropoffCode').lean();
  }

  async function accept(pickup, as) {
    const res = await call('POST', `/pickups/${pickup._id}/confirm`, { as, body: DONOR_SPOT });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }

  async function collect(pickup, as) {
    await accept(pickup, as);
    const res = await call('POST', `/pickups/${pickup._id}/collect`, { as, body: { ...DONOR_SPOT, code: pickup.pickupCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }

  async function deliver(pickup, as) {
    const res = await call('POST', `/pickups/${pickup._id}/complete`, { as, body: { ...RECEIVER_SPOT, code: pickup.dropoffCode } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }

  async function review(who, action, reason = 'Reported for not turning up') {
    const res = await call('POST', `/admin/accounts/${ids[who]}/${action}`, { as: 'admin', body: { reason } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body.data.cleanup;
  }

  const titlesOf = async (who) => (await Notification.find({ userId: ids[who] }).lean()).map((n) => n.title);

  test('a suspended driver’s accepted jobs go back to other drivers', async () => {
    const pickup = await claimed('Bread');
    await accept(pickup, 'driver');

    const cleanup = await review('driver', 'suspend');
    assert.deepEqual(cleanup, { releasedJobs: 1, stillOnTheWay: 0 });
    const after = await Pickup.findById(pickup._id).lean();
    assert.equal(after.status, 'available');
    assert.equal(after.driver, null);
    assert.equal((await DonationClaim.findById(pickup.claimId)).status, 'pending');
    assert.ok((await titlesOf('receiver')).includes('Bread needs a new driver'));

    assert.equal((await review('driver', 'reinstate')), null);
    await call('POST', `/pickups/${pickup._id}/confirm`, { as: 'driver2', body: DONOR_SPOT });
    await call('POST', `/pickups/${pickup._id}/release`, { as: 'driver2' });
  });

  test('a suspended receiver’s uncollected claims are cancelled and the food goes back', async () => {
    const waiting = await claimed('Rice', 4);
    const moving = await claimed('Curry', 3);
    await collect(moving, 'driver2');

    const cleanup = await review('receiver', 'suspend');
    assert.equal(cleanup.stillOnTheWay, 1, 'food already on the road keeps going');
    assert.ok(cleanup.cancelledClaims >= 1);

    assert.equal((await Pickup.findById(waiting._id)).status, 'cancelled');
    assert.equal((await DonationClaim.findById(waiting.claimId)).status, 'cancelled');
    assert.equal((await Donation.findById(waiting.donationId)).remainingQuantity, 10, 'back on the listing');
    assert.equal((await Pickup.findById(moving._id)).status, 'in_transit');
    assert.ok((await titlesOf('donor')).includes('Lane Kitchen cancelled their claim on Rice'));

    await review('receiver', 'reinstate');
    await deliver(moving, 'driver2');
  });

  test('a suspended donor’s listings come down; deliveries on the road still finish', async () => {
    const waiting = await claimed('Cake');
    const moving = await claimed('Buns');
    await collect(moving, 'driver');

    const cleanup = await review('donor', 'suspend');
    assert.ok(cleanup.withdrawnDonations >= 2);
    assert.ok(cleanup.cancelledDeliveries >= 1);
    assert.equal(cleanup.stillOnTheWay, 1);

    assert.equal((await Donation.findById(waiting.donationId)).status, 'withdrawn');
    assert.equal((await Pickup.findById(waiting._id)).status, 'cancelled');
    assert.equal((await Pickup.findById(moving._id)).status, 'in_transit');
    assert.ok((await titlesOf('receiver')).includes('Corner Bakery withdrew Cake'));

    // Receivers no longer see the listings
    const list = await call('GET', '/donations', { as: 'receiver' });
    assert.ok(!list.body.some((d) => String(d._id) === String(waiting.donationId)));

    await deliver(moving, 'driver');
    assert.equal((await Pickup.findById(moving._id)).status, 'completed');
  });

  test('approving or rejecting closes nothing', async () => {
    const User = require('../src/models/User');
    const pending = await User.create({ role: 'DRIVER', email: 'new@example.com', password: 'pass1234', driverName: 'New', vehicleNumber: 'AB-3', contactNo: '0773', address: 'Depot', status: 'PENDING' });
    const res = await call('POST', `/admin/accounts/${pending._id}/approve`, { as: 'admin' });
    assert.equal(res.body.data.cleanup, null);
  });
});
