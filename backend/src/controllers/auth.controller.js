const authService = require('../services/auth.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const { updateMyProfile } = require('../services/roleProfile.service');
const notificationPrefs = require('../services/notificationPrefs.service');

class AuthController {
  /**
   * @desc   Register a new user (Donor, Receiver, Driver, Admin) with Cloudflare R2 file uploads
   * @route  POST /api/auth/register
   * @access Public
   */
  register = asyncHandler(async (req, res) => {
    const { user, token } = await authService.register(req.body, req.files);
    
    res.status(201).json(
      new ApiResponse(201, { user, token }, 'Registration successful! Welcome to FoodLoop.')
    );
  });

  /**
   * @desc   Login user with email/username and password
   * @route  POST /api/auth/login
   * @access Public
   */
  login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const { user, token } = await authService.login(email, password);

    res.status(200).json(
      new ApiResponse(200, { user, token }, 'Login successful!')
    );
  });

  /**
   * @desc   Get authenticated user profile
   * @route  GET /api/auth/me
   * @access Private (Authenticated)
   */
  getMe = asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user._id);

    res.status(200).json(
      new ApiResponse(200, { user }, 'Profile retrieved successfully.')
    );
  });

  /**
   * @desc   Update the signed-in donor's or receiver's name, phone and address
   * @route  PATCH /api/auth/me
   * @access Private (DONOR, RECEIVER)
   */
  updateMe = asyncHandler(async (req, res) => {
    const user = await updateMyProfile(req.user, req.validatedUpdates);

    res.status(200).json(
      new ApiResponse(200, { user }, 'Profile updated.')
    );
  });

  /**
   * @desc   Notification ids the signed-in user has dismissed
   * @route  GET /api/auth/me/dismissed-notifications
   * @access Private (Authenticated)
   */
  getDismissedNotifications = asyncHandler(async (req, res) => {
    const ids = await notificationPrefs.getDismissed(req.user._id);
    res.status(200).json(new ApiResponse(200, { ids }, 'Dismissed notifications retrieved.'));
  });

  /**
   * @desc   Dismiss notifications for the signed-in user, on every device
   * @route  POST /api/auth/me/dismissed-notifications
   * @access Private (Authenticated)
   */
  dismissNotifications = asyncHandler(async (req, res) => {
    const ids = await notificationPrefs.dismiss(req.user._id, req.validatedIds);
    res.status(200).json(new ApiResponse(200, { ids }, 'Notifications dismissed.'));
  });

  /**
   * @desc   Logout user (clear cookie / token acknowledgment)
   * @route  POST /api/auth/logout
   * @access Private
   */
  logout = asyncHandler(async (req, res) => {
    res.status(200).json(
      new ApiResponse(200, null, 'Logged out successfully.')
    );
  });

  /**
   * @desc   Initiate password reset request
   * @route  POST /api/auth/forgot-password
   * @access Public
   */
  forgotPassword = asyncHandler(async (req, res) => {
    const { email } = req.body;
    const result = await authService.forgotPassword(email);

    res.status(200).json(
      new ApiResponse(200, result, result.message)
    );
  });

  /**
   * @desc   Reset password using reset token
   * @route  POST /api/auth/reset-password/:token
   * @access Public
   */
  resetPassword = asyncHandler(async (req, res) => {
    const { token } = req.params;
    const { password } = req.body;

    const result = await authService.resetPassword(token, password);

    res.status(200).json(
      new ApiResponse(200, result, 'Password reset successful! You are now logged in.')
    );
  });

  /**
   * @desc   Check if email is already registered (Live validator)
   * @route  POST /api/auth/check-email
   * @access Public
   */
  checkEmail = asyncHandler(async (req, res) => {
    const { email } = req.body;
    if (!email) {
      return res.status(200).json(new ApiResponse(200, { isAvailable: false }));
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    res.status(200).json(
      new ApiResponse(200, { isAvailable: !existing }, !existing ? 'Email is available.' : 'Email is already in use.')
    );
  });
}

module.exports = new AuthController();
