const express = require('express');
const auth = require('../middleware/auth');
const { reverseGeocode, searchAddresses } = require('../services/geocode.service');

const router = express.Router();

// Signed-in users only, so the free geocoder is not open to the whole internet

// GET /api/geo/search?q=galle+road  ->  [{ label, lat, lng }]
router.get('/search', auth, async (req, res) => {
  const q = String(req.query.q || '').slice(0, 200);
  res.json(await searchAddresses(q));
});

// GET /api/geo/reverse?lat=6.9&lng=79.8  ->  { address }
router.get('/reverse', auth, async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: 'Valid lat and lng are required' });
  }
  res.json({ address: await reverseGeocode({ lat, lng }) });
});

module.exports = router;
