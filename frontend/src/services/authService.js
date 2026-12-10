import api from './api';

const getAuthResponse = (response) => {
  const data = response.data;
  if (
    !data
    || data.success !== true
    || typeof data.token !== 'string'
    || !data.token
    || !data.user
    || typeof data.user.role !== 'string'
  ) {
    const error = new Error(
      'The authentication server returned an invalid response. Check the API URL and backend deployment.'
    );
    error.code = 'ERR_AUTH_RESPONSE';
    throw error;
  }
  return data;
};

export const authService = {
  register: async (data) => {
    const res = await api.post('/auth/register', data);
    return getAuthResponse(res);
  },
  login: async (data) => {
    const res = await api.post('/auth/login', data);
    return getAuthResponse(res);
  },
  getMe: async () => {
    const res = await api.get('/auth/me');
    return res.data;
  },
  logout: async () => {
    const res = await api.post('/auth/logout');
    return res.data;
  },
};
