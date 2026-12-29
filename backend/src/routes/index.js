const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const { requireApproved } = require('../middleware/approval.middleware');
const adminRoutes = require('./admin.routes');
const donorRoutes = require('./donorRoutes');
const receiverRoutes = require('./receiverRoutes');
const donationRoutes = require('./donationRoutes');
const pickupRoutes = require('./pickup.routes');
const driverRoutes = require('./driver.routes');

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
router.use('/donors', donorRoutes);
router.use('/receivers', receiverRoutes);
// Accounts waiting for approval can look but not act on food or deliveries
router.use('/donations', requireApproved, donationRoutes);

// Driver management Routes
router.use('/pickups', requireApproved, pickupRoutes);
router.use('/drivers', driverRoutes);

module.exports = router;
