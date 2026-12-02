import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Frontend administrator route guard mirroring backend `adminProtect` / `requireAdminRole`.
 * Only permits authenticated users with role === 'admin' or valid admin_role.
 */
export default function RequireAdmin({ children }) {
  const { loading, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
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
    return (
      <div className="min-h-screen pt-28 pb-16 flex items-center justify-center bg-[#0B100D] atelier-grain px-4 font-atelier-sans">
        <div className="w-full max-w-md rounded-[2px] bg-[#0E1511] border border-[#8B2635]/55 p-8 sm:p-10 text-center space-y-5 shadow-2xl">
          <div className="w-11 h-11 mx-auto rounded-[2px] bg-[#8B2635]/15 border border-[#8B2635]/50 flex items-center justify-center text-[#E4B8B8]">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
              403 • Restricted Clearance
            </p>
            <h1 className="font-atelier font-normal text-3xl text-[#F1F3ED]">
              Administrator Privileges Required
            </h1>
            <p className="text-xs text-[#8E9B90] leading-relaxed">
              This console is restricted exclusively to authorized Aveora administrators governed by
              backend <span className="font-mono text-[#C4A77D]">adminProtect</span> middleware.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <Link
              to="/dashboard"
              className="atelier-btn-brass w-full h-11 flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Return to Traveler Dashboard</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children || <Outlet />;
}
