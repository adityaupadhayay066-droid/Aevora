import axios from 'axios';
import { recordApiTiming } from '../utils/perfMonitor';

/**
 * Authoritative API client for Aveora
 * Points to the Node.js Express 5 backend server.
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? '/api'
    : typeof window !== 'undefined'
    ? window.location.hostname.endsWith('.netlify.app')
      ? 'https://aevora-zz3z.onrender.com/api'
      : `${window.location.protocol}//${window.location.hostname}:5000/api`
    : 'http://localhost:5000/api');
export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveMediaUrl(path) {
  if (!path || typeof path !== 'string') return null;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BACKEND_ORIGIN}${normalized}`;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const ACCESS_TOKEN_KEY = 'traveliq_token';
const REFRESH_TOKEN_KEY = 'traveliq_refresh_token';

/** Persist access and refresh tokens for cross-origin Bearer fallback when third-party cookies are blocked. */
export function persistAuthTokens({ token, accessToken, refreshToken } = {}) {
  try {
    const activeToken = token || accessToken;
    if (activeToken) {
      localStorage.setItem(ACCESS_TOKEN_KEY, activeToken);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch {
    // Ignore storage restrictions
  }
}

/** Remove stored access and refresh tokens. */
export function clearAuthTokens() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

// Attach bearer token if stored & record start timestamp
api.interceptors.request.use((config) => {
  config._perfStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Session expiry callback registered by AuthProvider
let sessionExpiredHandler = null;
let sessionActiveChecker = () => false;
let refreshPromise = null;

export function registerSessionHandlers({ onSessionExpired, isSessionActive }) {
  sessionExpiredHandler = onSessionExpired || null;
  sessionActiveChecker = isSessionActive || (() => false);
}

const AUTH_EXEMPT_PATHS = [
  '/auth/me',
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/verify-2fa',
  '/auth/admin/login',
  '/auth/admin/register',
  '/auth/admin/verify-2fa',
  '/auth/passkey/login-challenge',
  '/auth/passkey/login-verify',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/resend-otp',
];

api.interceptors.response.use(
  (response) => {
    if (response?.config?._perfStart) {
      const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
      recordApiTiming({
        method: response.config.method,
        url: response.config.url,
        status: response.status,
        durationMs: end - response.config._perfStart,
      });
    }
    return response;
  },
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    if (originalRequest?._perfStart) {
      const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
      recordApiTiming({
        method: originalRequest.method,
        url: originalRequest.url,
        status: status || 0,
        durationMs: end - originalRequest._perfStart,
      });
    }
    const requestUrl = String(originalRequest?.url || '');

    const isExempt = AUTH_EXEMPT_PATHS.some((prefix) => requestUrl.includes(prefix));

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isExempt &&
      sessionActiveChecker()
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          const storedRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
          refreshPromise = api
            .post('/auth/refresh', storedRefreshToken ? { refreshToken: storedRefreshToken } : undefined)
            .finally(() => {
              refreshPromise = null;
            });
        }
        const refreshRes = await refreshPromise;
        const newAccessToken = refreshRes?.data?.accessToken;
        const newRefreshToken = refreshRes?.data?.refreshToken;
        if (newAccessToken) {
          persistAuthTokens({ accessToken: newAccessToken, refreshToken: newRefreshToken });
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return api(originalRequest);
      } catch (_refreshErr) {
        clearAuthTokens();
        sessionExpiredHandler?.();
      }
    }

    return Promise.reject(error);
  }
);

export const authApi = {
  // Get current logged-in user session
  getMe: async () => api.get('/auth/me'),

  // Log in with email & password
  login: async ({ email, password, device_id }) =>
    api.post('/auth/login', { email, password, ...(device_id ? { device_id } : {}) }),

  // Verify Two-Factor Authentication OTP / backup code
  verify2FA: async ({ userId, otpCode, challengeToken, deviceId, trustDevice = true }) =>
    api.post('/auth/verify-2fa', { userId, otpCode, challengeToken, deviceId, trustDevice }),

  // Register new user
  register: async ({ name, email, password, phone }) =>
    api.post('/auth/register', { name, email, password, phone }),

  // Rotate refresh token & reissue access cookie/token
  refresh: async () => api.post('/auth/refresh'),

  // Passkey (WebAuthn) passwordless authentication
  passkeyLoginChallenge: async (email) =>
    api.post('/auth/passkey/login-challenge', { email }),

  passkeyLoginVerify: async ({ challengeToken, response, credentialId, deviceId }) =>
    api.post('/auth/passkey/login-verify', { challengeToken, response, credentialId, deviceId }),

  // Password reset & OTP resend flows
  forgotPassword: async (email) => api.post('/auth/forgot-password', { email }),

  verifyResetOtp: async ({ email, otp }) =>
    api.post('/auth/verify-reset-otp', { email, otp }),

  resetPassword: async ({ token, resetToken, email, password, newPassword }) =>
    api.post('/auth/reset-password', {
      ...(token ? { token } : {}),
      ...(resetToken ? { resetToken } : {}),
      ...(email ? { email } : {}),
      ...(newPassword ? { newPassword } : { password }),
    }),

  resendOtp: async ({ userId, challengeToken, purpose }) =>
    api.post('/auth/resend-otp', { userId, challengeToken, purpose }),

  // End active session
  logout: async () => api.post('/auth/logout'),
};

export const travelApi = {
  searchRoutes: async ({ source, destination, departureDate, transportMode = 'all', passengers = 1 }) =>
    api.post('/travel/routes/search', {
      source,
      destination,
      departureDate,
      transportMode,
      passengers,
    }),

  searchStations: async (query) =>
    api.get('/travel/stations/search', { params: { q: query } }),

  searchTrains: async (query) =>
    api.get('/travel/trains/search', { params: { q: query } }),

  getLiveTrainStatus: async (trainNumber, { journeyDate, selectedDay } = {}) =>
    api.get(`/travel/trains/live-status/${encodeURIComponent(trainNumber)}`, {
      params: { journeyDate, selectedDay },
    }),

  optimizeRoute: async (payload) => api.post('/travel/optimize', payload),

  getCorridors: async (params = {}) => api.get('/travel/corridors', { params }),

  getBudgetSuggestions: async ({ destination, days = 3, guests = 2 } = {}) =>
    api.get('/travel/budget-suggestions', { params: { destination, days, guests } }),

  checkHealth: async () => api.get('/health'),
};

export const transportApi = {
  search: async (params) => (await api.get('/transport/search', { params })).data,
  getCities: async (q = '') => (await api.get('/transport/cities', { params: { q } })).data,
  getRoutes: async () => (await api.get('/transport/routes')).data,
  getServiceById: async (serviceId) =>
    (await api.get(`/transport/services/${encodeURIComponent(serviceId)}`)).data,
  getOperators: async () => (await api.get('/transport/operators')).data,
  getFilters: async () => (await api.get('/transport/filters')).data,
  createBooking: async (payload) => (await api.post('/transport/bookings', payload)).data,
  getBookings: async () => (await api.get('/transport/bookings')).data,
  payBookingWithWallet: async (bookingId) =>
    (await api.post(`/transport/bookings/${encodeURIComponent(bookingId)}/pay-wallet`)).data,
  confirmBookingPayment: async (bookingId, payment_reference) =>
    (await api.post(`/transport/bookings/${encodeURIComponent(bookingId)}/confirm-payment`, { payment_reference })).data,
  cancelBooking: async (bookingId) =>
    (await api.post(`/transport/bookings/${encodeURIComponent(bookingId)}/cancel`)).data,
};

export const aiApi = {
  predictDelay: async (payload) => api.post('/ai/predict-delay', payload),
  predictFare: async (payload) => api.post('/ai/predict-fare', payload),
  predictCrowd: async (payload) => api.post('/ai/predict-crowd', payload),
  predictOccupancy: async (payload) => api.post('/ai/predict-occupancy', payload),
  recommendRoute: async (payload) => api.post('/ai/recommend-route', payload),
};

export const bookingApi = {
  getBookings: async ({ page = 1, limit = 20 } = {}) =>
    api.get('/profile/bookings', { params: { page, limit } }),

  createBooking: async (payload, idempotencyKey) =>
    api.post('/profile/bookings', payload, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    }),

  sendBookingOtp: async (bookingId) =>
    api.post('/booking/send-otp', { bookingId }),

  verifyBookingOtp: async (bookingId, otp) =>
    api.post('/booking/verify-otp', { bookingId, otp }),

  cancelBooking: async (bookingId) =>
    api.put(`/profile/bookings/${encodeURIComponent(bookingId)}/cancel`),

  createPaymentOrder: async (bookingId) =>
    api.post('/payment/order', { booking_id: bookingId }),

  createTransaction: async (payload) =>
    api.post('/payment/transaction', payload),

  getTransactions: async () =>
    api.get('/payment/transactions'),

  getPaymentStatus: async (bookingId) =>
    api.get(`/payment/status/${encodeURIComponent(bookingId)}`),

  processRefund: async (payload) =>
    api.post('/payment/refund', payload),

  getTicketPdf: async (bookingId) =>
    api.get(`/payment/ticket/${encodeURIComponent(bookingId)}/pdf`, { responseType: 'blob' }),
  resendTicketEmail: async (bookingId) =>
    api.post(`/payment/ticket/${encodeURIComponent(bookingId)}/resend`),

  getTicketHtml: async (bookingId) =>
    api.get(`/payment/ticket/${encodeURIComponent(bookingId)}/html`),
};

export const mockPaymentApi = {
  createSession: async ({
    booking_id,
    hotel_reservation_id,
    transport_booking_id,
    payment_method,
    idempotency_key,
  }) =>
    api.post(
      '/payments/mock/create',
      { booking_id, hotel_reservation_id, transport_booking_id, payment_method, idempotency_key },
      { headers: idempotency_key ? { 'Idempotency-Key': idempotency_key } : undefined }
    ),
  getStatus: async (paymentId) =>
    api.get(`/payments/mock/${encodeURIComponent(paymentId)}/status`),
  initiateAuth: async (paymentId, payload) =>
    api.post(`/payments/mock/${encodeURIComponent(paymentId)}/auth/initiate`, payload),
  resendAuth: async (paymentId) =>
    api.post(`/payments/mock/${encodeURIComponent(paymentId)}/auth/resend`),
  verifyAuth: async (paymentId, payload) =>
    api.post(`/payments/mock/${encodeURIComponent(paymentId)}/auth/verify`, payload),
  simulate: async (paymentId, payload) =>
    api.post(`/payments/mock/${encodeURIComponent(paymentId)}/simulate`, payload),
  downloadReceiptPdf: async (paymentId) =>
    api.get(`/payments/${encodeURIComponent(paymentId)}/receipt`, { responseType: 'blob' }),
  getReservationPayment: async (reservationId) =>
    api.get(`/reservations/${encodeURIComponent(reservationId)}/payment`),
};

export const destinationsApi = {
  getAll: async () => api.get('/destinations'),
};

export const walletApi = {
  getWallet: async () => api.get('/wallet'),
  createTopUpOrder: async ({ amount, method = 'UPI', simulated = true }) =>
    api.post('/wallet/topup/order', { amount, method, simulated }),
  initiateTopUpAuth: async (payload) =>
    api.post('/wallet/topup/auth/initiate', payload),
  resendTopUpAuth: async (payload) =>
    api.post('/wallet/topup/auth/resend', payload),
  verifyTopUpAuth: async (payload) =>
    api.post('/wallet/topup/auth/verify', payload),
  simulateTopUpOutcome: async (payload) =>
    api.post('/wallet/topup/simulate', payload),
  verifyTopUpOrder: async (payload) =>
    api.post('/wallet/topup/verify', payload),
  pay: async ({ amount, description }) =>
    api.post('/wallet/pay', { amount, description }),
  toggleStatus: async (status) =>
    api.put('/wallet/status', status ? { status } : {}),
  exportStatement: async () =>
    api.get('/wallet/statement', { responseType: 'blob' }),
  payBooking: async ({ booking_id, hotel_reservation_id }) =>
    api.post('/wallet/pay-booking', { booking_id, hotel_reservation_id }),
  refundBooking: async ({ booking_id }) =>
    api.post('/wallet/refund-booking', { booking_id }),
};

export default api;
