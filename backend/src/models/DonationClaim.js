const mongoose = require('mongoose');

const DonationClaimSchema = new mongoose.Schema({
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Receiver', required: true },
  claimedQuantity: { type: Number, required: true },
  status: { 
    type: String, 
    // approved: a driver is heading to the donor; picked_up: food collected
    enum: ['pending', 'approved', 'picked_up', 'delivered', 'cancelled', 'expired'], 
    default: 'pending' 
  },
  // Where this claim should be delivered, chosen when claiming
  dropoffLocation: { lat: Number, lng: Number },
  dropoffAddress: String,
  // Who fetches the food: a volunteer driver, or the receiver themselves
  collection: { type: String, enum: ['driver', 'self'], default: 'driver' },
  // The latest the receiver can take the food in (optional)
  receiveUntil: Date,
  claimedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('DonationClaim', DonationClaimSchema);