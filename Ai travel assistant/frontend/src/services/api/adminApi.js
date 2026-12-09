import api from '../api';

/**
 * Verified Administrator API adapter mapped strictly to:
 * - backend/routes/adminRoutes.js (adminProtect + requireAdminRole)
 * - backend/routes/sosRoutes.js (GET /api/sos/alerts, adminProtect)
 * - backend/routes/ragRoutes.js (GET /api/rag/stats, /documents, /rebuild, adminProtect)
 * - backend/routes/n8nRoutes.js (GET /api/n8n/status, POST /api/n8n/test, adminProtect)
 * - backend/routes/aiRoutes.js (GET /api/ai/model-metrics, protect)
 * - backend/routes/securityRoutes.js (GET /api/security/anti-scraping/stats, adminProtect)
 */
export const adminApi = {
  // Phase 1: Overview & Telemetry
  getSystemHealth: async () => (await api.get('/admin/system-health')).data,
  getAnalytics: async () => (await api.get('/admin/analytics')).data,
  getAiModelMetrics: async () => (await api.get('/ai/model-metrics')).data,
  getRagStats: async () => (await api.get('/rag/stats')).data,
  getN8nStatus: async () => (await api.get('/n8n/status')).data,

  // Phase 2: Users, Bookings & Corridors
  getUsers: async (params = { page: 1, limit: 15 }) =>
    (await api.get('/admin/users', { params })).data,
  getUserById: async (id) => (await api.get(`/admin/users/${encodeURIComponent(id)}`)).data,
  getUserActivity: async (id) => (await api.get(`/admin/users/${encodeURIComponent(id)}/activity`)).data,
  updateUser: async (id, payload) =>
    (await api.put(`/admin/users/${encodeURIComponent(id)}`, payload)).data,
  deleteUser: async (id) => (await api.delete(`/admin/users/${encodeURIComponent(id)}`)).data,
  resetUserPassword: async (id, newPassword) =>
    (await api.post(`/admin/users/${encodeURIComponent(id)}/reset-password`, { newPassword })).data,
  bulkUpdateUsers: async (payload) =>
    (await api.post('/admin/users/bulk', payload)).data,
  getAdmins: async () => (await api.get('/admin/admins')).data,
  updateAdminRole: async (id, admin_role) =>
    (await api.put(`/admin/admins/${encodeURIComponent(id)}/role`, { admin_role })).data,

  getBookings: async (params = { page: 1, limit: 15 }) =>
    (await api.get('/admin/bookings', { params })).data,
  createBooking: async (payload) => (await api.post('/admin/bookings', payload)).data,
  updateBooking: async (id, payload) =>
    (await api.put(`/admin/bookings/${encodeURIComponent(id)}`, payload)).data,
  getRevenueAnalytics: async () => (await api.get('/admin/revenue-analytics')).data,
  getCoupons: async () => (await api.get('/admin/coupons')).data,
  createCoupon: async (payload) => (await api.post('/admin/coupons', payload)).data,
  updateCoupon: async (id, payload) =>
    (await api.put(`/admin/coupons/${encodeURIComponent(id)}`, payload)).data,
  deleteCoupon: async (id) => (await api.delete(`/admin/coupons/${encodeURIComponent(id)}`)).data,

  getTrains: async (params = { page: 1, limit: 25 }) =>
    (await api.get('/admin/trains', { params })).data,
  getTrainDetails: async (trainNumber) =>
    (await api.get(`/admin/trains/${encodeURIComponent(trainNumber)}`)).data,
  createTrain: async (payload) => (await api.post('/admin/trains', payload)).data,
  deleteTrain: async (trainNumber) =>
    (await api.delete(`/admin/trains/${encodeURIComponent(trainNumber)}`)).data,
  updateLiveTrainStatus: async (payload) =>
    (await api.post('/admin/trains/live-status', payload)).data,
  getStations: async (params = { page: 1, limit: 25 }) =>
    (await api.get('/admin/stations', { params })).data,
  createStation: async (payload) => (await api.post('/admin/stations', payload)).data,
  updateStation: async (stationCode, payload) =>
    (await api.put(`/admin/stations/${encodeURIComponent(stationCode)}`, payload)).data,
  deleteStation: async (stationCode) =>
    (await api.delete(`/admin/stations/${encodeURIComponent(stationCode)}`)).data,
  getDestinations: async () => (await api.get('/admin/destinations')).data,
  createDestination: async (payload) => (await api.post('/admin/destinations', payload)).data,
  updateDestination: async (id, payload) =>
    (await api.put(`/admin/destinations/${encodeURIComponent(id)}`, payload)).data,
  deleteDestination: async (id) =>
    (await api.delete(`/admin/destinations/${encodeURIComponent(id)}`)).data,
  uploadDataset: async (formData) =>
    (
      await api.post('/admin/upload-dataset', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data,
  getSourcesHealth: async () => (await api.get('/travel/sources/health')).data,

  // Phase 3: AI Ops, SOS, Security, Announcements & Support
  getRagDocuments: async () => (await api.get('/rag/documents')).data,
  rebuildRagIndex: async () => (await api.post('/rag/rebuild')).data,
  retrainMlModels: async () => (await api.post('/admin/ml/retrain')).data,
  testN8nWebhook: async (type = 'all') => (await api.post('/n8n/test', { type })).data,
  getSecurityAlerts: async () => (await api.get('/admin/security-alerts')).data,
  resolveSecurityAlert: async (id) =>
    (await api.put(`/admin/security-alerts/${encodeURIComponent(id)}/resolve`)).data,
  getAdminSecuritySettings: async () => (await api.get('/admin/security/settings')).data,
  updateAdminSecuritySettings: async (payload) =>
    (await api.post('/admin/security/settings', payload)).data,
  getSosAlerts: async () => (await api.get('/sos/alerts')).data,
  getSessions: async () => (await api.get('/admin/sessions')).data,
  revokeSession: async (sessionId) =>
    (await api.delete(`/admin/sessions/${encodeURIComponent(sessionId)}`)).data,
  getLoginHistory: async () => (await api.get('/admin/login-history')).data,
  getAuditLogs: async (params = { page: 1, limit: 25 }) =>
    (await api.get('/admin/audit-logs', { params })).data,
  getAntiScrapingStats: async () => (await api.get('/security/anti-scraping/stats')).data,
  unblockScrapingIp: async (ip) =>
    (await api.post('/security/anti-scraping/unblock', { ip })).data,
  getAnnouncements: async () => (await api.get('/admin/announcements')).data,
  createAnnouncement: async (payload) => (await api.post('/admin/announcements', payload)).data,
  toggleAnnouncement: async (id) =>
    (await api.put(`/admin/announcements/${encodeURIComponent(id)}/toggle`)).data,
  deleteAnnouncement: async (id) =>
    (await api.delete(`/admin/announcements/${encodeURIComponent(id)}`)).data,
  exportReport: async (type = 'bookings') =>
    (await api.get(`/admin/export/${encodeURIComponent(type)}`, { responseType: 'blob' })).data,
  getTickets: async (params = {}) => (await api.get('/admin/tickets', { params })).data,
  getTicketDetails: async (id) => (await api.get(`/support/${encodeURIComponent(id)}`)).data,
  replyToTicket: async (ticketId, payload) =>
    (await api.put(`/admin/tickets/${encodeURIComponent(ticketId)}`, payload)).data,
  updateTicketStatus: async (ticketId, payload) =>
    (await api.put(`/support/admin/${encodeURIComponent(ticketId)}`, payload)).data,
  postTicketMessage: async (id, message) =>
    (await api.post(`/support/${encodeURIComponent(id)}/reply`, { message })).data,
  downloadTicketAttachment: async (identifier) =>
    (
      await api.get(`/support/attachment/${encodeURIComponent(identifier)}`, {
        responseType: 'blob',
      })
    ).data,
};

export default adminApi;
