import api from './api';

export const searchService = {
  async startSearch(payload) {
    const res = await api.post('/search', payload);
    return res.data.data.job;
  },
  async getJobStatus(jobId) {
    const res = await api.get(`/search/${jobId}/status`);
    return res.data.data.job;
  },
  async cancelSearch(jobId) {
    const res = await api.post(`/search/${jobId}/cancel`);
    return res.data.data.job;
  },
  async getHistory(params = {}) {
    const res = await api.get('/search/history', { params });
    return res.data.data;
  },
  async getCategories() {
    const res = await api.get('/search/categories');
    return res.data.data.categories;
  }
};

