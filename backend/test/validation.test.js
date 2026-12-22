const test = require('node:test');
const assert = require('node:assert/strict');
const { parseProfileUpdates } = require('../src/validations/profile.validation');
const { parseNotificationIds, MAX_PER_REQUEST } = require('../src/validations/notification.validation');
const { mergeDismissed, KEEP } = require('../src/services/notificationPrefs.service');

const id = (prefix, n) => `${prefix}-${String(n).padStart(24, '0')}`;

test('profile updates are trimmed and limited to name, phone and address', () => {
  const updates = parseProfileUpdates({
    name: '  Fresh Bakes ',
    contactNo: '+94 (77) 123-4567',
    address: ' 42 Galle Road ',
    email: 'someone@else.com',
    role: 'ADMIN',
  });
  assert.deepEqual(updates, { name: 'Fresh Bakes', contactNo: '+94 (77) 123-4567', address: '42 Galle Road' });
});

test('profile updates allow clearing phone and address but not the name', () => {
  assert.deepEqual(parseProfileUpdates({ contactNo: '', address: '  ' }), { contactNo: '', address: '' });
  assert.throws(() => parseProfileUpdates({ name: '   ' }), { statusCode: 400, message: /name cannot be empty/ });
});

test('profile updates reject bad input with a 400', () => {
  assert.throws(() => parseProfileUpdates({}), { statusCode: 400, message: /No profile fields/ });
  assert.throws(() => parseProfileUpdates({ name: 42 }), { statusCode: 400, message: /name must be text/ });
  assert.throws(() => parseProfileUpdates({ contactNo: 'call me' }), { statusCode: 400, message: /contactNo/ });
  assert.throws(() => parseProfileUpdates({ address: 'x'.repeat(301) }), { statusCode: 400, message: /300 characters/ });
});

test('notification ids must look like the ids the app builds', () => {
  const a = id('don-claim', 1);
  assert.deepEqual(parseNotificationIds({ ids: [a, a, id('drv-done', 2)] }), [a, id('drv-done', 2)]);
  assert.throws(() => parseNotificationIds({ ids: [] }), { statusCode: 400 });
  assert.throws(() => parseNotificationIds({ ids: 'don-claim-1' }), { statusCode: 400 });
  assert.throws(() => parseNotificationIds({ ids: [{ $gt: '' }] }), { statusCode: 400 });
  assert.throws(() => parseNotificationIds({ ids: ['DROP TABLE'] }), { statusCode: 400 });
  const tooMany = Array.from({ length: MAX_PER_REQUEST + 1 }, (_, n) => id('rec-new', n));
  assert.throws(() => parseNotificationIds({ ids: tooMany }), { statusCode: 400 });
});

test('dismissed ids merge without duplicates, newest last, capped', () => {
  assert.deepEqual(mergeDismissed(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
  assert.deepEqual(mergeDismissed(['a', 'b'], ['a']), ['b', 'a']);
  assert.deepEqual(mergeDismissed(undefined, ['x']), ['x']);
  const many = Array.from({ length: KEEP + 5 }, (_, n) => `n${n}`);
  const merged = mergeDismissed(many, ['last']);
  assert.equal(merged.length, KEEP);
  assert.equal(merged.at(-1), 'last');
});
