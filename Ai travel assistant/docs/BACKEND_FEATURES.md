# Aveora — Backend Features Overview

This document summarizes the backend capabilities across the Node.js/Express API (`Ai travel assistant/backend`) and the Python FastAPI AI microservice (`Ai travel assistant/ai-services`), based on the routes mounted in `backend/server.js`.

---

## 1. Multi-Modal Travel, Routing & Bookings
- **Travel & Route Discovery (`/api/travel`)**
  - Multi-modal search and routing across **Trains, Flights, Buses, and Ferries** (`services/multiModalRoutingEngine.js`, `services/deterministicRoutingService.js`).
  - Provider adapters for train, flight, bus, and ferry data (`services/adapters/`).
  - Booking creation, lifecycle state transitions, confirmation services, and railway fare calculation (`utils/railwayFareCalculator.js`).
- **Station & Live Train Tracking (`/api/station`)**
  - Station name/code resolution (`services/stationResolver.js`) and live train status tracking (`services/trainTrackingService.js`).
- **Hotels & Reservations (`/api/hotels`)**
  - Hotel search and reservation management (`services/hotelService.js`).
- **Food Recommendations (`/api/food`)**
  - Station and route food recommendations (`controllers/foodController.js`).
- **Carbon Footprint Tracking (`/api/carbon`)**
  - Journey carbon emission calculations (`utils/carbonCalculator.js`).

---

## 2. Authentication, Security & User Management
- **Authentication, MFA & Passkeys (`/api/auth`)**
  - User registration, login, OTP verification, JWT/cookie session management, and WebAuthn passkey support (`utils/webauthn.js`).
- **Profile, Users, Devices & Sessions (`/api/profile`, `/api/users`, `/api/devices`, `/api/sessions`, `/api/activity`)**
  - User profile management, public avatar uploads (`/uploads/avatars`), device tracking, active session revocation, login history, and activity logs.
- **Security & Fraud Detection (`/api/security`, `/api/fraud`)**
  - Security alerts, anti-scraping middleware (`middleware/antiScrapingMiddleware.js`), rate limiting (`middleware/rateLimiter.js`), Helmet CSP/HSTS headers, and fraud analysis.
- **SOS Emergency Dispatch (`/api/sos`)**
  - Emergency SOS alerts for both authenticated and guest passengers.

---

## 3. Payments & Support
- **Payments (`/api/payment`)**
  - Razorpay order creation, payment verification, webhook handling, idempotency keys, coupons, and payment logging.
- **Customer Support (`/api/support`)**
  - Support ticket management and authenticated private attachment handling.

---

## 4. AI, RAG, Voice & Automation
- **AI Predictions & Conversational Concierge (`/api/ai`, `/api/chatbot`)**
  - Delay, crowd, occupancy, and fare forecast predictions, plus conversational travel assistance (`services/aiService.js`, `services/transitIntentService.js`).
- **RAG, Knowledge Graph & Agents (`/api/rag`, `/api/graph`, `/api/agents`)**
  - Document ingestion, chunking, vector embeddings, knowledge graph queries, and agent orchestration.
- **Voice Assistant (`/api/voice`)**
  - Voice query processing (`controllers/voiceController.js`).
- **n8n Workflow Integration (`/api/n8n`)**
  - External workflow automation hooks (`services/n8nService.js`).
- **Python FastAPI AI Microservice (`ai-services/`)**
  - PyTorch/ML model inference, RAG retrieval (`rag_engine.py`), and transit routing (`routing.py`, `main.py`).

---

## 5. Admin & B2B Developer Platform
- **Admin Panel (`/api/admin`)**
  - Management of destinations, notifications, reports, announcements, analytics, and admin audit logs.
- **B2B & Public Developer API (`/api/developer`, `/api/v1/public`)**
  - API key issuance and management (`services/apiKeyService.js`), API usage logging, and organization-scoped public endpoints.
- **Health Check (`/api/health`)**
  - Service uptime and MySQL backend health status.
