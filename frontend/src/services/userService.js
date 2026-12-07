import api from './api';

export const adminService = {
  getAllUsers: async (params = {}) => {
    const res = await api.get('/users', { params });
    return { data: res.data.users, total: res.data.total, pages: res.data.pages };
  },
  getUserById: async (id) => {
    const res = await api.get(`/users/${id}`);
    return res.data.user;
  },
  createUser: async (data) => {
    const res = await api.post('/users', data);
    return res.data.user;
  },
  updateUser: async (id, data) => {
    const res = await api.put(`/users/${id}`, data);
    return res.data.user;
  },
  deleteUser: async (id) => {
    const res = await api.delete(`/users/${id}`);
    return res.data;
  },
  updateProfile: async (data) => {
    const res = await api.put('/users/profile', data);
    return res.data.user;
  },
};
