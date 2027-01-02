import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './app/router';
import { initPerfMonitor } from './utils/perfMonitor';
import { runWhenConsented } from './utils/cookieConsent';
import './styles/index.css';

runWhenConsented(initPerfMonitor);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
