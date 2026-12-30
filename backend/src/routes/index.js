const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const { requireApproved } = require('../middleware/approval.middleware');
const adminRoutes = require('./admin.routes');
const notificationRoutes = require('./notification.routes');
const reportRoutes = require('./report.routes');
const donorRoutes = require('./donorRoutes');
const receiverRoutes = require('./receiverRoutes');
const donationRoutes = require('./donationRoutes');
const pickupRoutes = require('./pickup.routes');
const driverRoutes = require('./driver.routes');
const geoRoutes = require('./geo.routes');

// Healthcheck Route
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Mount Routes
router.use('/auth', authRoutes);
// Account review and the admin overview
router.use('/admin', adminRoutes);
// Each account's notifications, alert settings and devices
router.use('/notifications', notificationRoutes);
// Problems people on a delivery report to the admins
router.use('/reports', reportRoutes);
router.use('/donors', donorRoutes);
router.use('/receivers', receiverRoutes);
// Accounts waiting for approval can look but not act on food or deliveries
router.use('/donations', requireApproved, donationRoutes);

// Driver management Routes
router.use('/pickups', requireApproved, pickupRoutes);
router.use('/drivers', driverRoutes);

// Address search and pin-to-address for the location pickers
router.use('/geo', geoRoutes);

module.exports = router;
