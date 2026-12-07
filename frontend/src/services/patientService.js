import api from './api';

export const patientService = {
  getAll: async (params = {}) => {
    const res = await api.get('/patients', { params });
    return { data: res.data.patients, total: res.data.total, pages: res.data.pages };
  },
  getById: async (id) => {
    const res = await api.get(`/patients/${id}`);
    return res.data;
  },
  getAudit: async (id) => {
    const res = await api.get(`/patients/${id}/audit`);
    return res.data.auditEntries;
  },
  createVisit: async (id, data) => {
    const res = await api.post(`/patients/${id}/visits`, data);
    return res.data.clinicalVisit;
  },
  getActiveCarePatients: async () => {
    const res = await api.get('/patients/handover');
    return res.data.patients;
  },
  getHandoverStaff: async (patientId) => {
    const res = await api.get('/patients/handover/staff', { params: { patientId } });
    return res.data.staff;
  },
  createHandover: async (patientId, data) => {
    const res = await api.post(`/patients/${patientId}/handovers`, data);
    return res.data.handover;
  },
  create: async (data) => {
    const res = await api.post('/patients', data);
    return res.data.patient;
  },
  update: async (id, data) => {
    const res = await api.put(`/patients/${id}`, data);
    return res.data.patient;
  },
  delete: async (id) => {
    const res = await api.delete(`/patients/${id}`);
    return res.data;
  },
};
