import api from './api';

export const notificationService = {
  getMyNotifications: async (params = {}) => {
    const res = await api.get('/notifications', { params });
    return res.data;
  },
  markAsRead: async (id) => {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data;
  },
  setReadState: async (id, isRead) => {
    const res = await api.patch(`/notifications/${id}/read`, { isRead });
    return res.data;
  },
  markAllAsRead: async () => {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  },
  deleteNotification: async (id) => {
    const res = await api.delete(`/notifications/${id}`);
    return res.data;
  },
  clearReadNotifications: async () => {
    const res = await api.delete('/notifications/read');
    return res.data;
  },
};
