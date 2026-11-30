import React, { useRef, useEffect, useState } from 'react';

/**
 * BackgroundVideo
 * Full-bleed video background with:
 * - Fluid cursor parallax pan/tilt with lerp damping on desktop (pointer: fine)
 * - Zero-flash poster fallback
 * - Autoplay & mute guarantees
 * - Reduced-motion & mobile safe (disabled on touch/reduced-motion)
 * - Natural contrast overlays that let the valley, cabin, and alpine scenery flow seamlessly
 */
export default function BackgroundVideo({
  videoSrc = '/videos/video_1.mp4',
  poster = 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90',
  className = '',
  fixed = true,
  showOverlay = true,
}) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Autoplay & Muted guarantees for all browsers (iOS Safari, Chrome, Firefox)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => setIsVideoLoaded(true))
        .catch(() => setIsVideoLoaded(false));
    }
  }, [videoSrc]);

  // Respect user preference for reduced motion
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mql.matches);

    const handleChange = (e) => {
      setPrefersReducedMotion(e.matches);
      if (videoRef.current) {
        if (e.matches) {
          videoRef.current.pause();
        } else {
          videoRef.current.play().catch(() => { });
        }
      }
    };

    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  // Smooth Cursor Parallax with Damping (LERP) on Desktop
  useEffect(() => {
    if (typeof window === 'undefined' || prefersReducedMotion) return;

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    if (!isFinePointer) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let rafId = null;

    const handlePointerMove = (e) => {
      // Normalize cursor coordinates from -1 to 1 relative to window center
      target.x = ((e.clientX / window.innerWidth) - 0.5) * 2;
      target.y = ((e.clientY / window.innerHeight) - 0.5) * 2;
    };

    const handlePointerLeave = () => {
      // Smoothly return to center when pointer leaves the viewport
      target.x = 0;
      target.y = 0;
    };

    const animateParallax = () => {
      // Smooth cinematic damping factor
      const lerp = 0.045;
      current.x += (target.x - current.x) * lerp;
      current.y += (target.y - current.y) * lerp;

      // Pan subtly in opposite direction to mouse (parallax depth effect)
      // Scale is 1.10 so 26px pan never exposes video borders
      const panX = -current.x * 26;
      const panY = -current.y * 18;
      const tiltY = -current.x * 1.5;
      const tiltX = current.y * 1.2;

      if (containerRef.current) {
        containerRef.current.style.transform = `scale(1.10) translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      }

      rafId = requestAnimationFrame(animateParallax);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    rafId = requestAnimationFrame(animateParallax);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      className={`${fixed ? 'fixed inset-0 z-0' : 'absolute inset-0'
        } w-full h-full overflow-hidden pointer-events-none select-none bg-[#0B100D] ${className}`}
      style={{ perspective: '1200px' }}
      aria-hidden="true"
    >
      {/* Parallax Container: scaled 1.10 to allow fluid panning without edge exposure */}
      <div
        ref={containerRef}
        className="w-full h-full relative will-change-transform origin-center transition-transform duration-100 ease-out"
        style={{ transform: 'scale(1.08) translate3d(0, 0, 0)' }}
      >
        {/* 1. Instant Poster Fallback Image (Prevents any blank flash) */}
        <img
          src={poster}
          alt="Alpine mountain valley backdrop"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${isVideoLoaded && !prefersReducedMotion ? 'opacity-0' : 'opacity-100'
            }`}
          loading="eager"
        />

        {/* 2. Full-bleed Living Background Video */}
        {!prefersReducedMotion && (
          <video
            ref={videoRef}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            poster={poster}
            onLoadedData={() => setIsVideoLoaded(true)}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${isVideoLoaded ? 'opacity-95' : 'opacity-0'
              }`}
            style={{
              filter: 'brightness(0.88) contrast(1.05) saturate(1.06)',
            }}
          >
            <source src={videoSrc} type="video/mp4" />
          </video>
        )}
      </div>

      {/* 3. Refined Atmospheric Contrast Overlays:
          Soft and natural, avoiding hard horizontal cuts so the lower valley and cabins stay visible */}
      {showOverlay && (
        <>
          {/* Subtle top navigation scrim */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, rgba(11, 16, 13, 0.40) 0%, rgba(11, 16, 13, 0.05) 30%, rgba(11, 16, 13, 0.10) 70%, rgba(11, 16, 13, 0.45) 100%)',
            }}
          />

          {/* Soft ambient radial vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 40%, transparent 45%, rgba(11, 16, 13, 0.20) 75%, rgba(11, 16, 13, 0.55) 100%)',
            }}
          />
        </>
      )}
    </div>
  );
}
