import api from './api';

export const dashboardService = {
  getStats: async (params = {}) => {
    const res = await api.get('/dashboard/stats', { params });
    return res.data.data;
  },
};
