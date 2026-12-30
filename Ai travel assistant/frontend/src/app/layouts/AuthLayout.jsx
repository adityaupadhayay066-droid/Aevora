import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import AuthVerificationOverlay from '../../components/auth/AuthVerificationOverlay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const AuthLayoutContext = createContext(null);

export function useAuthLayout() {
  return useContext(AuthLayoutContext);
}

/**
 * Full-screen cinematic authentication layout sharing Aveora's starry Himalayan night aesthetic.
 * Renders a minimal transparent header with the Aveora emblem only.
 */
export default function AuthLayout() {
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();
  const cardRef = useRef(null);
  const completeCallbackRef = useRef(null);

  const [authPhase, setAuthPhase] = useState('idle'); // 'idle' | 'loading' | 'success'
  const [overlayMode, setOverlayMode] = useState('login');
  const [memberName, setMemberName] = useState('');

  useEffect(() => {
    setAuthPhase('idle');
    setMemberName('');
    completeCallbackRef.current = null;
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (reducedMotion || !cardRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.75, ease: 'power3.out', clearProps: 'transform,opacity' }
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
      <div className="min-h-screen w-full relative flex flex-col bg-[#05080D] text-white font-sans overflow-x-clip">
        {/* Full-Viewport Matching Himalayan Starry Mountain-Lake Backdrop */}
        <motion.div
          aria-hidden="true"
          initial={reducedMotion ? false : { opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1.0 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
        >
          <img
            src="/images/hero-starry-lake.jpg"
            alt=""
            className="w-full h-full object-cover object-center"
          />
          {/* Deep nocturnal contrast overlay & edge vignette behind form */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(5, 8, 13, 0.52) 0%, rgba(5, 8, 13, 0.24) 45%, rgba(5, 8, 13, 0.58) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(5, 8, 13, 0.28) 0%, rgba(5, 8, 13, 0.22) 55%, rgba(5, 8, 13, 0.68) 100%)',
            }}
          />
        </motion.div>

        {/* Minimal Fixed Transparent Authentication Header */}
        <header className="fixed top-0 inset-x-0 z-20 w-full pointer-events-none">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center">
            <Link
              to="/"
              className="pointer-events-auto inline-flex items-center gap-2.5 group rounded-[2px] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85]"
            >
              <svg
                className="w-5 h-5 text-[#C7AD85] transition-transform duration-500 group-hover:scale-105"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 19 21 12 17 5 21 12 2" fill="rgba(199, 173, 133, 0.14)" />
                <circle cx="12" cy="11" r="1.4" fill="#C7AD85" stroke="none" />
              </svg>
              <span className="font-atelier font-normal text-[22px] text-white tracking-[-0.01em]">
                Ave<span className="italic text-[#C7AD85]">ora</span>
              </span>
            </Link>
          </div>
        </header>

        {/* Centered Responsive Form Container */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pt-14 pb-4 sm:pt-16 sm:pb-5 min-h-[100svh]">
          <div className="w-full max-w-[448px] mx-auto my-auto">
            <div
              ref={cardRef}
              className="relative flex flex-col max-h-[calc(100svh-5.25rem)] overflow-hidden rounded-[4px] bg-[#05080D]/42 backdrop-blur-md border border-white/[0.16] shadow-[0_28px_72px_rgba(0,0,0,0.65)]"
            >
              <div
                aria-hidden="true"
                className="h-[1px] w-full shrink-0 bg-gradient-to-r from-transparent via-[#C7AD85]/65 to-transparent"
              />

              {/* Preserved GSAP Buffering Ring -> Checkmark Overlay */}
              <AuthVerificationOverlay
                phase={authPhase}
                mode={overlayMode}
                memberName={memberName}
                onSuccessComplete={handleOverlayDone}
              />

              <div
                className="p-4 sm:px-7 sm:py-5 overflow-y-auto"
                inert={authPhase !== 'idle' ? true : undefined}
                aria-hidden={authPhase !== 'idle' || undefined}
              >
                <Outlet context={contextValue} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </AuthLayoutContext.Provider>
  );
}
