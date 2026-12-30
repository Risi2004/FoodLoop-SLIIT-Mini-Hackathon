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
  // Food safety, from the donor. allergensDeclared is true once they answered
  // (an empty list then means "none of these"); older listings never asked.
  allergens: { type: [String], default: undefined },
  allergensDeclared: { type: Boolean, default: false },
  // Needs a fridge or cool box between donor and receiver
  keepCold: { type: Boolean, default: false },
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