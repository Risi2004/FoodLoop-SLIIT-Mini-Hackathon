require('dotenv').config();

const connectDB = require('./src/config/db');
const app = require('./src/app');

// Connect to MongoDB
connectDB();

// Port
const PORT = process.env.PORT || 5000;

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 FoodLoop Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
