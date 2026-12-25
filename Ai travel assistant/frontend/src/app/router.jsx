import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate, useRouteError } from 'react-router-dom';
import App from './App';
import HomePage from '../pages/HomePage';
import RequireAuth from '../components/auth/RequireAuth';
import RequireAdmin from '../components/auth/RequireAdmin';

function lazyWithRetry(importer) {
  return lazy(async () => {
    const delays = [350, 750];
    let lastErr;
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('aveora_chunk_reload');
        }
        return mod;
      } catch (err) {
        lastErr = err;
        if (attempt < delays.length) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
        }
      }
    }
    if (typeof window !== 'undefined') {
      const alreadyReloaded = window.sessionStorage.getItem('aveora_chunk_reload');
      if (!alreadyReloaded) {
        window.sessionStorage.setItem('aveora_chunk_reload', '1');
        window.location.reload();
        return new Promise(() => {});
      }
    }
    throw lastErr;
  });
}

const RouteExplorerPage = lazyWithRetry(() => import('../pages/RouteExplorerPage'));
const DestinationsPage = lazyWithRetry(() => import('../pages/DestinationsPage'));
const DestinationDetailPage = lazyWithRetry(() => import('../pages/DestinationDetailPage'));
const TravelBookingPage = lazyWithRetry(() => import('../pages/TravelBookingPage'));
const LoginPage = lazy(() => import('../pages/LoginPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const SosPage = lazy(() => import('../pages/SosPage'));
const StoryDetailPage = lazy(() => import('../pages/StoryDetailPage'));
const UnsubscribePage = lazy(() => import('../pages/UnsubscribePage'));
const DashboardSosHistoryPage = lazy(() => import('../pages/dashboard/SosHistoryPage'));
const AboutPage = lazy(() => import('../pages/AboutPage'));
const PlaceholderPage = lazy(() => import('../pages/PlaceholderPage'));

const AuthLayout = lazy(() => import('./layouts/AuthLayout'));
const VerifyOtpPage = lazy(() =>
  import('../pages/auth/AuthSubRoutes').then((m) => ({ default: m.VerifyOtpPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/AuthSubRoutes').then((m) => ({ default: m.ForgotPasswordPage }))
);
const PasskeySignInPage = lazy(() =>
  import('../pages/auth/AuthSubRoutes').then((m) => ({ default: m.PasskeySignInPage }))
);
const SessionExpiredPage = lazy(() =>
  import('../pages/auth/AuthSubRoutes').then((m) => ({ default: m.SessionExpiredPage }))
);

const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminOverviewPage = lazy(() => import('../pages/admin/AdminOverviewPage'));
const AdminConsolePage = lazy(() => import('../pages/admin/AdminConsolePage'));
const AdminUsersPage = lazy(() =>
  import('../pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminBookingsPage = lazy(() =>
  import('../pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminBookingsPage }))
);
const AdminCorridorsPage = lazy(() =>
  import('../pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminCorridorsPage }))
);
const AdminAiOpsPage = lazy(() =>
  import('../pages/admin/AdminIntelligenceSafetyPages').then((m) => ({ default: m.AdminAiOpsPage }))
);
const AdminSosPage = lazy(() =>
  import('../pages/admin/AdminIntelligenceSafetyPages').then((m) => ({ default: m.AdminSosPage }))
);
const AdminSecurityPage = lazy(() =>
  import('../pages/admin/AdminIntelligenceSafetyPages').then((m) => ({ default: m.AdminSecurityPage }))
);
const AdminSupportPage = lazy(() =>
  import('../pages/admin/AdminIntelligenceSafetyPages').then((m) => ({ default: m.AdminSupportPage }))
);
const AdminDeveloperPage = lazy(() => import('../pages/admin/AdminDeveloperPage'));
const AdminEditorialPage = lazy(() => import('../pages/admin/AdminEditorialPage'));

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardOverviewPage = lazy(() => import('../pages/dashboard/DashboardOverviewPage'));
const DashboardBookingsPage = lazy(() =>
  import('../pages/dashboard/BookingsModulePages').then((m) => ({ default: m.DashboardBookingsPage }))
);
const DashboardBookingDetailsPage = lazy(() =>
  import('../pages/dashboard/BookingsModulePages').then((m) => ({ default: m.DashboardBookingDetailsPage }))
);
const DashboardTrackingPage = lazy(() =>
  import('../pages/dashboard/TrackingTripsSavedPages').then((m) => ({ default: m.DashboardTrackingPage }))
);
const DashboardTripsPage = lazy(() =>
  import('../pages/dashboard/TrackingTripsSavedPages').then((m) => ({ default: m.DashboardTripsPage }))
);
const DashboardSavedDestinationsPage = lazy(() =>
  import('../pages/dashboard/TrackingTripsSavedPages').then((m) => ({ default: m.DashboardSavedDestinationsPage }))
);
const HotelsPage = lazy(() => import('../pages/dashboard/HotelsPage'));
const DashboardFoodPage = lazy(() =>
  import('../pages/dashboard/FoodCarbonAiHistoryPages').then((m) => ({ default: m.DashboardFoodPage }))
);
const DashboardCarbonPage = lazy(() =>
  import('../pages/dashboard/FoodCarbonAiHistoryPages').then((m) => ({ default: m.DashboardCarbonPage }))
);
const DashboardAiHistoryPage = lazy(() =>
  import('../pages/dashboard/FoodCarbonAiHistoryPages').then((m) => ({ default: m.DashboardAiHistoryPage }))
);
const DashboardNotificationsPage = lazy(() =>
  import('../pages/dashboard/NotificationsPaymentsCouponsProfilePages').then((m) => ({ default: m.DashboardNotificationsPage }))
);
const DashboardPaymentsPage = lazy(() =>
  import('../pages/dashboard/NotificationsPaymentsCouponsProfilePages').then((m) => ({ default: m.DashboardPaymentsPage }))
);
const DashboardCouponsPage = lazy(() =>
  import('../pages/dashboard/NotificationsPaymentsCouponsProfilePages').then((m) => ({ default: m.DashboardCouponsPage }))
);
const DashboardProfilePage = lazy(() =>
  import('../pages/dashboard/NotificationsPaymentsCouponsProfilePages').then((m) => ({ default: m.DashboardProfilePage }))
);
const DashboardSecurityPage = lazy(() =>
  import('../pages/dashboard/SecuritySessionsActivitySupportPages').then((m) => ({ default: m.DashboardSecurityPage }))
);
const DashboardSessionsPage = lazy(() =>
  import('../pages/dashboard/SecuritySessionsActivitySupportPages').then((m) => ({ default: m.DashboardSessionsPage }))
);
const DashboardActivityPage = lazy(() =>
  import('../pages/dashboard/SecuritySessionsActivitySupportPages').then((m) => ({ default: m.DashboardActivityPage }))
);
const DashboardSupportPage = lazy(() =>
  import('../pages/dashboard/SecuritySessionsActivitySupportPages').then((m) => ({ default: m.DashboardSupportPage }))
);

const AIStudioLayout = lazy(() => import('./layouts/AIStudioLayout'));
const AIStudioOverviewPage = lazy(() => import('../pages/ai-studio/AIStudioOverviewPage'));
const DiscoverPage = lazy(() => import('../pages/ai-studio/DiscoverPage'));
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

function RouteErrorFallback() {
  const err = useRouteError();
  const isChunkErr = /dynamically imported module|Failed to fetch|Loading chunk/i.test(
    String(err?.message || '')
  );
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05080D] text-[#F1F3ED] px-6">
      <div className="max-w-md w-full rounded-xl bg-[#0B111A] border border-white/[0.12] p-6 text-center space-y-4">
        <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85]">
          Aveora Recovery
        </p>
        <h1 className="font-atelier text-2xl text-white">
          {isChunkErr ? 'Connection Interrupted' : 'Something went wrong'}
        </h1>
        <p className="text-xs text-[#9CA3AF] leading-relaxed">
          {isChunkErr
            ? 'A page module failed to load over the network. Reloading will fetch the latest bundle cleanly.'
            : String(err?.message || 'An unexpected error occurred while rendering this route.')}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-md bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] cursor-pointer"
          >
            Reload Page
          </button>
          <a
            href="/"
            className="px-4 py-2 rounded-md border border-white/[0.14] hover:border-[#C7AD85]/60 text-xs text-white"
          >
            Return Home
          </a>
        </div>
      </div>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <RouteErrorFallback />,
    children: [
      {
        index: true,
        element: (
          <RequireAuth>
            <HomePage />
          </RequireAuth>
        ),
      },
      {
        path: 'explore',
        element: <RequireAuth>{withSuspense(<RouteExplorerPage />)}</RequireAuth>,
      },
      {
        path: 'destinations',
        element: <RequireAuth>{withSuspense(<DestinationsPage />)}</RequireAuth>,
      },
      {
        path: 'destinations/:id',
        element: <RequireAuth>{withSuspense(<DestinationDetailPage />)}</RequireAuth>,
      },
      {
        path: 'book',
        element: <RequireAuth>{withSuspense(<TravelBookingPage />)}</RequireAuth>,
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
            element: withSuspense(<VerifyOtpPage />),
          },
          {
            path: 'forgot-password',
            element: withSuspense(<ForgotPasswordPage />),
          },
          {
            path: 'reset-password',
            element: withSuspense(<ForgotPasswordPage />),
          },
          {
            path: 'mfa',
            element: withSuspense(<VerifyOtpPage />),
          },
          {
            path: 'passkey',
            element: withSuspense(<PasskeySignInPage />),
          },
          {
            path: 'session-expired',
            element: withSuspense(<SessionExpiredPage />),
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
            element: withSuspense(<DashboardOverviewPage />),
          },
          {
            path: 'bookings',
            element: withSuspense(<DashboardBookingsPage />),
          },
          {
            path: 'bookings/:id',
            element: withSuspense(<DashboardBookingDetailsPage />),
          },
          {
            path: 'tracking',
            element: withSuspense(<DashboardTrackingPage />),
          },
          {
            path: 'trips',
            element: withSuspense(<DashboardTripsPage />),
          },
          {
            path: 'saved',
            element: withSuspense(<DashboardSavedDestinationsPage />),
          },
          {
            path: 'hotels',
            element: withSuspense(<HotelsPage />),
          },
          {
            path: 'food',
            element: withSuspense(<DashboardFoodPage />),
          },
          {
            path: 'carbon',
            element: withSuspense(<DashboardCarbonPage />),
          },
          {
            path: 'ai-history',
            element: withSuspense(<DashboardAiHistoryPage />),
          },
          {
            path: 'notifications',
            element: withSuspense(<DashboardNotificationsPage />),
          },
          {
            path: 'payments',
            element: withSuspense(<DashboardPaymentsPage />),
          },
          {
            path: 'coupons',
            element: withSuspense(<DashboardCouponsPage />),
          },
          {
            path: 'profile',
            element: withSuspense(<DashboardProfilePage />),
          },
          {
            path: 'security',
            element: withSuspense(<DashboardSecurityPage />),
          },
          {
            path: 'sessions',
            element: withSuspense(<DashboardSessionsPage />),
          },
          {
            path: 'activity',
            element: withSuspense(<DashboardActivityPage />),
          },
          {
            path: 'support',
            element: withSuspense(<DashboardSupportPage />),
          },
          {
            path: 'sos',
            element: <SosPage embedded />,
          },
          {
            path: 'sos-history',
            element: withSuspense(<DashboardSosHistoryPage />),
          },
        ],
      },

      // ─── AI Studio Workspace (/ai-studio/*) ───
      {
        path: 'ai-studio',
        element: withSuspense(<AIStudioLayout />),
        children: [
          { index: true, element: <AIStudioOverviewPage /> },
          { path: 'discover', element: <DiscoverPage /> },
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
        element: <RequireAuth>{withSuspense(<ProfilePage />)}</RequireAuth>,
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
          { path: 'console', element: withSuspense(<AdminConsolePage />) },
          {
            path: 'users',
            element: withSuspense(<AdminUsersPage />),
          },
          {
            path: 'bookings',
            element: withSuspense(<AdminBookingsPage />),
          },
          {
            path: 'corridors',
            element: withSuspense(<AdminCorridorsPage />),
          },
          {
            path: 'ai-ops',
            element: withSuspense(<AdminAiOpsPage />),
          },
          {
            path: 'sos',
            element: withSuspense(<AdminSosPage />),
          },
          {
            path: 'security',
            element: withSuspense(<AdminSecurityPage />),
          },
          {
            path: 'support',
            element: withSuspense(<AdminSupportPage />),
          },
          {
            path: 'developer',
            element: withSuspense(<AdminDeveloperPage />),
          },
          {
            path: 'editorial',
            element: withSuspense(<AdminEditorialPage />),
          },
        ],
      },
      {
        path: 'sos',
        element: <RequireAuth>{withSuspense(<SosPage />)}</RequireAuth>,
      },
      {
        path: 'stories/:slug',
        element: withSuspense(<StoryDetailPage />),
      },
      {
        path: 'unsubscribe',
        element: withSuspense(<UnsubscribePage />),
      },
      {
        path: 'about',
        element: <RequireAuth>{withSuspense(<AboutPage />)}</RequireAuth>,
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
