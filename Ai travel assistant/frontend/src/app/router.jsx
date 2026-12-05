import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import App from './App';
import HomePage from '../pages/HomePage';
import RequireAuth from '../components/auth/RequireAuth';
import RequireAdmin from '../components/auth/RequireAdmin';

const RouteExplorerPage = lazy(() => import('../pages/RouteExplorerPage'));
const DestinationsPage = lazy(() => import('../pages/DestinationsPage'));
const DestinationDetailPage = lazy(() => import('../pages/DestinationDetailPage'));
const JourneyPlannerPage = lazy(() => import('../pages/JourneyPlannerPage'));
const LoginPage = lazy(() => import('../pages/LoginPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const SosPage = lazy(() => import('../pages/SosPage'));
const AboutPage = lazy(() => import('../pages/AboutPage'));
const PlaceholderPage = lazy(() => import('../pages/PlaceholderPage'));

const AuthLayout = lazy(() => import('./layouts/AuthLayout'));
const AuthCheckpointPreview = lazy(() => import('../components/auth/AuthCheckpointPreview'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminOverviewPage = lazy(() => import('../pages/admin/AdminOverviewPage'));
const AdminPhasePreview = lazy(() => import('../components/admin/AdminPhasePreview'));
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const CheckpointModulePreview = lazy(() =>
  import('../components/dashboard/DashboardPrimitives').then((m) => ({
    default: m.CheckpointModulePreview,
  }))
);

const AIStudioLayout = lazy(() => import('./layouts/AIStudioLayout'));
const AIStudioOverviewPage = lazy(() => import('../pages/ai-studio/AIStudioOverviewPage'));
const AssistantPage = lazy(() => import('../pages/ai-studio/AssistantPage'));
const TripPlannerPage = lazy(() => import('../pages/ai-studio/TripPlannerPage'));
const RouteIntelligencePage = lazy(() => import('../pages/ai-studio/RouteIntelligencePage'));
const PredictionsPage = lazy(() => import('../pages/ai-studio/PredictionsPage'));
const KnowledgeExplorerPage = lazy(() => import('../pages/ai-studio/KnowledgeExplorerPage'));
const AgentsPage = lazy(() => import('../pages/ai-studio/AgentsPage'));
const VoiceStudioPage = lazy(() => import('../pages/ai-studio/VoiceStudioPage'));
const KnowledgeGraphPage = lazy(() => import('../pages/ai-studio/KnowledgeGraphPage'));
const AutomationPage = lazy(() => import('../pages/ai-studio/AutomationPage'));
const HistoryPage = lazy(() => import('../pages/ai-studio/HistoryPage'));
const SavedResultsPage = lazy(() => import('../pages/ai-studio/SavedResultsPage'));
const PreferencesPage = lazy(() => import('../pages/ai-studio/PreferencesPage'));

function RouteSuspenseFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#05080D]">
      <div className="w-6 h-6 rounded-full border border-[#C7AD85]/25 border-t-[#C7AD85] animate-spin" />
    </div>
  );
}

const withSuspense = (node) => <Suspense fallback={<RouteSuspenseFallback />}>{node}</Suspense>;

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'explore',
        element: withSuspense(<RouteExplorerPage />),
      },
      {
        path: 'destinations',
        element: withSuspense(<DestinationsPage />),
      },
      {
        path: 'destinations/:id',
        element: withSuspense(<DestinationDetailPage />),
      },
      {
        path: 'plan',
        element: withSuspense(<JourneyPlannerPage />),
      },

      // ─── Authentication Suite (7 Core Routes inside <AuthLayout />) ───
      {
        element: withSuspense(<AuthLayout />),
        children: [
          {
            path: 'login',
            element: <LoginPage />,
          },
          {
            path: 'register',
            element: <LoginPage defaultMode="register" />,
          },
          {
            path: 'signup',
            element: <LoginPage defaultMode="register" />,
          },
          {
            path: 'verify-otp',
            element: (
              <AuthCheckpointPreview
                eyebrow="Checkpoint 2 Module"
                title="OTP Verification"
                description="Wired to login two-factor verification challenge when 2FA is active."
                verifiedEndpoints={['POST /api/auth/verify-2fa']}
                unconfiguredNote="Standalone /api/auth/resend-otp or registration OTP routes are not present in backend/routes/authRoutes.js."
              />
            ),
          },
          {
            path: 'forgot-password',
            element: (
              <AuthCheckpointPreview
                eyebrow="Capability Audit"
                title="Password Recovery"
                description="Inspecting password recovery options for your Aveora account."
                verifiedEndpoints={['PUT /api/profile/password (authenticated)']}
                unconfiguredNote="Unconfigured: Self-service POST /api/auth/forgot-password and reset-password routes do not exist in backend/routes/authRoutes.js."
              />
            ),
          },
          {
            path: 'mfa',
            element: (
              <AuthCheckpointPreview
                eyebrow="Checkpoint 2 Module"
                title="MFA Challenge"
                description="Email one-time code & backup recovery verification challenge."
                verifiedEndpoints={['POST /api/auth/verify-2fa']}
              />
            ),
          },
          {
            path: 'passkey',
            element: (
              <AuthCheckpointPreview
                eyebrow="Checkpoint 2 Module"
                title="Passkey Sign In"
                description="Cryptographic WebAuthn assertion login backed by SimpleWebAuthn."
                verifiedEndpoints={[
                  'POST /api/auth/passkey/login-challenge',
                  'POST /api/auth/passkey/login-verify',
                ]}
              />
            ),
          },
          {
            path: 'session-expired',
            element: (
              <AuthCheckpointPreview
                eyebrow="Session Notice"
                title="Session Expired"
                description="Your encrypted authentication session expired or was revoked."
                verifiedEndpoints={['POST /api/auth/refresh']}
              />
            ),
          },
        ],
      },

      // ─── Traveler Dashboard (Protected /dashboard/*, 19 Routes inside <DashboardLayout />) ───
      {
        path: 'dashboard',
        element: (
          <RequireAuth>
            {withSuspense(<DashboardLayout />)}
          </RequireAuth>
        ),
        children: [
          {
            index: true,
            element: (
              <CheckpointModulePreview
                index="01"
                category="Travel & Bookings"
                title="Dashboard Overview"
                routePath="/dashboard"
                verifiedEndpoints={[
                  'GET /api/profile',
                  'GET /api/profile/bookings',
                  'GET /api/profile/trips',
                  'GET /api/carbon/summary',
                  'GET /api/activity',
                ]}
              />
            ),
          },
          {
            path: 'bookings',
            element: (
              <CheckpointModulePreview
                index="02"
                category="Travel & Bookings"
                title="My Bookings"
                routePath="/dashboard/bookings"
                verifiedEndpoints={[
                  'GET /api/profile/bookings',
                  'PUT /api/profile/bookings/:id/cancel',
                ]}
              />
            ),
          },
          {
            path: 'bookings/:id',
            element: (
              <CheckpointModulePreview
                index="03"
                category="Travel & Bookings"
                title="Booking Details"
                routePath="/dashboard/bookings/:id"
                verifiedEndpoints={[
                  'GET /api/profile/bookings',
                  'GET /api/payment/status/:bookingId',
                  'GET /api/payment/ticket/:bookingId/pdf',
                  'GET /api/payment/ticket/:bookingId/html',
                  'PUT /api/profile/bookings/:id/cancel',
                ]}
                unconfiguredNote="No dedicated GET /api/profile/bookings/:id route exists; details resolve cleanly from GET /api/profile/bookings + payment status."
              />
            ),
          },
          {
            path: 'tracking',
            element: (
              <CheckpointModulePreview
                index="04"
                category="Travel & Bookings"
                title="Live Tracking"
                routePath="/dashboard/tracking"
                verifiedEndpoints={[
                  'GET /api/travel/trains/search',
                  'GET /api/travel/stations/search',
                  'GET /api/travel/trains/live-status/:trainNumber',
                ]}
              />
            ),
          },
          {
            path: 'trips',
            element: (
              <CheckpointModulePreview
                index="05"
                category="Travel & Bookings"
                title="My Trips"
                routePath="/dashboard/trips"
                verifiedEndpoints={[
                  'GET /api/profile/trips',
                  'GET /api/travel/history',
                  'POST /api/travel/save-trip',
                ]}
              />
            ),
          },
          {
            path: 'saved',
            element: (
              <CheckpointModulePreview
                index="06"
                category="Travel & Bookings"
                title="Saved Destinations"
                routePath="/dashboard/saved"
                verifiedEndpoints={[
                  'GET /api/users/favorites',
                  'POST /api/users/favorites',
                  'DELETE /api/users/favorites/:id',
                ]}
              />
            ),
          },
          {
            path: 'hotels',
            element: (
              <CheckpointModulePreview
                index="07"
                category="Intelligence & Impact"
                title="Hotels & Reservations"
                routePath="/dashboard/hotels"
                verifiedEndpoints={[
                  'GET /api/hotels/cities',
                  'GET /api/hotels/search',
                  'POST /api/hotels/reserve',
                  'GET /api/hotels/reservations',
                  'GET /api/hotels/reservations/:id',
                  'POST /api/hotels/reservations/:id/cancel',
                ]}
              />
            ),
          },
          {
            path: 'food',
            element: (
              <CheckpointModulePreview
                index="08"
                category="Intelligence & Impact"
                title="Food Recommendations"
                routePath="/dashboard/food"
                verifiedEndpoints={[
                  'GET /api/food/discover',
                  'GET /api/food/restaurant/:id',
                ]}
              />
            ),
          },
          {
            path: 'carbon',
            element: (
              <CheckpointModulePreview
                index="09"
                category="Intelligence & Impact"
                title="Carbon Footprint"
                routePath="/dashboard/carbon"
                verifiedEndpoints={[
                  'GET /api/carbon/summary',
                  'GET /api/carbon/trip/:tripId',
                  'GET /api/profile/trips',
                ]}
              />
            ),
          },
          {
            path: 'ai-history',
            element: (
              <CheckpointModulePreview
                index="10"
                category="Intelligence & Impact"
                title="AI Travel History"
                routePath="/dashboard/ai-history"
                verifiedEndpoints={[
                  'GET /api/travel/history',
                  'GET /api/ai/memory/profile',
                ]}
                unconfiguredNote="Server-side user GET /api/chatbot/history endpoint is not configured in chatbotRoutes.js; displays verified backend trip history alongside browser AI Studio archives."
              />
            ),
          },
          {
            path: 'notifications',
            element: (
              <CheckpointModulePreview
                index="11"
                category="Account & Billing"
                title="Notifications"
                routePath="/dashboard/notifications"
                verifiedEndpoints={[
                  'GET /api/users/notifications',
                  'GET /api/security/alerts',
                  'POST /api/security/alerts/:alertId/resolve',
                ]}
                unconfiguredNote="GET /api/users/notifications returns a read-only alert list (no user mark-as-read mutation endpoint); Security Alerts persist resolution on the server."
              />
            ),
          },
          {
            path: 'payments',
            element: (
              <CheckpointModulePreview
                index="12"
                category="Account & Billing"
                title="Payment History"
                routePath="/dashboard/payments"
                verifiedEndpoints={[
                  'GET /api/profile/bookings',
                  'GET /api/payment/status/:bookingId',
                  'GET /api/payment/ticket/:bookingId/pdf',
                  'POST /api/payment/refund',
                ]}
                unconfiguredNote="No standalone GET /api/payment/transactions ledger endpoint exists; ledger items are queried per real booking via GET /api/payment/status/:bookingId."
              />
            ),
          },
          {
            path: 'coupons',
            element: (
              <CheckpointModulePreview
                index="13"
                category="Account & Billing"
                title="Coupons & Rewards"
                routePath="/dashboard/coupons"
                verifiedEndpoints={['GET /api/users/rewards']}
                unconfiguredNote="Coupons directory (/api/admin/coupons) is admin-restricted; member rewards and referral codes load from GET /api/users/rewards."
              />
            ),
          },
          {
            path: 'profile',
            element: (
              <CheckpointModulePreview
                index="14"
                category="Account & Billing"
                title="Member Profile"
                routePath="/dashboard/profile"
                verifiedEndpoints={[
                  'GET /api/profile',
                  'PUT /api/profile',
                  'POST /api/profile/avatar',
                  'DELETE /api/profile/avatar',
                ]}
              />
            ),
          },
          {
            path: 'security',
            element: (
              <CheckpointModulePreview
                index="15"
                category="Security & Safety"
                title="Security Settings"
                routePath="/dashboard/security"
                verifiedEndpoints={[
                  'GET /api/security/settings',
                  'POST /api/security/2fa/toggle',
                  'POST /api/security/recovery',
                  'POST /api/security/recovery/backup-codes',
                  'GET /api/security/passkey/register-challenge',
                  'POST /api/security/passkey/register-verify',
                  'DELETE /api/security/passkey',
                  'PUT /api/profile/password',
                ]}
              />
            ),
          },
          {
            path: 'sessions',
            element: (
              <CheckpointModulePreview
                index="16"
                category="Security & Safety"
                title="Devices & Sessions"
                routePath="/dashboard/sessions"
                verifiedEndpoints={[
                  'GET /api/security/active-sessions',
                  'DELETE /api/security/sessions/:sessionId',
                  'DELETE /api/devices',
                  'GET /api/security/trusted-devices',
                  'POST /api/security/trusted-devices',
                  'DELETE /api/security/trusted-devices/:deviceId',
                ]}
              />
            ),
          },
          {
            path: 'activity',
            element: (
              <CheckpointModulePreview
                index="17"
                category="Security & Safety"
                title="Activity History"
                routePath="/dashboard/activity"
                verifiedEndpoints={[
                  'GET /api/activity',
                  'GET /api/security/login-history',
                ]}
              />
            ),
          },
          {
            path: 'support',
            element: (
              <CheckpointModulePreview
                index="18"
                category="Security & Safety"
                title="Help & Support"
                routePath="/dashboard/support"
                verifiedEndpoints={[
                  'GET /api/support',
                  'POST /api/support',
                  'GET /api/support/:id',
                  'POST /api/support/:id/reply',
                  'GET /api/support/attachment/:identifier',
                ]}
              />
            ),
          },
          {
            path: 'sos',
            element: <SosPage embedded />,
          },
        ],
      },

      // ─── AI Studio Workspace (/ai-studio/*) ───
      {
        path: 'ai-studio',
        element: withSuspense(<AIStudioLayout />),
        children: [
          { index: true, element: <AIStudioOverviewPage /> },
          { path: 'assistant', element: <AssistantPage /> },
          { path: 'trip-planner', element: <TripPlannerPage /> },
          { path: 'route-intelligence', element: <RouteIntelligencePage /> },
          { path: 'predictions', element: <PredictionsPage /> },
          { path: 'knowledge', element: <KnowledgeExplorerPage /> },
          { path: 'agents', element: <AgentsPage /> },
          { path: 'voice', element: <VoiceStudioPage /> },
          { path: 'knowledge-graph', element: <KnowledgeGraphPage /> },
          { path: 'automation', element: <AutomationPage /> },
          { path: 'history', element: <HistoryPage /> },
          { path: 'saved', element: <SavedResultsPage /> },
          { path: 'preferences', element: <PreferencesPage /> },
        ],
      },
      {
        path: 'profile',
        element: withSuspense(<ProfilePage />),
      },
      {
        path: 'admin',
        element: (
          <RequireAdmin>
            {withSuspense(<AdminLayout />)}
          </RequireAdmin>
        ),
        children: [
          { index: true, element: <AdminOverviewPage /> },
          {
            path: 'users',
            element: (
              <AdminPhasePreview
                code="02"
                category="Operations"
                title="Members & RBAC Directory"
                phaseLabel="Phase 2"
                verifiedEndpoints={[
                  'GET /api/admin/users',
                  'GET /api/admin/users/:id',
                  'PUT /api/admin/users/:id',
                  'DELETE /api/admin/users/:id',
                  'POST /api/admin/users/:id/reset-password',
                  'POST /api/admin/users/bulk',
                  'GET /api/admin/admins',
                  'PUT /api/admin/admins/:id/role (super_admin)',
                ]}
              />
            ),
          },
          {
            path: 'bookings',
            element: (
              <AdminPhasePreview
                code="03"
                category="Operations"
                title="Bookings & Revenue Ledger"
                phaseLabel="Phase 2"
                verifiedEndpoints={[
                  'GET /api/admin/bookings',
                  'PUT /api/admin/bookings/:id',
                  'GET /api/admin/revenue-analytics',
                  'GET /api/admin/coupons',
                  'POST /api/admin/coupons',
                  'DELETE /api/admin/coupons/:id',
                ]}
              />
            ),
          },
          {
            path: 'corridors',
            element: (
              <AdminPhasePreview
                code="04"
                category="Operations"
                title="Routes, Stations & Fleet Operations"
                phaseLabel="Phase 2"
                verifiedEndpoints={[
                  'GET /api/admin/trains',
                  'POST /api/admin/trains',
                  'POST /api/admin/trains/live-status',
                  'GET /api/admin/stations',
                  'POST /api/admin/stations',
                  'PUT /api/admin/stations/:stationCode',
                  'GET /api/travel/sources/health',
                ]}
                capabilityNote="GET /api/admin/routes-management currently returns a basic status response; corridor/train CRUD uses /api/admin/trains and /api/admin/stations."
              />
            ),
          },
          {
            path: 'ai-ops',
            element: (
              <AdminPhasePreview
                code="05"
                category="Intelligence"
                title="AI Studio, RAG & ML Model Telemetry"
                phaseLabel="Phase 3"
                verifiedEndpoints={[
                  'GET /api/ai/model-metrics',
                  'POST /api/admin/ml/retrain',
                  'GET /api/rag/stats',
                  'GET /api/rag/documents',
                  'POST /api/rag/rebuild',
                  'GET /api/n8n/status',
                  'POST /api/n8n/test',
                ]}
              />
            ),
          },
          {
            path: 'sos',
            element: (
              <AdminPhasePreview
                code="06"
                category="Emergency Response"
                title="Emergency SOS Command Center"
                phaseLabel="Phase 3"
                verifiedEndpoints={[
                  'GET /api/sos/alerts',
                  'GET /api/admin/security-alerts',
                  'PUT /api/admin/security-alerts/:id/resolve',
                ]}
                capabilityNote="SosAlert records are read-only via GET /api/sos/alerts; SecurityAlert SOS incidents resolve via PUT /api/admin/security-alerts/:id/resolve."
              />
            ),
          },
          {
            path: 'security',
            element: (
              <AdminPhasePreview
                code="07"
                category="Security & Compliance"
                title="Security, Sessions & Audit Logs"
                phaseLabel="Phase 3"
                verifiedEndpoints={[
                  'GET /api/admin/audit-logs',
                  'GET /api/admin/sessions',
                  'DELETE /api/admin/sessions/:sessionId',
                  'GET /api/admin/login-history',
                  'GET /api/admin/security-alerts',
                  'GET /api/security/anti-scraping/stats',
                  'POST /api/security/anti-scraping/unblock',
                ]}
              />
            ),
          },
          {
            path: 'support',
            element: (
              <AdminPhasePreview
                code="08"
                category="Concierge Desk"
                title="Concierge & Support Desk"
                phaseLabel="Phase 3"
                verifiedEndpoints={[
                  'GET /api/admin/tickets',
                  'PUT /api/admin/tickets/:ticketId',
                  'GET /api/support/:id',
                  'POST /api/support/:id/reply',
                  'GET /api/support/attachment/:identifier',
                ]}
              />
            ),
          },
        ],
      },
      {
        path: 'sos',
        element: withSuspense(<SosPage />),
      },
      {
        path: 'about',
        element: withSuspense(<AboutPage />),
      },
      {
        path: 'ai-assistant',
        element: <Navigate to="/ai-studio/assistant" replace />,
      },
      {
        path: '*',
        element: withSuspense(
          <PlaceholderPage
            title="Page Not Found"
            description="The requested destination does not exist or has moved."
          />
        ),
      },
    ],
  },
]);

export default router;
