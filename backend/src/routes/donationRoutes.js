const router = require('express').Router();
const auth = require('../middleware/auth');
const { verifyDonor, verifyReceiver } = require('../middleware/roleCheck');
const {
  createDonation,
  getActiveDonations,
  claimDonation,
  getDonorDonations,
  getDonorClaims,
  getReceiverClaims,
  getReceiverDropoff,
  withdrawDonation,
  cancelClaim,
  selfCollect,
  confirmCollection,
} = require('../controllers/donationController');

// ----- Routes -----

// Donor: Create a new donation
router.post('/', auth, verifyDonor, createDonation);

// Donor: Get their own donations
router.get('/mine', auth, verifyDonor, getDonorDonations);

// Donor: claims made on their donations
router.get('/mine/claims', auth, verifyDonor, getDonorClaims);

// Donor: take a donation down
router.post('/:id/withdraw', auth, verifyDonor, withdrawDonation);

// Receiver: cancel a claim before the food is collected
router.post('/claims/:id/cancel', auth, verifyReceiver, cancelClaim);

// Receiver: fetch it yourselves when no driver has taken it
router.post('/claims/:id/self-collect', auth, verifyReceiver, selfCollect);

// Donor: hand food to a receiver who came to collect it
router.post('/claims/:id/collected', auth, verifyDonor, confirmCollection);

// Receiver: the claims they have made
router.get('/claims/mine', auth, verifyReceiver, getReceiverClaims);

// Receiver: their default drop-off address and map point
router.get('/receiver/dropoff', auth, verifyReceiver, getReceiverDropoff);

// Receiver: Get all active donations
router.get('/', auth, verifyReceiver, getActiveDonations);

// Receiver: Claim a donation (must be after /mine)
router.put('/:id/claim', auth, verifyReceiver, claimDonation);

module.exports = router;