import api from '../api';

/**
 * Verified Administrator API adapter mapped strictly to:
 * - backend/routes/adminRoutes.js (protected by adminProtect + requireAdminRole)
 * - backend/routes/sosRoutes.js (GET /api/sos/alerts, protected by adminProtect)
 */
export const adminApi = {
  getSystemHealth: async () => (await api.get('/admin/system-health')).data,
  getAnalytics: async () => (await api.get('/admin/analytics')).data,
  getUsers: async (params = { page: 1, limit: 15 }) =>
    (await api.get('/admin/users', { params })).data,
  getBookings: async (params = { page: 1, limit: 15 }) =>
    (await api.get('/admin/bookings', { params })).data,
  getCoupons: async () => (await api.get('/admin/coupons')).data,
  createCoupon: async (payload) => (await api.post('/admin/coupons', payload)).data,
  deleteCoupon: async (id) => (await api.delete(`/admin/coupons/${encodeURIComponent(id)}`)).data,
  getSecurityAlerts: async () => (await api.get('/admin/security-alerts')).data,
  resolveSecurityAlert: async (id) =>
    (await api.put(`/admin/security-alerts/${encodeURIComponent(id)}/resolve`)).data,
  getSosAlerts: async () => (await api.get('/sos/alerts')).data,
  getTickets: async (params = {}) => (await api.get('/admin/tickets', { params })).data,
  getSessions: async () => (await api.get('/admin/sessions')).data,
  getAuditLogs: async (params = { page: 1, limit: 20 }) =>
    (await api.get('/admin/audit-logs', { params })).data,
};

export default adminApi;
