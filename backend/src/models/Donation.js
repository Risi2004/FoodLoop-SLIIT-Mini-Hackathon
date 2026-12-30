const mongoose = require('mongoose');

const DonationSchema = new mongoose.Schema({
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  foodName: { type: String, required: true },
  description: String,
  totalQuantity: { type: Number, required: true },
  remainingQuantity: { type: Number, required: true },
  unit: { type: String, default: 'pieces' },
  // The donor's own estimates: a unit can't say how heavy food is or how many
  // it feeds. servings is optional, since not everything is a ready meal.
  weightKg: Number,
  servings: Number,
  pickupAddress: { type: String, required: true },
  // Geocoded from pickupAddress; absent when the address could not be resolved
  location: { lat: Number, lng: Number },
  // When the food stops being safe to eat (a date and time)
  expiryDate: Date,
  // When the donor can hand it over; pickupUntil is never after expiryDate
  pickupFrom: Date,
  pickupUntil: Date,
  status: { 
    type: String, 
    // withdrawn: the donor took it down
    enum: ['active', 'fulfilled', 'expired', 'withdrawn'], 
    default: 'active' 
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Donation', DonationSchema);