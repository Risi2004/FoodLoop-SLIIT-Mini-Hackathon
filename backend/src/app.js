const express = require('express');
const cors = require('cors');

const apiRouter = require('./routes');
const errorHandler = require('./middleware/error.middleware');
const ApiError = require('./utils/ApiError');

/* The Express app on its own, without a database connection or a listening
   port, so tests can load it. server.js connects and starts it. */

// Initialize express app
const app = express();

// Render sits one proxy in front of the app; trusting it gives each visitor's
// real IP to the rate limits instead of the proxy's
app.set('trust proxy', 1);

// CORS Configuration for Local & Vercel Deployments
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:5174',
  // Production frontend, so the live site works even if CORS_ORIGIN is unset
  'https://food-loop-sliit-mini-hackathon.vercel.app',
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(o => o.trim()).filter(Boolean) : [])
];
// CORS_ORIGIN=* is an explicit opt-in to allow every origin
const allowAnyOrigin = allowedOrigins.includes('*');

app.use(cors({
  origin: function (origin, callback) {
    // Non-browser clients (curl, health checks) send no Origin header
    if (!origin) return callback(null, true);
    return callback(null, allowAnyOrigin || allowedOrigins.includes(origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Root welcome route
app.get('/', (req, res) => {
  res.json({
    message: 'FoodLoop API Gateway is running 🚀',
    version: '1.0.0',
    documentation: '/api/health'
  });
});

// API Routes (auth + driver/pickup + donations)
app.use('/api', apiRouter);

// Catch 404 and forward to error handler
app.use((req, res, next) => {
  next(new ApiError(404, `Cannot ${req.method} ${req.originalUrl} - Route not found`));
});

// Centralized Error Handling Middleware
app.use(errorHandler);

module.exports = app;
