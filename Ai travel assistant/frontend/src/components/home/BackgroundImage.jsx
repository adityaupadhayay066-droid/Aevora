import React, { useRef, useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

/**
 * BackgroundImage
 * Full-bleed animated background image with:
 * - Fluid cursor-tracking parallax that moves in the direction of the cursor (desktop pointer: fine)
 * - Continuous subtle Ken Burns ambient drift (compositor-only transforms)
 * - Respects prefers-reduced-motion and provides an accessible Pause/Play toggle (WCAG 2.2.2)
 * - Atmospheric gradient and radial vignette overlays for crisp foreground readability
 */
export default function BackgroundImage({
  imageSrc = 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90',
  alt = 'Alpine mountain valley backdrop',
  className = '',
  fixed = true,
  showOverlay = true,
}) {
  const containerRef = useRef(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [isPaused, setIsPaused] = useState(false);
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  // Pause background animation when scrolled past the hero (covered by opaque #0B100D sections)
  useEffect(() => {
    if (!fixed || typeof window === 'undefined') return undefined;

    let ticking = false;
    const checkVisibility = () => {
      const visible = window.scrollY < window.innerHeight * 1.15;
      setIsHeroVisible((prev) => (prev !== visible ? visible : prev));
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(checkVisibility);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    checkVisibility();
    return () => window.removeEventListener('scroll', onScroll);
  }, [fixed]);

  // Listen for OS/browser reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mql.matches);

    const handleChange = (e) => {
      setPrefersReducedMotion(e.matches);
    };

    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  // Smooth Cursor Tracking in the Direction of the Cursor (LERP on Desktop)
  useEffect(() => {
    if (typeof window === 'undefined' || prefersReducedMotion || isPaused || !isHeroVisible) {
      if (containerRef.current && (prefersReducedMotion || isPaused)) {
        containerRef.current.style.transform = 'scale(1.12) translate3d(0px, 0px, 0px)';
      }
      return;
    }

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let rafId = null;

    const handlePointerMove = (e) => {
      // Normalize cursor position from -1 to +1 relative to viewport center
      target.x = (e.clientX / window.innerWidth - 0.5) * 2;
      target.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handlePointerLeave = () => {
      target.x = 0;
      target.y = 0;
    };

    const animateWithCursor = () => {
      const lerp = 0.06;
      current.x += (target.x - current.x) * lerp;
      current.y += (target.y - current.y) * lerp;

      // Move WITH the cursor direction (+x right, +y down)
      // Scale is 1.12 so max +/-36px pan + drift never exposes viewport borders
      const panX = current.x * 36;
      const panY = current.y * 24;
      const tiltY = current.x * 1.8;
      const tiltX = -current.y * 1.4;

      if (containerRef.current) {
        containerRef.current.style.transform = `scale(1.12) translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      }

      rafId = requestAnimationFrame(animateWithCursor);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    rafId = requestAnimationFrame(animateWithCursor);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion, isPaused, isHeroVisible]);

  const motionDisabled = prefersReducedMotion || isPaused || !isHeroVisible;

  return (
    <>
      <div
        className={`${
          fixed ? 'fixed inset-0 z-0' : 'absolute inset-0'
        } w-full h-full overflow-hidden pointer-events-none select-none bg-[#0B100D] ${className}`}
        style={{ perspective: '1200px' }}
        aria-hidden="true"
      >
        {/* Cursor-Tracking Parallax Container */}
        <div
          ref={containerRef}
          className="w-full h-full relative will-change-transform origin-center"
          style={{ transform: 'scale(1.12) translate3d(0px, 0px, 0px)' }}
        >
          {/* Ambient Animated Image Layer */}
          <img
            src={imageSrc}
            alt={alt}
            loading="eager"
            decoding="async"
            data-paused={motionDisabled ? 'true' : 'false'}
            className="bg-ambient-drift w-full h-full object-cover opacity-100"
            style={{
              filter: 'brightness(0.98) contrast(1.06) saturate(1.08)',
            }}
          />
        </div>

        {/* Light, natural readability scrim — keeps mountain peaks & pine forest vivid */}
        {showOverlay && (
          <>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(11, 16, 13, 0.34) 0%, rgba(11, 16, 13, 0.04) 24%, rgba(11, 16, 13, 0.08) 72%, rgba(11, 16, 13, 0.40) 100%)',
              }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(11, 16, 13, 0.14) 0%, transparent 55%, rgba(11, 16, 13, 0.28) 100%)',
              }}
            />
          </>
        )}
      </div>

      {/* Accessible Pause/Play Control for Persistent Background Motion */}
      {!prefersReducedMotion && (
        <button
          type="button"
          onClick={() => setIsPaused((prev) => !prev)}
          aria-label={isPaused ? 'Play background animation' : 'Pause background animation'}
          title={isPaused ? 'Play background motion' : 'Pause background motion'}
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111A14]/75 hover:bg-[#17221A]/90 border border-white/15 hover:border-white/30 text-[11px] font-medium text-[#D4DDD6] hover:text-white backdrop-blur-md shadow-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A77D]"
        >
          {isPaused ? (
            <>
              <Play className="w-3 h-3 text-[#C4A77D]" />
              <span className="hidden sm:inline">Play Backdrop</span>
            </>
          ) : (
            <>
              <Pause className="w-3 h-3 text-[#91B39A]" />
              <span className="hidden sm:inline">Pause Backdrop</span>
            </>
          )}
        </button>
      )}
    </>
  );
}
