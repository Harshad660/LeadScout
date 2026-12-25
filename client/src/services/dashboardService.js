import api from './api';

export const dashboardService = {
  async getStats() {
    const res = await api.get('/dashboard/stats');
    return res.data.data;
  },
  async getProviders() {
    const res = await api.get('/settings/providers');
    return res.data.data.providers;
  }
};

