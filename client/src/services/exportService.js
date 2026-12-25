import api from './api';

function triggerBrowserDownload(blob, fallbackName, headers) {
  const disposition = headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match ? match[1] : fallbackName;

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
  return fileName;
}

export const exportService = {
  async exportCsv(payload) {
    const res = await api.post('/export/csv', payload, { responseType: 'blob' });
    return triggerBrowserDownload(res.data, 'leadscout-leads.csv', res.headers);
  },
  async exportExcel(payload) {
    const res = await api.post('/export/excel', payload, { responseType: 'blob' });
    return triggerBrowserDownload(res.data, 'leadscout-leads.xlsx', res.headers);
  },
  async getHistory(params = {}) {
    const res = await api.get('/export/history', { params });
    return res.data.data;
  }
};
