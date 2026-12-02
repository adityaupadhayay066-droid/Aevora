import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const BUFFER_ARC_OFFSET = RING_CIRCUMFERENCE * 0.72;

/**
 * Reusable GSAP + SVG authentication verification overlay.
 * Choreographs:
 *   1. 'loading': precision champagne-gold SVG circular buffering ring over obsidian-forest glass
 *   2. 'success': closes the full ring, awakens subtle emerald radial luminance, draws ivory checkmark,
 *                 holds briefly (~700ms), then triggers `onSuccessComplete`
 */
export default function AuthVerificationOverlay({
  phase = 'idle', // 'idle' | 'loading' | 'success'
  mode = 'login', // 'login' | 'register' | '2fa'
  memberName = '',
  onSuccessComplete,
}) {
  const containerRef = useRef(null);
  const glowRef = useRef(null);
  const spinnerGroupRef = useRef(null);
  const progressRingRef = useRef(null);
  const innerAccentRingRef = useRef(null);
  const diamondRef = useRef(null);
  const checkmarkRef = useRef(null);
  const copyRef = useRef(null);

  const activeTweenRef = useRef(null);
  const onCompleteRef = useRef(onSuccessComplete);
  onCompleteRef.current = onSuccessComplete;

  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (phase === 'idle' || !containerRef.current) return undefined;

    // Kill prior phase timeline/tweens in place (no abrupt rotation reset)
    if (activeTweenRef.current) {
      activeTweenRef.current.kill();
      activeTweenRef.current = null;
    }

    const checkEl = checkmarkRef.current;
    const checkLength =
      checkEl && typeof checkEl.getTotalLength === 'function'
        ? checkEl.getTotalLength()
        : 48;

    if (phase === 'loading') {
      if (reducedMotion) {
        gsap.set(containerRef.current, { opacity: 1 });
        gsap.set(progressRingRef.current, {
          strokeDasharray: RING_CIRCUMFERENCE,
          strokeDashoffset: BUFFER_ARC_OFFSET,
        });
        gsap.set(spinnerGroupRef.current, { rotation: -90, svgOrigin: '60 60' });
        gsap.set(diamondRef.current, { opacity: 0.85, scale: 1, svgOrigin: '60 60' });
        gsap.set(innerAccentRingRef.current, { opacity: 0 });
        gsap.set(glowRef.current, { opacity: 0.25, scale: 0.95 });
        gsap.set(checkEl, {
          strokeDasharray: checkLength,
          strokeDashoffset: checkLength,
          opacity: 0,
        });
        return undefined;
      }

      const tl = gsap.timeline();
      activeTweenRef.current = tl;

      gsap.set(checkEl, {
        strokeDasharray: checkLength,
        strokeDashoffset: checkLength,
        opacity: 0,
      });
      gsap.set(innerAccentRingRef.current, { opacity: 0, scale: 0.9, svgOrigin: '60 60' });
      gsap.set(progressRingRef.current, {
        strokeDasharray: RING_CIRCUMFERENCE,
        strokeDashoffset: BUFFER_ARC_OFFSET,
      });

      tl.fromTo(
        containerRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.28, ease: 'power2.out' },
        0
      );

      tl.fromTo(
        glowRef.current,
        { opacity: 0, scale: 0.82 },
        { opacity: 0.28, scale: 0.96, duration: 0.5, ease: 'power2.out' },
        0
      );

      tl.fromTo(
        spinnerGroupRef.current,
        { rotation: -90, svgOrigin: '60 60' },
        {
          rotation: 270,
          svgOrigin: '60 60',
          duration: 1.35,
          repeat: -1,
          ease: 'none',
        },
        0
      );

      tl.fromTo(
        diamondRef.current,
        { opacity: 0.45, scale: 0.94, svgOrigin: '60 60' },
        {
          opacity: 0.95,
          scale: 1.05,
          svgOrigin: '60 60',
          duration: 1.05,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        },
        0
      );

      return () => {
        tl.kill();
      };
    }

    if (phase === 'success') {
      if (reducedMotion) {
        gsap.set(containerRef.current, { opacity: 1 });
        gsap.set(diamondRef.current, { opacity: 0 });
        gsap.set(progressRingRef.current, {
          strokeDasharray: RING_CIRCUMFERENCE,
          strokeDashoffset: 0,
        });
        gsap.set(innerAccentRingRef.current, { opacity: 0.5, scale: 1, svgOrigin: '60 60' });
        gsap.set(glowRef.current, { opacity: 1, scale: 1 });
        gsap.set(checkEl, {
          strokeDasharray: checkLength,
          strokeDashoffset: 0,
          opacity: 1,
        });
        gsap.set(copyRef.current, { opacity: 1, y: 0 });

        const timer = window.setTimeout(() => {
          onCompleteRef.current?.();
        }, 420);
        return () => window.clearTimeout(timer);
      }

      const tl = gsap.timeline();
      activeTweenRef.current = tl;

      gsap.set(containerRef.current, { opacity: 1 });
      gsap.set(checkEl, {
        strokeDasharray: checkLength,
        strokeDashoffset: checkLength,
        opacity: 1,
      });

      // Dismiss diamond pulse smoothly
      tl.to(
        diamondRef.current,
        {
          opacity: 0,
          scale: 0.72,
          svgOrigin: '60 60',
          duration: 0.18,
          ease: 'power2.in',
        },
        0
      );

      // Complete circular buffering arc from its current angle into a full closed ring
      tl.to(
        progressRingRef.current,
        {
          strokeDashoffset: 0,
          duration: 0.38,
          ease: 'power2.out',
        },
        0
      );

      // Emerald + champagne radial luminance bloom
      tl.to(
        glowRef.current,
        {
          opacity: 1,
          scale: 1.06,
          duration: 0.55,
          ease: 'power2.out',
        },
        0.04
      );

      // Subtle inner concentric ring echo
      tl.fromTo(
        innerAccentRingRef.current,
        { opacity: 0, scale: 0.92, svgOrigin: '60 60' },
        { opacity: 0.52, scale: 1, svgOrigin: '60 60', duration: 0.42, ease: 'power2.out' },
        0.14
      );

      // Draw crisp champagne-ivory checkmark (✓) inside the completed ring
      tl.to(
        checkEl,
        {
          strokeDashoffset: 0,
          duration: 0.45,
          ease: 'power3.out',
        },
        0.24
      );

      // Fade-up editorial welcome copy
      tl.fromTo(
        copyRef.current,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, ease: 'power3.out' },
        0.34
      );

      // Brief deliberate confirmation hold (~700ms) before transition
      tl.to({}, { duration: 0.72 });
      tl.call(() => {
        onCompleteRef.current?.();
      });

      return () => {
        tl.kill();
      };
    }

    return undefined;
  }, [phase, reducedMotion]);

  if (phase === 'idle') return null;

  const firstName = memberName?.trim() ? memberName.trim().split(/\s+/)[0] : '';
  const isRegister = mode === 'register';

  const statusLabel = (() => {
    if (phase === 'success') {
      if (isRegister) return 'Membership Activated';
      if (mode === 'passkey') return 'Passkey Verified';
      if (mode === 'otp' || mode === 'mfa' || mode === '2fa') return 'Identity Verified';
      if (mode === 'forgot-password') return 'Request Verified';
      return 'Access Granted';
    }
    if (isRegister) return 'Creating Member Dossier';
    if (mode === 'passkey') return 'Verifying WebAuthn Credential';
    if (mode === 'otp' || mode === 'mfa' || mode === '2fa') return 'Verifying Security Code';
    if (mode === 'forgot-password') return 'Processing Recovery Request';
    return 'Verifying Credentials';
  })();

  const serifTitle = (() => {
    if (phase === 'success') {
      if (isRegister) return `Welcome to Aveora${firstName ? `, ${firstName}` : ''}`;
      if (mode === 'forgot-password') return 'Recovery Confirmed';
      return `Welcome back, ${firstName || 'Member'}`;
    }
    if (isRegister) return 'Establishing Private Dossier';
    if (mode === 'passkey') return 'Awaiting Cryptographic Assertion';
    if (mode === 'otp' || mode === 'mfa' || mode === '2fa') return 'Confirming One-Time Token';
    if (mode === 'forgot-password') return 'Dispatching Verification';
    return 'Authenticating Session';
  })();

  const subCopy =
    phase === 'success'
      ? 'Entering your private workspace'
      : 'Encrypted handshake with Aveora directory';

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-busy={phase === 'loading'}
      className="absolute inset-0 z-20 flex flex-col items-center justify-center px-8 py-10 text-center bg-[#0E1511]/92 backdrop-blur-md select-none"
    >
      {/* Subtle architectural corner hairlines */}
      <div className="pointer-events-none absolute top-4 left-4 w-3 h-3 border-t border-l border-[#C4A77D]/35" />
      <div className="pointer-events-none absolute top-4 right-4 w-3 h-3 border-t border-r border-[#C4A77D]/35" />
      <div className="pointer-events-none absolute bottom-4 left-4 w-3 h-3 border-b border-l border-[#C4A77D]/35" />
      <div className="pointer-events-none absolute bottom-4 right-4 w-3 h-3 border-b border-r border-[#C4A77D]/35" />

      {/* Center Precision SVG Mechanism */}
      <div className="relative flex items-center justify-center mb-7">
        {/* Radial Emerald & Champagne Luminance Glow */}
        <div
          ref={glowRef}
          aria-hidden="true"
          className="absolute -inset-7 rounded-full pointer-events-none opacity-0"
          style={{
            background:
              phase === 'success'
                ? 'radial-gradient(circle, rgba(49, 91, 64, 0.42) 0%, rgba(196, 167, 125, 0.16) 44%, transparent 72%)'
                : 'radial-gradient(circle, rgba(196, 167, 125, 0.16) 0%, transparent 68%)',
          }}
        />

        <svg
          viewBox="0 0 120 120"
          className="relative w-28 h-28"
          aria-hidden="true"
        >
          {/* Outer Fine Dual-Track Reticle Ring */}
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="rgba(196, 167, 125, 0.16)"
            strokeWidth="1"
          />

          {/* 4 Cardinal Watchmaker Micro-Ticks */}
          <line x1="60" y1="5" x2="60" y2="9.5" stroke="rgba(196, 167, 125, 0.36)" strokeWidth="1" />
          <line x1="60" y1="110.5" x2="60" y2="115" stroke="rgba(196, 167, 125, 0.36)" strokeWidth="1" />
          <line x1="5" y1="60" x2="9.5" y2="60" stroke="rgba(196, 167, 125, 0.36)" strokeWidth="1" />
          <line x1="110.5" y1="60" x2="115" y2="60" stroke="rgba(196, 167, 125, 0.36)" strokeWidth="1" />

          {/* Primary Track Ring */}
          <circle
            cx="60"
            cy="60"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(196, 167, 125, 0.14)"
            strokeWidth="1.5"
          />

          {/* Inner Success Accent Echo Ring */}
          <circle
            ref={innerAccentRingRef}
            cx="60"
            cy="60"
            r="36"
            fill="rgba(49, 91, 64, 0.18)"
            stroke="rgba(145, 179, 154, 0.38)"
            strokeWidth="1"
            style={{ opacity: 0 }}
          />

          {/* Rotating / Completing Champagne-Gold Precision Ring */}
          <g ref={spinnerGroupRef}>
            <circle
              ref={progressRingRef}
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="#C4A77D"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={BUFFER_ARC_OFFSET}
            />
          </g>

          {/* Center Loading Diamond Emblem */}
          <g ref={diamondRef}>
            <polygon
              points="60 49 71 60 60 71 49 60"
              fill="rgba(196, 167, 125, 0.08)"
              stroke="#C4A77D"
              strokeWidth="1"
            />
            <circle cx="60" cy="60" r="1.4" fill="#F1F3ED" />
          </g>

          {/* Animated Checkmark Path (Champagne-Ivory) */}
          <path
            ref={checkmarkRef}
            d="M44 61 L55 72 L77 49"
            fill="none"
            stroke="#F1F3ED"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ opacity: 0 }}
          />
        </svg>
      </div>

      {/* Tracked Status Readout & Editorial Greeting */}
      <div ref={copyRef} className="space-y-2 max-w-xs">
        <p className="font-atelier-sans text-[10px] font-medium uppercase tracking-[0.26em] text-[#C4A77D]">
          {statusLabel}
        </p>
        <h2 className="font-atelier font-normal text-2xl sm:text-[28px] leading-tight tracking-[-0.01em] text-[#F1F3ED]">
          {serifTitle}
        </h2>
        <p className="font-atelier-sans text-[11px] tracking-[0.04em] text-[#8E9B90]">
          {subCopy}
        </p>
      </div>
    </div>
  );
}
