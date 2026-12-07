import api from './api';

export const analyticsService = {
  getDashboardStats: async () => {
    const res = await api.get('/analytics/dashboard');
    return res.data.stats;
  },
  getEmergencyAnalytics: async (params = {}) => {
    const res = await api.get('/analytics/emergencies', { params });
    return res.data.analytics;
  },
  getReferralAnalytics: async () => {
    const res = await api.get('/analytics/referrals');
    return res.data.analytics;
  },
};
