import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

export const fetchIncidents = (filters) => API.get('/incidents', { params: filters });
export const createIncident = (data) => API.post('/incidents', data);
export const triggerWebhookAlert = (preset) => API.post('/webhooks/alert', preset);
export const analyzeIncidentWithAI = (id) => API.post(`/incidents/${id}/analyze`);
export const updateIncidentStatus = (id, status) => API.patch(`/incidents/${id}`, { status });
export const deleteIncident = (id) => API.delete(`/incidents/${id}`);
