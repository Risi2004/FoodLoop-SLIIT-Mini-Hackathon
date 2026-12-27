import axios from './axiosInstance';

export const createDonation = (data) => axios.post('/donations', data);
export const getActiveDonations = () => axios.get('/donations');
export const claimDonation = (donationId, quantity) =>
  axios.put(`/donations/${donationId}/claim`, { quantity });
export const getMyClaims = () => axios.get('/donations/claims/mine');
export const getClaimsOnMyDonations = () => axios.get('/donations/mine/claims');
