import api from './api';

export const authService = {
  async ensureCsrf() {
    const res = await api.get('/auth/csrf');
    return res.data.data.csrfToken;
  },
  async register(payload) {
    const res = await api.post('/auth/register', payload);
    return res.data.data.user;
  },
  async login(payload) {
    const res = await api.post('/auth/login', payload);
    return res.data.data.user;
  },
  async logout() {
    await api.post('/auth/logout');
  },
  async getMe() {
    const res = await api.get('/auth/me');
    return res.data.data.user;
  },
  async updatePreferences(payload) {
    const res = await api.patch('/auth/preferences', payload);
    return res.data.data.user;
  }
};

