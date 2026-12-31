/**
 * Account approval and the admin endpoints, against a real local MongoDB.
 * Runs only when TEST_MONGODB_URI points at a local database, like api.test.js,
 * but uses its own database (name + "_admin") so the two can run side by side.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const baseUri = process.env.TEST_MONGODB_URI || '';
const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(baseUri);
const skip = !baseUri ? 'set TEST_MONGODB_URI to a local database to run' : !isLocal ? 'TEST_MONGODB_URI must be a local database' : false;
const uri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/$1_admin$2');

test.describe('Account approval', { skip }, () => {
  let mongoose, server, base, User, Donor;
  const tokens = {};

  test.before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    process.env.RATE_LIMIT_DISABLED = 'true';
    process.env.PUSH_DISABLED = 'true';
    mongoose = require('mongoose');
    User = require('../src/models/User');
    Donor = require('../src/models/Donor');
    const app = require('../src/app');

    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase();
    await User.create([
      { role: 'ADMIN', email: 'admin@example.com', password: 'pass1234' },
      // Made before approval existed: no status stored, so it counts as approved
      { role: 'RECEIVER', email: 'old@example.com', password: 'pass1234', receiverName: 'Old Kitchen', receiverType: 'NGO', contactNo: '0772', address: 'Old lane' },
    ]);
    await User.collection.updateOne({ email: 'old@example.com' }, { $unset: { status: '' } });

    await new Promise((resolve) => { server = app.listen(0, resolve); });
    base = `http://127.0.0.1:${server.address().port}/api`;
    tokens.admin = await login('admin@example.com');
    tokens.old = await login('old@example.com');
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

  async function login(email) {
    const res = await call('POST', '/auth/login', { body: { email, password: 'pass1234' } });
    assert.equal(res.status, 200, `${email} login: ${JSON.stringify(res.body)}`);
    return res.body.data.token;
  }

  test('a new sign-up waits for approval but can still sign in and look', async () => {
    const res = await call('POST', '/auth/register', {
      body: { role: 'DONOR', email: 'new@example.com', password: 'pass1234', contactNo: '07712345', address: '1 New Road', businessName: 'New Bakery', donorType: 'Bakery' },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.user.status, 'PENDING');

    // The admin hears about it; the person who signed up doesn't
    const inbox = (await call('GET', '/notifications', { as: 'admin' })).body.data;
    assert.equal(inbox.unread, 1);
    assert.equal(inbox.items[0].title, 'New Bakery is waiting for approval');
    assert.equal(inbox.items[0].link, '/admin/users');

    tokens.new = await login('new@example.com');
    assert.equal((await call('GET', '/donations/mine', { as: 'new' })).status, 200, 'can look');
    assert.equal((await call('GET', '/notifications', { as: 'new' })).body.data.items.length, 0);

    const post = await call('POST', '/donations', { as: 'new', body: {} });
    assert.equal(post.status, 403);
    assert.match(post.body.message, /waiting for approval/);
    assert.equal(post.body.error, post.body.message, 'donation screens read `error`');
  });

  test('accounts from before approval keep working', async () => {
    assert.notEqual((await call('PUT', '/donations/000000000000000000000000/claim', { as: 'old', body: { quantity: 1 } })).status, 403);
  });

  test('only admins can use the admin endpoints', async () => {
    assert.equal((await call('GET', '/admin/overview')).status, 401);
    assert.equal((await call('GET', '/admin/overview', { as: 'new' })).status, 403);
    assert.equal((await call('GET', '/admin/accounts', { as: 'old' })).status, 403);
  });

  test('the review list filters by status and role and never lists admins', async () => {
    let res = await call('GET', '/admin/accounts?status=pending', { as: 'admin' });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.accounts.map((a) => a.email), ['new@example.com']);
    assert.equal(res.body.data.accounts[0].displayName, 'New Bakery');
    assert.equal(res.body.data.accounts[0].password, undefined);

    res = await call('GET', '/admin/accounts?status=VERIFIED', { as: 'admin' });
    assert.deepEqual(res.body.data.accounts.map((a) => a.email), ['old@example.com'], 'no stored status counts as approved');

    res = await call('GET', '/admin/accounts', { as: 'admin' });
    assert.ok(!res.body.data.accounts.some((a) => a.role === 'ADMIN'));

    assert.equal((await call('GET', '/admin/accounts?status=nope', { as: 'admin' })).status, 400);
    assert.equal((await call('GET', '/admin/accounts?role=ADMIN', { as: 'admin' })).status, 400);
  });

  test('reject needs a reason, and the owner sees it', async () => {
    const id = (await User.findOne({ email: 'new@example.com' }))._id;
    let res = await call('POST', `/admin/accounts/${id}/reject`, { as: 'admin', body: { reason: '  ' } });
    assert.equal(res.status, 400);

    res = await call('POST', `/admin/accounts/${id}/reject`, { as: 'admin', body: { reason: 'Registration document is unreadable' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.status, 'REJECTED');

    const me = await call('GET', '/auth/me', { as: 'new' });
    assert.equal(me.body.data.user.reviewNote, 'Registration document is unreadable');
    const post = await call('POST', '/donations', { as: 'new', body: {} });
    assert.equal(post.status, 403);
    assert.match(post.body.message, /not approved/);
  });

  test('approve lets the account act and marks its donor profile verified', async () => {
    const id = (await User.findOne({ email: 'new@example.com' }))._id;
    const res = await call('POST', `/admin/accounts/${id}/approve`, { as: 'admin' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.status, 'VERIFIED');
    assert.equal(res.body.data.user.reviewNote, '', 'old reason is cleared');

    const donor = await Donor.findOne({ userId: id }).lean();
    assert.equal(donor.isVerifiedByAdmin, true);
    assert.notEqual((await call('POST', '/donations', { as: 'new', body: {} })).status, 403);

    const again = await call('POST', `/admin/accounts/${id}/approve`, { as: 'admin' });
    assert.equal(again.status, 409, 'already approved');
  });

  test('suspend locks the account out, even with a token it already has', async () => {
    const id = (await User.findOne({ email: 'new@example.com' }))._id;
    let res = await call('POST', `/admin/accounts/${id}/suspend`, { as: 'admin', body: { reason: 'Food was not handed over' } });
    assert.equal(res.status, 200);

    res = await call('POST', '/auth/login', { body: { email: 'new@example.com', password: 'pass1234' } });
    assert.equal(res.status, 403);
    assert.match(res.body.message, /suspended\. Reason: Food was not handed over/);

    assert.equal((await call('GET', '/donations/mine', { as: 'new' })).status, 403, 'old token, read');
    assert.equal((await call('POST', '/donations', { as: 'new', body: {} })).status, 403, 'old token, write');
    assert.equal((await Donor.findOne({ userId: id }).lean()).isVerifiedByAdmin, false);

    res = await call('POST', `/admin/accounts/${id}/reinstate`, { as: 'admin' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.status, 'VERIFIED');
    await login('new@example.com');
  });

  test('bad actions and unknown accounts are refused', async () => {
    const id = (await User.findOne({ email: 'new@example.com' }))._id;
    const adminId = (await User.findOne({ email: 'admin@example.com' }))._id;
    assert.equal((await call('POST', `/admin/accounts/${id}/delete`, { as: 'admin' })).status, 400);
    assert.equal((await call('POST', `/admin/accounts/${adminId}/suspend`, { as: 'admin', body: { reason: 'x' } })).status, 404);
    assert.equal((await call('POST', '/admin/accounts/000000000000000000000000/approve', { as: 'admin' })).status, 404);
    assert.equal((await call('POST', '/admin/accounts/not-an-id/approve', { as: 'admin' })).status, 404);
  });

  test('the overview counts accounts by role and status', async () => {
    await User.create({ role: 'DRIVER', email: 'wait@example.com', password: 'pass1234', driverName: 'Wait Driver', vehicleNumber: 'AB-2', contactNo: '0773', address: 'Depot', status: 'PENDING' });
    const res = await call('GET', '/admin/overview', { as: 'admin' });
    assert.equal(res.status, 200);
    const o = res.body.data;
    assert.equal(o.waitingForApproval, 1);
    assert.equal(o.accounts.DRIVER.PENDING, 1);
    assert.equal(o.accounts.DONOR.VERIFIED, 1);
    assert.equal(o.accounts.RECEIVER.VERIFIED, 1);
    assert.deepEqual(o.deliveries, { waitingForDriver: 0, inProgress: 0, completed: 0 });
    assert.equal(o.activeDonations, 0);
    assert.deepEqual(o.inProgress, []);
  });
});
