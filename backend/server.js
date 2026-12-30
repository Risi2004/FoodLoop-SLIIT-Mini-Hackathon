require('dotenv').config();

const connectDB = require('./src/config/db');
const app = require('./src/app');
const { startNotificationSweep } = require('./src/services/notificationSweep.service');

// Connect to MongoDB
connectDB();

// Port
const PORT = process.env.PORT || 5000;

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 FoodLoop Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  // Expiry and "no driver yet" warnings happen on a timer, not on a request
  startNotificationSweep();
});
