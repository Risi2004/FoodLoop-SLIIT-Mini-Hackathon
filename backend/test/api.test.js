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
});
