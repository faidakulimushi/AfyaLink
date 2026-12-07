import api from './api';

export const referralService = {
  getAll: async (params = {}) => {
    const res = await api.get('/referrals', { params });
    return { data: res.data.referrals, total: res.data.total, pages: res.data.pages };
  },
  getById: async (id) => {
    const res = await api.get(`/referrals/${id}`);
    return res.data.referral;
  },
  create: async (data) => {
    const res = await api.post('/referrals', data);
    return res.data.referral;
  },
  updateStatus: async (id, data) => {
    const res = await api.patch(`/referrals/${id}/status`, data);
    return res.data.referral;
  },
};
