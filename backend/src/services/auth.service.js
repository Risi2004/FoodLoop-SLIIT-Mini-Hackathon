const User = require('../models/User');
const r2Service = require('./r2.service');
const tokenService = require('./token.service');
const ApiError = require('../utils/ApiError');
const crypto = require('crypto');
const { USER_ROLES, ACCOUNT_STATUS } = require('../config/constants');
const driverService = require('./driver.service');
const notificationEvents = require('./notificationEvents.service');
const {
  ensureDonorForUser,
  ensureReceiverForUser,
} = require('./roleProfile.service');

// Wrong passwords in a row before sign-in pauses, and for how long
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

class AuthService {
  /**
   * Register a new user with role-specific data & Cloudflare R2 file attachments
   */
  async register(userData, files = {}) {
    const { email } = userData;

    // 1. Check duplicate email
    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      throw new ApiError(409, 'An account with this email address already exists.');
    }

    // 2. Upload files to Cloudflare R2
    let profilePhotoData = null;
    let businessRegData = null;
    let addressProofData = null;
    let nicData = null;
    let licenseData = null;

    if (files.profilePhoto && files.profilePhoto[0]) {
      profilePhotoData = await r2Service.uploadFile(files.profilePhoto[0], 'profile-photos');
    }

    if (files.businessRegistrationDocument && files.businessRegistrationDocument[0]) {
      businessRegData = await r2Service.uploadFile(files.businessRegistrationDocument[0], 'business-registrations');
    }

    if (files.addressProof && files.addressProof[0]) {
      addressProofData = await r2Service.uploadFile(files.addressProof[0], 'address-proofs');
    }

    if (files.nicFrontBack && files.nicFrontBack[0]) {
      nicData = await r2Service.uploadFile(files.nicFrontBack[0], 'nic-documents');
    }

    if (files.drivingLicenseFrontBack && files.drivingLicenseFrontBack[0]) {
      licenseData = await r2Service.uploadFile(files.drivingLicenseFrontBack[0], 'driving-licenses');
    }

    // 3. Construct user document
    const newUserObj = {
      role: userData.role,
      email: userData.email.toLowerCase().trim(),
      password: userData.password,
      contactNo: userData.contactNo.trim(),
      address: userData.address.trim(),
      profilePhoto: profilePhotoData,
      // An admin checks every new account before it can post, claim or deliver
      status: ACCOUNT_STATUS.PENDING
    };

    // Attach role-specific properties
    if (userData.role === USER_ROLES.DONOR) {
      newUserObj.businessName = userData.businessName;
      newUserObj.donorType = userData.donorType;
      newUserObj.businessRegistrationDocument = businessRegData;
      newUserObj.addressProof = addressProofData;
    } else if (userData.role === USER_ROLES.RECEIVER) {
      newUserObj.receiverName = userData.receiverName;
      newUserObj.receiverType = userData.receiverType;
      newUserObj.businessRegistrationDocument = businessRegData;
      newUserObj.addressProof = addressProofData;
    } else if (userData.role === USER_ROLES.DRIVER) {
      newUserObj.driverName = userData.driverName;
      newUserObj.vehicleType = userData.vehicleType || 'scooter';
      newUserObj.vehicleNumber = userData.vehicleNumber;
      newUserObj.nicFrontBack = nicData;
      newUserObj.drivingLicenseFrontBack = licenseData;
    }

    // 4. Save user
    const createdUser = await User.create(newUserObj);

    // 4b. Create role profiles used by donations / pickups
    if (userData.role === USER_ROLES.DRIVER) {
      await driverService.ensureDriverForUser(createdUser);
    } else if (userData.role === USER_ROLES.DONOR) {
      await ensureDonorForUser(createdUser);
    } else if (userData.role === USER_ROLES.RECEIVER) {
      await ensureReceiverForUser(createdUser);
    }

    // 4c. Every new account waits for an admin, so let them know
    await notificationEvents.accountWaiting(createdUser);

    // 5. Generate Auth Token
    const token = tokenService.generateToken(createdUser);

    return {
      user: createdUser,
      token
    };
  }

  /**
   * Authenticate user by email & password
   */
  async login(emailOrUsername, password) {
    const user = await User.findOne({ email: emailOrUsername.toLowerCase().trim() }).select(
      '+password +failedLogins +lockUntil'
    );

    if (!user) {
      throw new ApiError(401, 'Invalid credentials. Please check your email and password.');
    }

    // Too many wrong passwords: refuse even the right one until the lock ends
    const now = Date.now();
    if (user.lockUntil && user.lockUntil.getTime() > now) {
      const minutes = Math.ceil((user.lockUntil.getTime() - now) / 60000);
      throw new ApiError(
        429,
        `Too many wrong passwords. For your security, sign-in is paused for ${minutes} min.`
      );
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      const failed = (user.failedLogins || 0) + 1;
      const locked = failed >= MAX_FAILED_LOGINS;
      await User.updateOne(
        { _id: user._id },
        locked
          ? { failedLogins: 0, lockUntil: new Date(now + LOCK_MINUTES * 60000) }
          : { failedLogins: failed }
      );
      throw new ApiError(
        locked ? 429 : 401,
        locked
          ? `Too many wrong passwords. For your security, sign-in is paused for ${LOCK_MINUTES} min.`
          : 'Invalid credentials. Please check your email and password.'
      );
    }
    if (user.failedLogins || user.lockUntil) {
      await User.updateOne({ _id: user._id }, { failedLogins: 0, lockUntil: null });
    }

    // Pending and rejected accounts may sign in to see where they stand;
    // suspended ones may not
    if (user.status === ACCOUNT_STATUS.SUSPENDED) {
      const why = user.reviewNote ? ` Reason: ${user.reviewNote}` : '';
      throw new ApiError(403, `Your account has been suspended.${why} Please contact FoodLoop support.`);
    }

    const token = tokenService.generateToken(user);

    // Ensure role profiles exist for older accounts created before bridging
    const role = String(user.role).toUpperCase();
    if (role === USER_ROLES.DRIVER) {
      await driverService.ensureDriverForUser(user);
    } else if (role === USER_ROLES.DONOR) {
      await ensureDonorForUser(user);
    } else if (role === USER_ROLES.RECEIVER) {
      await ensureReceiverForUser(user);
    }

    // Remove password from returned object
    const userJson = user.toJSON();

    return {
      user: userJson,
      token
    };
  }

  /**
   * Retrieve user profile by user ID
   */
  async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new ApiError(404, 'User profile not found.');
    }
    return user;
  }

  /**
   * Request password reset token
   */
  async forgotPassword(email) {
    // Same response whether or not the account exists, to prevent user enumeration
    const response = { message: 'If an account exists with this email, a password reset link has been dispatched.' };

    const user = await User.findOne({ email: String(email || '').toLowerCase().trim() });
    if (!user) return response;

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = Date.now() + 60 * 60 * 1000; // 1 hour

    await user.save({ validateBeforeSave: false });

    // The token must only ever reach the account owner. Until an email service
    // is wired up, it is logged on the server in development and never returned.
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[auth] Password reset token for ${user.email}: ${resetToken}`);
    }

    return response;
  }

  /**
   * Reset user password using token
   */
  async resetPassword(resetToken, newPassword) {
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      throw new ApiError(400, 'Password reset token is invalid or has expired.');
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const token = tokenService.generateToken(user);
    return {
      user: user.toJSON(),
      token
    };
  }
}

module.exports = new AuthService();
