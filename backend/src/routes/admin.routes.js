const express = require('express');
const controller = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { USER_ROLES } = require('../config/constants');

const router = express.Router();

// Everything here is for admins only
router.use(authenticate, authorize(USER_ROLES.ADMIN));

router.get('/overview', controller.getOverview);
router.get('/accounts', controller.listAccounts);
router.post('/accounts/:id/:action', controller.reviewAccount);
router.get('/reports', controller.listReports);
router.post('/reports/:id/resolve', controller.resolveReport);

module.exports = router;
