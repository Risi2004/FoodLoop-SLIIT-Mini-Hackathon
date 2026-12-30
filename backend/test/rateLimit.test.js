const test = require('node:test');
const assert = require('node:assert/strict');
const { rateLimit } = require('../src/middleware/rateLimit.middleware');

/** Run the middleware once for an IP; returns the status sent, or 'next'. */
function hit(limit, ip) {
  let result = 'next';
  const res = {
    headers: {},
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { result = code; return this; },
    json(body) { this.body = body; return this; },
  };
  limit({ ip }, res, () => {});
  return { result, res };
}

test('the rate limit lets a few requests through, then refuses with a wait time', () => {
  delete process.env.RATE_LIMIT_DISABLED;
  const limit = rateLimit({ windowMs: 60000, max: 3, message: 'Too many tries.' });
  for (let i = 0; i < 3; i += 1) assert.equal(hit(limit, '1.1.1.1').result, 'next');
  const { result, res } = hit(limit, '1.1.1.1');
  assert.equal(result, 429);
  assert.match(res.body.message, /^Too many tries\. Try again in 1 min\.$/);
  assert.ok(Number(res.headers['Retry-After']) > 0);
  assert.equal(hit(limit, '2.2.2.2').result, 'next', 'other addresses are not affected');
});

test('the rate limit starts again once the window has passed', (t) => {
  delete process.env.RATE_LIMIT_DISABLED;
  t.mock.timers.enable({ apis: ['Date'] });
  const limit = rateLimit({ windowMs: 60000, max: 1, message: 'Too many tries.' });
  assert.equal(hit(limit, '3.3.3.3').result, 'next');
  assert.equal(hit(limit, '3.3.3.3').result, 429);
  t.mock.timers.tick(61000);
  assert.equal(hit(limit, '3.3.3.3').result, 'next');
});

test('RATE_LIMIT_DISABLED turns the limit off', () => {
  process.env.RATE_LIMIT_DISABLED = 'true';
  const limit = rateLimit({ windowMs: 60000, max: 1, message: 'x' });
  assert.equal(hit(limit, '4.4.4.4').result, 'next');
  assert.equal(hit(limit, '4.4.4.4').result, 'next');
  delete process.env.RATE_LIMIT_DISABLED;
});
