const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { registerUploadFields } = require('../middleware/upload.middleware');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validateUpdateMyProfile } = require('../validations/profile.validation');
const { validateDismissNotifications } = require('../validations/notification.validation');
const { USER_ROLES } = require('../config/constants');
const { validateRegister, validateLogin } = require('../validations/auth.validation');

// Public Authentication Routes
router.post('/register', registerUploadFields, validateRegister, authController.register);
router.post('/login', validateLogin, authController.login);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password/:token', authController.resetPassword);
router.post('/check-email', authController.checkEmail);

// Protected Authentication Routes
router.get('/me', authenticate, authController.getMe);
router.get('/profile', authenticate, authController.getMe);
router.patch(
  '/me',
  authenticate,
  authorize(USER_ROLES.DONOR, USER_ROLES.RECEIVER),
  validateUpdateMyProfile,
  authController.updateMe
);
router.get('/me/dismissed-notifications', authenticate, authController.getDismissedNotifications);
router.post(
  '/me/dismissed-notifications',
  authenticate,
  validateDismissNotifications,
  authController.dismissNotifications
);
router.post('/logout', authenticate, authController.logout);

module.exports = router;
