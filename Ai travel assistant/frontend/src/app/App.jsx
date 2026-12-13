import React, { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Lenis from 'lenis';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { SOSProvider } from '../context/SOSContext';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ScrollToTopButton from '../components/layout/ScrollToTopButton';

function SessionExpiryWatcher() {
  const { sessionExpiredRedirect, clearSessionExpiredRedirect } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!sessionExpiredRedirect) return;
    const target = sessionExpiredRedirect;
    clearSessionExpiredRedirect();
    navigate(`/session-expired?redirect=${encodeURIComponent(target)}`, { replace: true });
  }, [sessionExpiredRedirect, clearSessionExpiredRedirect, navigate]);

  return null;
}

export default function App() {
  const location = useLocation();

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  // Smooth scrolling initialization via Lenis
  useEffect(() => {
    // Respect user's motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let lenis;
    let rafId = null;
    try {
      lenis = new Lenis({
        lerp: 0.12,
        orientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 1.0,
      });

      const raf = (time) => {
        lenis.raf(time);
        rafId = requestAnimationFrame(raf);
      };

      rafId = requestAnimationFrame(raf);

      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        lenis?.destroy();
      };
    } catch (_err) {
      // Fallback to standard native scrolling if Lenis fails
    }
  }, []);

  const AUTH_PATHS = new Set([
    '/login',
    '/register',
    '/signup',
    '/verify-otp',
    '/forgot-password',
    '/mfa',
    '/passkey',
    '/session-expired',
  ]);
  const isHomeRoute = location.pathname === '/';
  const isAdminRoute = location.pathname.startsWith('/admin');
  const showNavbar = !AUTH_PATHS.has(location.pathname) && !isAdminRoute;

  return (
    <AuthProvider>
      <SOSProvider>
        <SessionExpiryWatcher />
        <div className="min-h-screen flex flex-col bg-[#05080D] text-[#F1F3ED] font-sans selection:bg-[#C7AD85]/30 selection:text-white overflow-x-clip">
          {/* Render Navbar on all non-auth pages; automatically uses minimal SaaS header on Dashboard / AI Studio / Admin */}
          {showNavbar && <Navbar />}

          {/* Main Page Outlet */}
          <div className="flex-1 flex flex-col">
            <Outlet />
          </div>

          {/* Render Global Luxury Footer strictly on the Landing Page (/) */}
          {isHomeRoute && <Footer />}

          {/* Floating Return to Top Button (hidden on Admin Command Center to prevent overlapping action buttons) */}
          {!isAdminRoute && <ScrollToTopButton />}
        </div>
      </SOSProvider>
    </AuthProvider>
  );
}
