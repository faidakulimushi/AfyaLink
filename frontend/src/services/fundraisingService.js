import api from './api';

const createIdempotencyKey = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
};

export const fundraisingService = {
  getPaymentMethods: async () => {
    const response = await api.get('/fundraising/payment-methods');
    return response.data.methods;
  },
  getCampaigns: async (params = {}) => {
    const response = await api.get('/fundraising/campaigns', { params });
    return response.data;
  },
  getCampaign: async (id) => {
    const response = await api.get(`/fundraising/campaigns/${id}`);
    return response.data.campaign;
  },
  createDonation: async (data) => {
    const response = await api.post('/fundraising/donations', data, {
      headers: { 'Idempotency-Key': createIdempotencyKey() },
    });
    return response.data.donation;
  },
  getDonation: async (reference) => {
    const response = await api.get(`/fundraising/donations/${encodeURIComponent(reference)}`);
    return response.data.donation;
  },
  getMyDonations: async (params = {}) => {
    const response = await api.get('/fundraising/donations/me', { params });
    return response.data;
  },
  getAdminCampaigns: async () => {
    const response = await api.get('/fundraising/admin/campaigns');
    return response.data.campaigns;
  },
  createCampaign: async (data) => {
    const response = await api.post('/fundraising/admin/campaigns', data);
    return response.data.campaign;
  },
  reviewCampaign: async (id, data) => {
    const response = await api.patch(`/fundraising/admin/campaigns/${id}/review`, data);
    return response.data.campaign;
  },
  getAdminDonations: async () => {
    const response = await api.get('/fundraising/admin/donations');
    return response.data;
  },
  getAdminPayouts: async () => {
    const response = await api.get('/fundraising/admin/payouts');
    return response.data;
  },
  getPayoutRecipients: async (campaignId) => {
    const response = await api.get('/fundraising/admin/payout-recipients', {
      params: { campaignId },
    });
    return response.data.recipients;
  },
  verifyPayoutRecipient: async (data) => {
    const response = await api.post('/fundraising/admin/payout-recipients', data);
    return response.data.recipient;
  },
  createPayout: async (data, idempotencyKey) => {
    const response = await api.post('/fundraising/admin/payouts', data, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return response.data;
  },
  getFinancialAudit: async () => {
    const response = await api.get('/fundraising/admin/financial-audit');
    return response.data.entries;
  },
};
