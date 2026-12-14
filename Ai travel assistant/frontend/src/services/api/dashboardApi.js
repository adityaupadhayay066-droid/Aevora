import api, { BACKEND_ORIGIN } from '../api';

/**
 * Authoritative Capability & Endpoint Registry for the Aveora Auth Suite and Traveler Dashboard.
 * Grounded directly against backend/routes/*.js and backend/controllers/*.js.
 */
export const DASHBOARD_CAPABILITIES = {
  // Authentication Suite
  register: { configured: true, method: 'POST', endpoint: '/api/auth/register' },
  login: { configured: true, method: 'POST', endpoint: '/api/auth/login' },
  verify2FA: { configured: true, method: 'POST', endpoint: '/api/auth/verify-2fa' },
  passkeyChallenge: { configured: true, method: 'POST', endpoint: '/api/auth/passkey/login-challenge' },
  passkeyVerify: { configured: true, method: 'POST', endpoint: '/api/auth/passkey/login-verify' },
  refreshSession: { configured: true, method: 'POST', endpoint: '/api/auth/refresh' },
  forgotPassword: {
    configured: true,
    method: 'POST',
    endpoint: '/api/auth/forgot-password',
    resetEndpoint: '/api/auth/reset-password',
  },
  standaloneOtpSend: {
    configured: true,
    method: 'POST',
    endpoint: '/api/auth/resend-otp',
    reason: 'Issues a fresh challengeToken-scoped 2FA OTP via authController.resendOtp.',
  },

  // Traveler Dashboard (01 - 19)
  profile: { configured: true, endpoint: '/api/profile' },
  bookings: { configured: true, endpoint: '/api/profile/bookings' },
  bookingSingleFetch: {
    configured: false,
    endpoint: '/api/profile/bookings/:id',
    reason: 'Single booking GET is resolved client-side from GET /api/profile/bookings + GET /api/payment/status/:bookingId.',
  },
  liveTracking: { configured: true, endpoint: '/api/travel/trains/live-status/:trainNumber' },
  trips: { configured: true, endpoint: '/api/profile/trips' },
  favorites: { configured: true, endpoint: '/api/users/favorites' },
  hotels: { configured: true, endpoint: '/api/hotels/*' },
  food: { configured: true, endpoint: '/api/food/discover' },
  carbon: { configured: true, endpoint: '/api/carbon/*' },
  aiTravelHistory: {
    configured: true,
    endpoint: '/api/travel/history',
    chatHistoryEndpoint: '/api/chatbot/history',
    serverChatHistoryConfigured: true,
    reason: 'Trip records come from GET /api/travel/history and assistant logs come from GET /api/chatbot/history.',
  },
  notifications: {
    configured: true,
    endpoint: '/api/users/notifications',
    markReadEndpointConfigured: true,
    reason: 'Backed by MySQL SecurityAlert, Announcement, and Pending Booking feeds with read acknowledgment.',
  },
  payments: {
    configured: true,
    endpoint: '/api/payment/transactions',
    ledgerListConfigured: true,
    reason: 'Backed by GET /api/payment/transactions & /api/payment/status/:bookingId.',
  },
  couponsAndRewards: {
    configured: true,
    rewardsEndpoint: '/api/users/rewards',
    couponsFeedConfigured: true,
    reason: 'Backed by GET /api/users/rewards and active GET /api/users/coupons feed.',
  },
  security: { configured: true, endpoint: '/api/security/settings' },
  sessions: { configured: true, endpoint: '/api/security/active-sessions' },
  activity: { configured: true, endpoint: '/api/activity' },
  support: { configured: true, endpoint: '/api/support' },
  sos: { configured: true, endpoint: '/api/security/sos' },
};

export const dashboardApi = {
  // 01 & 14. Profile & Overview
  getProfile: async () => (await api.get('/profile')).data,
  updateProfile: async (payload) => (await api.put('/profile', payload)).data,
  uploadAvatar: async (formData) =>
    (
      await api.post('/profile/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data,
  removeAvatar: async () => (await api.delete('/profile/avatar')).data,
  changePassword: async ({ currentPassword, newPassword }) =>
    (await api.put('/profile/password', { currentPassword, newPassword })).data,
  updateTheme: async () => (await api.put('/profile/theme')).data,
  deactivateAccount: async (password) =>
    (await api.post('/profile/deactivate', { password })).data,
  deleteAccount: async (password) =>
    (await api.delete('/profile', { data: { password } })).data,

  // 02 & 03. Bookings & Payments
  getBookings: async (params = { page: 1, limit: 50 }) =>
    (await api.get('/profile/bookings', { params })).data,
  createBooking: async (payload, idempotencyKey) =>
    (
      await api.post('/profile/bookings', payload, {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      })
    ).data,
  cancelBooking: async (bookingId) =>
    (await api.put(`/profile/bookings/${encodeURIComponent(bookingId)}/cancel`)).data,
  getPaymentStatus: async (bookingId) =>
    (await api.get(`/payment/status/${encodeURIComponent(bookingId)}`)).data,
  createPaymentOrder: async (bookingId) =>
    (await api.post('/payment/order', { booking_id: bookingId })).data,
  createPaymentTransaction: async (payload) =>
    (await api.post('/payment/transaction', payload)).data,
  getTransactions: async () => (await api.get('/payment/transactions')).data,
  downloadTicketPdf: async (bookingId) =>
    (await api.get(`/payment/ticket/${encodeURIComponent(bookingId)}/pdf`, { responseType: 'blob' })).data,
  fetchTicketHtml: async (bookingId) =>
    (await api.get(`/payment/ticket/${encodeURIComponent(bookingId)}/html`)).data,
  requestRefund: async (payload) => (await api.post('/payment/refund', payload)).data,
  getTicketReceiptUrl: (bookingId, format = 'pdf') =>
    `${BACKEND_ORIGIN}/api/payment/ticket/${encodeURIComponent(bookingId)}/${
      format === 'html' ? 'html' : 'pdf'
    }`,

  // 04. Public Destinations (MySQL-Backed)
  getDestinations: async (params = {}) => (await api.get('/destinations', { params })).data,
  getDestinationById: async (idOrSlug) =>
    (await api.get(`/destinations/${encodeURIComponent(idOrSlug)}`)).data,

  // 04b. Live Tracking
  searchTrains: async (q) => (await api.get('/travel/trains/search', { params: { q } })).data,
  searchStations: async (q) => (await api.get('/travel/stations/search', { params: { q } })).data,
  getLiveTrainStatus: async (trainNumber, params = {}) =>
    (
      await api.get(`/travel/trains/live-status/${encodeURIComponent(trainNumber)}`, {
        params,
      })
    ).data,

  // 05. Trips & 10. AI History
  getTrips: async (params = { page: 1, limit: 50 }) =>
    (await api.get('/profile/trips', { params })).data,
  getTravelHistory: async () => (await api.get('/travel/history')).data,
  getUserAnalytics: async () => (await api.get('/travel/analytics')).data,
  getMemoryProfile: async () => (await api.get('/ai/memory/profile')).data,
  updateMemoryProfile: async (payload) => (await api.post('/ai/memory/update', payload)).data,

  // 06. Saved Destinations (Favorites)
  getFavorites: async () => (await api.get('/users/favorites')).data,
  createFavorite: async ({ source_code, dest_code, source_name, dest_name }) =>
    (
      await api.post('/users/favorites', {
        source_code,
        dest_code,
        source_name,
        dest_name,
      })
    ).data,
  deleteFavorite: async (id) =>
    (await api.delete(`/users/favorites/${encodeURIComponent(id)}`)).data,

  // 07. Hotels & Reservations
  getHotelCities: async () => (await api.get('/hotels/cities')).data,
  searchHotels: async (params) => (await api.get('/hotels/search', { params })).data,
  reserveHotel: async (payload) => (await api.post('/hotels/reserve', payload)).data,
  getHotelReservations: async (params = { page: 1, limit: 20 }) =>
    (await api.get('/hotels/reservations', { params })).data,
  getHotelReservationById: async (id) =>
    (await api.get(`/hotels/reservations/${encodeURIComponent(id)}`)).data,
  cancelHotelReservation: async (id, reason) =>
    (await api.post(`/hotels/reservations/${encodeURIComponent(id)}/cancel`, { reason })).data,

  // 08. Food Recommendations
  discoverFood: async (params) => (await api.get('/food/discover', { params })).data,
  getRestaurantDetails: async (id) =>
    (await api.get(`/food/restaurant/${encodeURIComponent(id)}`)).data,

  // 09. Carbon Footprint
  getCarbonSummary: async () => (await api.get('/carbon/summary')).data,
  getTripCarbonEmission: async (tripId) =>
    (await api.get(`/carbon/trip/${encodeURIComponent(tripId)}`)).data,

  // 11. Notifications & 13. Rewards
  getNotifications: async () => (await api.get('/users/notifications')).data,
  markNotificationRead: async (id) =>
    (await api.put(`/users/notifications/${encodeURIComponent(id)}/read`)).data,
  getCoupons: async () => (await api.get('/users/coupons')).data,
  getRewards: async () => (await api.get('/users/rewards')).data,
  getChatHistory: async () => (await api.get('/chatbot/history')).data,
  deleteChatHistory: async (id) =>
    (await api.delete(`/chatbot/history/${encodeURIComponent(id)}`)).data,
  getWeather: async (stationCode) =>
    (await api.get('/users/weather', { params: { stationCode } })).data,

  // 15. Security Settings & Alerts
  getSecuritySettings: async () => (await api.get('/security/settings')).data,
  toggle2FA: async () => (await api.post('/security/2fa/toggle')).data,
  updateRecoveryOptions: async (payload) => (await api.post('/security/recovery', payload)).data,
  generateBackupCodes: async () => (await api.post('/security/recovery/backup-codes')).data,
  getSecurityAlerts: async () => (await api.get('/security/alerts')).data,
  resolveSecurityAlert: async (alertId) =>
    (await api.post(`/security/alerts/${encodeURIComponent(alertId)}/resolve`)).data,
  getPasskeyRegisterChallenge: async () =>
    (await api.get('/security/passkey/register-challenge')).data,
  verifyPasskeyRegister: async ({ challengeToken, response }) =>
    (await api.post('/security/passkey/register-verify', { challengeToken, response })).data,
  removePasskeys: async () => (await api.delete('/security/passkey')).data,

  // 16. Devices & Sessions
  getActiveSessions: async () => (await api.get('/security/active-sessions')).data,
  revokeSession: async (sessionId) =>
    (await api.delete(`/security/sessions/${encodeURIComponent(sessionId)}`)).data,
  revokeOtherSessions: async () => (await api.delete('/devices')).data,
  getTrustedDevices: async () => (await api.get('/security/trusted-devices')).data,
  markDeviceTrusted: async (deviceId) =>
    (await api.post('/security/trusted-devices', { deviceId })).data,
  removeTrustedDevice: async (deviceId) =>
    (await api.delete(`/security/trusted-devices/${encodeURIComponent(deviceId)}`)).data,

  // 17. Activity & Login History
  getActivityLogs: async (params = { limit: 30, offset: 0 }) =>
    (await api.get('/activity', { params })).data,
  getLoginHistory: async () => (await api.get('/security/login-history')).data,

  // 18. Help & Support
  getSupportTickets: async () => (await api.get('/support')).data,
  createSupportTicket: async (formData) =>
    (
      await api.post('/support', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data,
  getTicketDetails: async (id) =>
    (await api.get(`/support/${encodeURIComponent(id)}`)).data,
  replyToTicket: async (id, message) =>
    (await api.post(`/support/${encodeURIComponent(id)}/reply`, { message })).data,
  downloadSupportAttachment: async (identifier) =>
    (
      await api.get(`/support/attachment/${encodeURIComponent(identifier)}`, {
        responseType: 'blob',
      })
    ).data,

  // 19. Emergency SOS
  triggerSOS: async (payload) => (await api.post('/security/sos', payload)).data,
  triggerQuickSOS: async (location) => (await api.post('/sos/trigger', { location })).data,
  getSosHistory: async () => (await api.get('/sos/history')).data,
};

export default dashboardApi;
