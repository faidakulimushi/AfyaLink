import api from './api';

export const facilityService = {
  getAll: async (params = {}) => {
    const res = await api.get('/facilities', { params });
    return res.data.facilities;
  },
  create: async (data) => {
    const res = await api.post('/facilities', data);
    return res.data.facility;
  },
  update: async (id, data) => {
    const res = await api.put(`/facilities/${id}`, data);
    return res.data.facility;
  },
  updateStatus: async (id, status) => {
    const res = await api.patch(`/facilities/${id}/status`, { status });
    return res.data.facility;
  },
};
