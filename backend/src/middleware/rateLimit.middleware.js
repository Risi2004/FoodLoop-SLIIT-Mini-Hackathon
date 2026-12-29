/**
 * A small per-IP request limit for the public sign-in endpoints, so nobody can
 * hammer login, sign-up or password reset. Counts live in memory: fine for a
 * single server, and a restart only gives everyone a fresh allowance.
 * RATE_LIMIT_DISABLED=true turns it off (the API tests do this).
 */
function rateLimit({ windowMs, max, message }) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Forget finished windows now and then so the map doesn't grow forever
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits) if (entry.resetAt <= now) hits.delete(ip);
  }, Math.min(windowMs, 10 * 60 * 1000));
  sweep.unref?.();

  return function limit(req, res, next) {
    if (process.env.RATE_LIMIT_DISABLED === 'true') return next();
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    let entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const seconds = Math.ceil((entry.resetAt - now) / 1000);
      res.set('Retry-After', String(seconds));
      return res.status(429).json({
        success: false,
        statusCode: 429,
        message: `${message} Try again in ${Math.ceil(seconds / 60)} min.`,
      });
    }
    return next();
  };
}

const MINUTE = 60 * 1000;

module.exports = {
  rateLimit,
  loginLimit: rateLimit({ windowMs: 15 * MINUTE, max: 20, message: 'Too many sign-in attempts from this network.' }),
  signupLimit: rateLimit({ windowMs: 60 * MINUTE, max: 10, message: 'Too many sign-ups from this network.' }),
  resetLimit: rateLimit({ windowMs: 60 * MINUTE, max: 5, message: 'Too many password reset requests.' }),
  lookupLimit: rateLimit({ windowMs: 15 * MINUTE, max: 30, message: 'Too many requests.' }),
};
