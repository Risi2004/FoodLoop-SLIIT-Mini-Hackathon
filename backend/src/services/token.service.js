const jwt = require('jsonwebtoken');

const DEV_FALLBACK_SECRET = 'foodloop_dev_only_secret';

/**
 * JWT_SECRET is mandatory in production. The fallback exists only so a fresh
 * local checkout runs without extra setup.
 */
function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  return DEV_FALLBACK_SECRET;
}

class TokenService {
  /**
   * Generate signed JWT access token
   * @param {Object} user - User document
   * @returns {String} JWT token
   */
  generateToken(user) {
    const payload = {
      id: user._id,
      email: user.email,
      role: user.role
    };

    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

    return jwt.sign(payload, getSecret(), { expiresIn });
  }

  /**
   * Verify and decode a JWT token
   * @param {String} token
   * @returns {Object} Decoded payload
   */
  verifyToken(token) {
    return jwt.verify(token, getSecret());
  }
}

module.exports = new TokenService();
