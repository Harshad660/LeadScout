import api from './api';

export const leadService = {
  async listLeads(params = {}) {
    const res = await api.get('/leads', { params });
    return res.data.data;
  },
  async getLead(id) {
    const res = await api.get(`/leads/${id}`);
    return res.data.data.lead;
  },
  async updateLead(id, payload) {
    const res = await api.patch(`/leads/${id}`, payload);
    return res.data.data.lead;
  },
  async deleteLead(id) {
    await api.delete(`/leads/${id}`);
  },
  async bulkDelete(ids) {
    const res = await api.post('/leads/bulk-delete', { ids });
    return res.data.data;
  },
  async deleteAll() {
    const res = await api.delete('/leads/all');
    return res.data.data;
  },
  async enrichLead(id) {
    const res = await api.post(`/leads/${id}/enrich`);
    return res.data.data;
  },
  async toggleSave(id, notes) {
    const res = await api.post(`/leads/${id}/save`, notes !== undefined ? { notes } : {});
    return res.data.data;
  }
};

