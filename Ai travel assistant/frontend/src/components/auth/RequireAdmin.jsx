import React, { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Frontend administrator route guard mirroring backend `adminProtect` / `requireAdminRole`.
 * - Unauthenticated users -> /login (preserving intended destination)
 * - Authenticated non-admin users -> /dashboard (no admin console rendered)
 * - Authorized administrators -> renders admin routes
 */
export default function RequireAdmin({ children }) {
  const {
    isInitializingAuth,
    isAuthenticated,
    isAdmin,
    sessionExpiredRedirect,
    clearSessionExpiredRedirect,
  } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (sessionExpiredRedirect) {
      const target = sessionExpiredRedirect;
      clearSessionExpiredRedirect();
      navigate(`/session-expired?redirect=${encodeURIComponent(target)}`, { replace: true });
    }
  }, [sessionExpiredRedirect, clearSessionExpiredRedirect, navigate]);

  if (isInitializingAuth) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="min-h-screen pt-16 sm:pt-[68px] flex items-center justify-center bg-[#0B100D] atelier-grain px-4"
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border border-[#C4A77D]/20" />
            <div className="absolute inset-0 rounded-full border-t border-[#C4A77D] animate-spin" />
            <AtelierEmblem className="w-4 h-4 text-[#C4A77D]" />
          </div>
          <p className="font-atelier-sans text-[10px] uppercase tracking-[0.26em] text-[#C4A77D]">
            Verifying Administrator Clearance
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children || <Outlet />;
}
