import api from '../api';

/**
 * Authoritative API capability registry mapped directly to verified Express 5
 * routes (`backend/routes/*.js`) and FastAPI endpoints (`ai-services/main.py`).
 *
 * auth levels:
 * - 'public': no token needed
 * - 'optionalAuth': works anonymously or attaches req.user when signed in
 * - 'auth': requires valid user JWT (`protect` middleware)
 * - 'admin': requires administrator session (`adminProtect` middleware)
 */
export const AI_STUDIO_CAPABILITIES = {
  health: { endpoint: '/api/health', auth: 'public', streaming: false },
  sourcesHealth: { endpoint: '/api/travel/sources/health', auth: 'public', streaming: false },
  chatbot: {
    endpoint: '/api/chatbot/message',
    questionsEndpoint: '/api/chatbot/questions',
    auth: 'optionalAuth',
    streaming: false,
    returnsCitations: false,
    notes: 'Returns single JSON response ({ response, confidence }) and supports authenticated /api/chatbot/history CRUD.',
  },
  copilot: {
    endpoint: '/api/ai/copilot/query',
    auth: 'auth',
    notes: 'Requires authenticated user session.',
  },
  travel: {
    searchRoutes: '/api/travel/routes/search',
    searchStations: '/api/travel/stations/search',
    searchTrains: '/api/travel/trains/search',
    liveStatus: '/api/travel/trains/live-status/:trainNumber',
    optimize: '/api/travel/optimize',
    history: '/api/travel/history',
    saveTrip: '/api/travel/save-trip',
    auth: 'auth',
  },
  predictions: {
    delay: '/api/ai/predict-delay',
    fare: '/api/ai/predict-fare',
    crowd: '/api/ai/predict-crowd',
    occupancy: '/api/ai/predict-occupancy',
    metrics: '/api/ai/model-metrics',
    auth: 'auth',
    notes: 'All /api/ai prediction endpoints require authentication (`protect` middleware).',
  },
  rag: {
    query: '/api/rag/query',
    stats: '/api/rag/stats',
    documents: '/api/rag/documents',
    upload: '/api/rag/upload',
    auth: 'optionalAuth',
    adminAuthForDocs: 'admin',
    notes: 'Query is open (`optionalProtect`); stats, document listing, upload, delete, and rebuild require admin role.',
  },
  agents: {
    simulate: '/api/agents/simulate',
    auth: 'auth',
    notes: 'Executes the 8-agent simulation pipeline (Route, Booking, Food, Budget, Weather, Safety, Carbon, Hotel).',
  },
  voice: {
    listen: '/api/voice/listen',
    respond: '/api/voice/respond',
    auth: 'optionalAuth',
    supportedLanguages: [
      { code: 'en', label: 'English' },
      { code: 'hi', label: 'Hindi (हिन्दी)' },
    ],
    notes: 'Supports English (en) and Hindi (hi). Uses browser Web Speech API for mic/TTS with text fallback.',
  },
  graph: {
    data: '/api/graph/data',
    auth: 'auth',
    notes: 'Returns station, city, train, booking, and user nodes/links for authenticated sessions.',
  },
  automation: {
    status: '/api/n8n/status',
    test: '/api/n8n/test',
    auth: 'admin',
    notes: 'Admin-only diagnostics. Inbound webhooks require server-side N8N_WEBHOOK_SECRET.',
  },
  personal: {
    trips: '/api/travel/history',
    favorites: '/api/users/favorites',
    memoryGet: '/api/ai/memory/profile',
    memoryUpdate: '/api/ai/memory/update',
    auth: 'auth',
    notes: 'Saved trips, favorites (with delete), and AI memory profile require user authentication.',
  },
};

export const aiStudioApi = {
  // ─── Service Health ───
  getHealth: async () => (await api.get('/health')).data,
  getSourcesHealth: async () => (await api.get('/travel/sources/health')).data,

  // ─── Chatbot Assistant ───
  sendChatMessage: async (message) => (await api.post('/chatbot/message', { message })).data,
  getCommonQuestions: async () => (await api.get('/chatbot/questions')).data,
  getChatHistory: async () => (await api.get('/chatbot/history')).data,
  clearChatHistory: async () => (await api.delete('/chatbot/history')).data,
  deleteChatHistory: async (id) =>
    (await api.delete(`/chatbot/history/${encodeURIComponent(id)}`)).data,

  // ─── Copilot & Trip Planning ───
  queryCopilot: async (query) => (await api.post('/ai/copilot/query', { query })).data,
  generateGeminiItinerary: async (payload) =>
    (await api.post('/ai/gemini-itinerary', payload)).data,
  recommendRoute: async (payload) => (await api.post('/ai/recommend-route', payload)).data,
  recommendFood: async (payload) => (await api.post('/ai/recommend-food', payload)).data,
  optimizeRoute: async (payload) => (await api.post('/travel/optimize', payload)).data,

  // ─── Travel & Station Intelligence ───
  searchRoutes: async (payload) => (await api.post('/travel/routes/search', payload)).data,
  searchStations: async (q) => (await api.get('/travel/stations/search', { params: { q } })).data,
  searchTrains: async (q) => (await api.get('/travel/trains/search', { params: { q } })).data,
  getLiveTrainStatus: async (trainNumber, params = {}) =>
    (await api.get(`/travel/trains/live-status/${encodeURIComponent(trainNumber)}`, { params })).data,

  // ─── Predictive Intelligence (/api/ai/*) ───
  predictDelay: async (payload) => (await api.post('/ai/predict-delay', payload)).data,
  predictFare: async (payload) => (await api.post('/ai/predict-fare', payload)).data,
  predictCrowd: async (payload) => (await api.post('/ai/predict-crowd', payload)).data,
  predictOccupancy: async (payload) => (await api.post('/ai/predict-occupancy', payload)).data,
  predictBehavior: async (payload = {}) => (await api.post('/ai/predict-behavior', payload)).data,
  retrainModels: async () => (await api.post('/ai/retrain')).data,
  getModelMetrics: async () => (await api.get('/ai/model-metrics')).data,

  // ─── RAG Knowledge Explorer ───
  queryRag: async (query) => (await api.post('/rag/query', { query })).data,
  getRagStats: async () => (await api.get('/rag/stats')).data,
  getRagDocuments: async () => (await api.get('/rag/documents')).data,
  uploadRagDocument: async (formData) =>
    (await api.post('/rag/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } })).data,
  deleteRagDocument: async (id) => (await api.delete(`/rag/documents/${encodeURIComponent(id)}`)).data,
  rebuildRagIndex: async () => (await api.post('/rag/rebuild')).data,

  // ─── AI Agents ───
  simulateAgents: async (payload) => (await api.post('/agents/simulate', payload)).data,

  // ─── Voice Studio ───
  listenVoice: async (transcript) => (await api.post('/voice/listen', { transcript })).data,
  respondVoice: async ({ text, language = 'en' }) =>
    (await api.post('/voice/respond', { text, language })).data,

  // ─── Knowledge Graph ───
  getGraphData: async () => (await api.get('/graph/data')).data,

  // ─── Automation Studio (n8n, Admin-only) ───
  getN8nStatus: async () => (await api.get('/n8n/status')).data,
  testN8nWebhook: async (type = 'all') => (await api.post('/n8n/test', { type })).data,

  // ─── Personal Workspace ───
  getTravelHistory: async () => (await api.get('/travel/history')).data,
  saveTrip: async (payload) => (await api.post('/travel/save-trip', payload)).data,
  getUserAnalytics: async () => (await api.get('/travel/analytics')).data,
  getDestinations: async () => (await api.get('/destinations')).data,
  getMyBookings: async (params = { page: 1, limit: 5 }) =>
    (await api.get('/profile/bookings', { params })).data,
  getFavorites: async () => (await api.get('/users/favorites')).data,
  createFavorite: async (payload) => (await api.post('/users/favorites', payload)).data,
  deleteFavorite: async (id) => (await api.delete(`/users/favorites/${encodeURIComponent(id)}`)).data,
  getMemoryProfile: async () => (await api.get('/ai/memory/profile')).data,
  updateMemoryProfile: async (payload) => (await api.post('/ai/memory/update', payload)).data,
};

export default aiStudioApi;
