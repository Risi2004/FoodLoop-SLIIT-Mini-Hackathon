/**
 * Problem reports, against a real local MongoDB. Runs only when
 * TEST_MONGODB_URI points at a local database, in its own database
 * (name + "_reports").
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const baseUri = process.env.TEST_MONGODB_URI || '';
const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(baseUri);
const skip = !baseUri ? 'set TEST_MONGODB_URI to a local database to run' : !isLocal ? 'TEST_MONGODB_URI must be a local database' : false;
const uri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/$1_reports$2');

const DONOR_SPOT = { lat: 6.9147, lng: 79.8778 };
const RECEIVER_SPOT = { lat: 6.9022, lng: 79.8607 };

test.describe('Problem reports', { skip }, () => {
  let mongoose, server, base, Pickup, Report, Notification;
  const tokens = {};
  const ids = {};
  let delivered; // a finished delivery: donor -> driver -> receiver
  let waiting; // claimed, no driver yet

  test.before(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    process.env.RATE_LIMIT_DISABLED = 'true';
    process.env.PUSH_DISABLED = 'true';
    mongoose = require('mongoose');
    const User = require('../src/models/User');
    Pickup = require('../src/models/Pickup');
    Report = require('../src/models/Report');
    Notification = require('../src/models/Notification');
    const app = require('../src/app');

    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase();
    const people = [
      ['donor', { role: 'DONOR', businessName: 'Corner Bakery', donorType: 'Bakery' }],
      ['receiver', { role: 'RECEIVER', receiverName: 'Lane Kitchen', receiverType: 'NGO' }],
      ['stranger', { role: 'RECEIVER', receiverName: 'Other Kitchen', receiverType: 'NGO' }],
      ['driver', { role: 'DRIVER', driverName: 'Sam Driver', vehicleType: 'car', vehicleNumber: 'AB-1' }],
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
      tokens[name] = res.body.data.token;
    }

    delivered = await claimed('Bread');
    await call('POST', `/pickups/${delivered._id}/confirm`, { as: 'driver', body: DONOR_SPOT });
    await call('POST', `/pickups/${delivered._id}/collect`, { as: 'driver', body: { ...DONOR_SPOT, code: delivered.pickupCode } });
    const done = await call('POST', `/pickups/${delivered._id}/complete`, { as: 'driver', body: { ...RECEIVER_SPOT, code: delivered.dropoffCode } });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    waiting = await claimed('Rice');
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

  async function claimed(foodName) {
    let res = await call('POST', '/donations', {
      as: 'donor',
      body: { foodName, totalQuantity: 10, unit: 'portions', weightKg: 5, pickupAddress: 'Somewhere', expiryDate: new Date(Date.now() + 86400000).toISOString(), location: DONOR_SPOT },
    });
    res = await call('PUT', `/donations/${res.body._id}/claim`, { as: 'receiver', body: { quantity: 2 } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    await Pickup.updateOne({ _id: res.body.pickupId }, { dropoffLocation: RECEIVER_SPOT, dropoffApproximate: false });
    return Pickup.findById(res.body.pickupId).select('+pickupCode +dropoffCode').lean();
  }

  const report = (as, body) => call('POST', '/reports', { as, body: { trackingId: delivered.trackingId, ...body } });

  test('people on a delivery can report someone else on it, once', async () => {
    let res = await report('receiver', { about: 'driver', reason: 'late', details: 'Arrived two hours after the window' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    res = await report('receiver', { about: 'driver', reason: 'late' });
    assert.equal(res.status, 409, 'one open report per person about the same delivery');

    res = await report('driver', { about: 'donor', reason: 'wrong_food' });
    assert.equal(res.status, 201, 'the driver can report the donor');
  });

  test('admins are told once about each report, and nobody else is', async () => {
    const told = await Notification.find({ kind: 'reports' }).sort({ createdAt: 1 }).lean();
    assert.equal(told.length, 2, 'the refused repeat sends nothing');
    assert.ok(told.every((n) => String(n.userId) === String(ids.admin)));
    assert.equal(told[0].title, 'Problem reported on Bread');
    assert.equal(told[0].body, 'The receiver reported the driver: Much later than agreed.');
    assert.equal(told[0].link, '/admin/reports');
  });

  test('reports are refused for strangers, yourself, missing people and bad reasons', async () => {
    assert.equal((await report('stranger', { about: 'driver', reason: 'late' })).status, 403);
    assert.equal((await report('receiver', { about: 'receiver', reason: 'late' })).status, 400);
    assert.equal((await report('receiver', { about: 'nobody', reason: 'late' })).status, 400);
    assert.equal((await report('receiver', { about: 'donor', reason: 'bad vibes' })).status, 400);
    assert.equal((await report('receiver', { about: 'donor', reason: 'other' })).status, 400, '"other" needs details');
    assert.equal((await call('POST', '/reports', { as: 'receiver', body: { trackingId: 'FL-NOPE', about: 'donor', reason: 'late' } })).status, 404);
    assert.equal((await call('POST', '/reports', { body: { trackingId: delivered.trackingId, about: 'donor', reason: 'late' } })).status, 401);

    const res = await call('POST', '/reports', { as: 'receiver', body: { trackingId: waiting.trackingId, about: 'driver', reason: 'no_show' } });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /No driver/);
  });

  test('admins see open reports with both people, and the count on the overview', async () => {
    assert.equal((await call('GET', '/admin/reports', { as: 'receiver' })).status, 403);
    const res = await call('GET', '/admin/reports', { as: 'admin' });
    assert.equal(res.status, 200);
    const late = res.body.data.reports.find((r) => r.reason === 'late');
    assert.equal(late.reasonLabel, 'Much later than agreed');
    assert.equal(late.reporter.name, 'Lane Kitchen');
    assert.equal(late.reporterRole, 'receiver');
    assert.equal(late.about.name, 'Sam Driver');
    assert.equal(late.about._id, String(ids.driver), 'so the admin can suspend them');
    assert.equal(late.itemLabel, 'Bread');

    const overview = await call('GET', '/admin/overview', { as: 'admin' });
    assert.equal(overview.body.data.openReports, 2);
  });

  test('closing a report needs a note, and the reporter hears back', async () => {
    const open = (await call('GET', '/admin/reports', { as: 'admin' })).body.data.reports;
    const late = open.find((r) => r.reason === 'late');

    let res = await call('POST', `/admin/reports/${late._id}/resolve`, { as: 'admin', body: { note: ' ' } });
    assert.equal(res.status, 400);
    res = await call('POST', `/admin/reports/${late._id}/resolve`, { as: 'admin', body: { note: 'We spoke to the driver about timing.' } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    res = await call('POST', `/admin/reports/${late._id}/resolve`, { as: 'admin', body: { note: 'Again' } });
    assert.equal(res.status, 409);

    const note = await Notification.findOne({ userId: ids.receiver, title: 'We looked into your report about Bread' }).lean();
    assert.equal(note.body, 'We spoke to the driver about timing.');
    const resolved = (await call('GET', '/admin/reports?status=resolved', { as: 'admin' })).body.data.reports;
    assert.deepEqual(resolved.map((r) => r._id), [late._id]);

    // Once closed, the same problem can be reported again
    assert.equal((await report('receiver', { about: 'driver', reason: 'late' })).status, 201);
  });

  test('one person can send only a few reports a day', async () => {
    const extra = Array.from({ length: 5 }, () => ({
      reporterId: ids.donor, reporterRole: 'donor', pickupId: delivered._id, trackingId: delivered.trackingId, aboutRole: 'driver', reason: 'late', status: 'resolved',
    }));
    await Report.insertMany(extra);
    const res = await report('donor', { about: 'receiver', reason: 'behaviour' });
    assert.equal(res.status, 429);
  });
});
