import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import Container from '../../components/ui/Container';
import AuthVerificationOverlay from '../../components/auth/AuthVerificationOverlay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const AuthLayoutContext = createContext(null);

export function useAuthLayout() {
  return useContext(AuthLayoutContext);
}

const AUTH_FOOTER_LINKS = [
  { label: 'Sign In', to: '/login' },
  { label: 'Create Account', to: '/register' },
  { label: 'Passkey', to: '/passkey' },
  { label: 'Recovery', to: '/forgot-password' },
];

/**
 * Restrained architectural layout shared across the 7 Authentication Suite routes:
 * /login, /register, /verify-otp, /forgot-password, /mfa, /passkey, /session-expired.
 * Houses the unified Obsidian Velvet shell and reusable GSAP buffering-ring-to-checkmark overlay.
 */
export default function AuthLayout() {
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();
  const cardRef = useRef(null);
  const completeCallbackRef = useRef(null);

  const [authPhase, setAuthPhase] = useState('idle'); // 'idle' | 'loading' | 'success'
  const [overlayMode, setOverlayMode] = useState('login');
  const [memberName, setMemberName] = useState('');

  // Reset overlay when navigating between auth routes
  useEffect(() => {
    setAuthPhase('idle');
    setMemberName('');
    completeCallbackRef.current = null;
  }, [location.pathname, location.search]);

  // Subtle architectural card reveal
  useEffect(() => {
    if (reducedMotion || !cardRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.65, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }, cardRef);
    return () => ctx.revert();
  }, [reducedMotion, location.pathname]);

  const beginVerification = useCallback((mode = 'login') => {
    completeCallbackRef.current = null;
    setOverlayMode(mode);
    setAuthPhase('loading');
  }, []);

  const completeVerification = useCallback(({ mode, name, onComplete } = {}) => {
    if (mode) setOverlayMode(mode);
    if (name !== undefined) setMemberName(name);
    completeCallbackRef.current = typeof onComplete === 'function' ? onComplete : null;
    setAuthPhase('success');
  }, []);

  const resetVerification = useCallback(() => {
    completeCallbackRef.current = null;
    setAuthPhase('idle');
  }, []);

  const handleOverlayDone = useCallback(() => {
    const fn = completeCallbackRef.current;
    completeCallbackRef.current = null;
    fn?.();
  }, []);

  const contextValue = useMemo(
    () => ({
      authPhase,
      overlayMode,
      memberName,
      beginVerification,
      completeVerification,
      resetVerification,
    }),
    [authPhase, overlayMode, memberName, beginVerification, completeVerification, resetVerification]
  );

  return (
    <AuthLayoutContext.Provider value={contextValue}>
      <div className="min-h-screen pt-24 sm:pt-28 pb-16 flex flex-col items-center justify-center bg-[#0B100D] relative px-4 font-atelier-sans overflow-hidden">
        {/* Calmer Atmospheric Veil & Silk Grain */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 50% 24%, rgba(49, 91, 64, 0.16) 0%, rgba(11, 16, 13, 0.92) 72%)',
          }}
        />
        <div aria-hidden="true" className="atelier-grain absolute inset-0 pointer-events-none" />

        <Container className="relative z-10 w-full max-w-[468px] mx-auto">
          <div
            ref={cardRef}
            className="relative overflow-hidden rounded-[2px] bg-[#0E1511]/88 backdrop-blur-md border border-[#C4A77D]/[0.22] shadow-[0_28px_70px_rgba(0,0,0,0.75)]"
          >
            {/* Top Architectural Champagne Hairline */}
            <div
              aria-hidden="true"
              className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#C4A77D]/60 to-transparent"
            />

            {/* Reusable GSAP + SVG Circular Buffering -> Checkmark Verification Sequence */}
            <AuthVerificationOverlay
              phase={authPhase}
              mode={overlayMode}
              memberName={memberName}
              onSuccessComplete={handleOverlayDone}
            />

            <div
              className="p-7 sm:p-10"
              inert={authPhase !== 'idle' ? true : undefined}
              aria-hidden={authPhase !== 'idle' || undefined}
            >
              <Outlet context={contextValue} />
            </div>
          </div>

          {/* Discreet Architectural Bottom Navigation Rail */}
          <nav
            aria-label="Authentication Options"
            className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.22em] text-[#8E9B90]"
          >
            {AUTH_FOOTER_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`py-0.5 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C4A77D] rounded-[2px] ${
                    active ? 'text-[#C4A77D]' : 'hover:text-[#F1F3ED]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </Container>
      </div>
    </AuthLayoutContext.Provider>
  );
}
