import React from 'react';
import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import HomePage from '../pages/HomePage';
import DestinationsPage from '../pages/DestinationsPage';
import DestinationDetailPage from '../pages/DestinationDetailPage';
import RouteExplorerPage from '../pages/RouteExplorerPage';
import JourneyPlannerPage from '../pages/JourneyPlannerPage';
import LoginPage from '../pages/LoginPage';
import ProfilePage from '../pages/ProfilePage';
import PlaceholderPage from '../pages/PlaceholderPage';

import AIStudioLayout from './layouts/AIStudioLayout';
import AIStudioOverviewPage from '../pages/ai-studio/AIStudioOverviewPage';
import AssistantPage from '../pages/ai-studio/AssistantPage';
import TripPlannerPage from '../pages/ai-studio/TripPlannerPage';
import RouteIntelligencePage from '../pages/ai-studio/RouteIntelligencePage';
import PredictionsPage from '../pages/ai-studio/PredictionsPage';
import KnowledgeExplorerPage from '../pages/ai-studio/KnowledgeExplorerPage';
import AgentsPage from '../pages/ai-studio/AgentsPage';
import VoiceStudioPage from '../pages/ai-studio/VoiceStudioPage';
import KnowledgeGraphPage from '../pages/ai-studio/KnowledgeGraphPage';
import AutomationPage from '../pages/ai-studio/AutomationPage';
import HistoryPage from '../pages/ai-studio/HistoryPage';
import SavedResultsPage from '../pages/ai-studio/SavedResultsPage';
import PreferencesPage from '../pages/ai-studio/PreferencesPage';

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
        element: <RouteExplorerPage />,
      },
      {
        path: 'destinations',
        element: <DestinationsPage />,
      },
      {
        path: 'destinations/:id',
        element: <DestinationDetailPage />,
      },
      {
        path: 'plan',
        element: <JourneyPlannerPage />,
      },
      {
        path: 'ai-studio',
        element: <AIStudioLayout />,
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
        element: <ProfilePage />,
      },
      {
        path: 'about',
        element: <PlaceholderPage />,
      },
      {
        path: 'ai-assistant',
        element: <PlaceholderPage />,
      },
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
        path: '*',
        element: (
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
