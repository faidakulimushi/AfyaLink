import api from './api';

export const emergencyService = {
  getAll: async (params = {}) => {
    const res = await api.get('/emergency', { params });
    return { data: res.data.cases, total: res.data.total, pages: res.data.pages };
  },
  getById: async (id) => {
    const res = await api.get(`/emergency/${id}`);
    return res.data.emergencyCase;
  },
  create: async (data) => {
    const res = await api.post('/emergency', data);
    return res.data.emergencyCase;
  },
  updateStatus: async (id, data) => {
    const res = await api.patch(`/emergency/${id}/status`, data);
    return res.data.emergencyCase;
  },
  assignCase: async (id, data) => {
    const res = await api.patch(`/emergency/${id}/assign`, data);
    return res.data.emergencyCase;
  },
};
