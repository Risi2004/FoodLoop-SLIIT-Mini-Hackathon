import axios from './axiosInstance';

export const createDonation = (data) => axios.post('/donations', data);
/** Pass { lat, lng } to get each listing's distanceKm, nearest first. */
export const getActiveDonations = (near) =>
  axios.get('/donations', near ? { params: { lat: near.lat, lng: near.lng } } : undefined);
/**
 * `extra` may carry { dropoff: { lat, lng, address }, saveDropoff, receiveUntil }.
 * A 409 means the food can't reach the drop-off in time; its message says why.
 */
export const claimDonation = (donationId, quantity, extra = {}) =>
  axios.put(`/donations/${donationId}/claim`, { quantity, ...extra });
/** The receiver's usual drop-off: { address, location: { lat, lng } | null }. */
export const getReceiverDropoff = () => axios.get('/donations/receiver/dropoff');
/** Donor: take a donation down; deliveries not yet collected are called off. */
export const withdrawDonation = (donationId) => axios.post(`/donations/${donationId}/withdraw`);
/** Receiver: cancel a claim before the driver collects it. */
export const cancelClaim = (claimId) => axios.post(`/donations/claims/${claimId}/cancel`);
/** Receiver: no driver has taken it, so collect it yourselves. */
export const selfCollect = (claimId) => axios.post(`/donations/claims/${claimId}/self-collect`);
/** Donor: hand food to a receiver collecting it, using the code they show you. */
export const confirmCollection = (claimId, code) =>
  axios.post(`/donations/claims/${claimId}/collected`, { code });
export const getMyClaims = () => axios.get('/donations/claims/mine');
export const getClaimsOnMyDonations = () => axios.get('/donations/mine/claims');
