import axios from 'axios';

/**
 * Authoritative API client for TravelIQ
 * Points to the Node.js Express 5 backend server.
 */
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach bearer token if stored
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('traveliq_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  // Get current logged-in user session
  getMe: async () => {
    return api.get('/auth/me');
  },

  // Log in with email & password
  login: async ({ email, password }) => {
    return api.post('/auth/login', { email, password });
  },

  // Verify Two-Factor Authentication OTP / backup code
  verify2FA: async ({ userId, otpCode, challengeToken, deviceId, trustDevice = true }) => {
    return api.post('/auth/verify-2fa', { userId, otpCode, challengeToken, deviceId, trustDevice });
  },

  // Register new user
  register: async ({ name, email, password, phone }) => {
    return api.post('/auth/register', { name, email, password, phone });
  },

  // End active session
  logout: async () => {
    return api.post('/auth/logout');
  },
};

export const travelApi = {
  // Search verified multimodal travel routes (Trains, Flights, Buses, Ferries, Combined)
  searchRoutes: async ({ source, destination, departureDate, transportMode = 'all', passengers = 1 }) => {
    return api.post('/travel/routes/search', {
      source,
      destination,
      departureDate,
      transportMode,
      passengers,
    });
  },

  // Station directory autocomplete / info lookup
  searchStations: async (query) => {
    return api.get('/travel/stations/search', { params: { q: query } });
  },

  // Train number / name lookup
  searchTrains: async (query) => {
    return api.get('/travel/trains/search', { params: { q: query } });
  },

  // Live train running status & timeline
  getLiveTrainStatus: async (trainNumber, { journeyDate, selectedDay } = {}) => {
    return api.get(`/travel/trains/live-status/${encodeURIComponent(trainNumber)}`, {
      params: { journeyDate, selectedDay },
    });
  },

  // Route optimization engine
  optimizeRoute: async (payload) => {
    return api.post('/travel/optimize', payload);
  },

  // Fetch curated multi-modal corridors for Route Explorer
  getCorridors: async (params = {}) => {
    return api.get('/travel/corridors', { params });
  },

  // Check backend service health
  checkHealth: async () => {
    return api.get('/health');
  },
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

  cancelBooking: async (bookingId) =>
    api.put(`/profile/bookings/${encodeURIComponent(bookingId)}/cancel`),

  createPaymentOrder: async (bookingId) =>
    api.post('/payment/order', { booking_id: bookingId }),

  getPaymentStatus: async (bookingId) =>
    api.get(`/payment/status/${encodeURIComponent(bookingId)}`),
};

export default api;
