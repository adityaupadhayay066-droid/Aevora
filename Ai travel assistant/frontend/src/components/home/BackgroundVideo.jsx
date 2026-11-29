import React, { useRef, useEffect, useState } from 'react';

/**
 * BackgroundVideo
 * Renders full-bleed, high-performance ambient video background
 * with zero-flash poster fallback, autoplay guarantees, reduced-motion compliance,
 * and balanced contrast overlays for crisp text readability.
 */
export default function BackgroundVideo({
  videoSrc = '/videos/video_1.mp4',
  poster = 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90',
  className = '',
  fixed = false,
  showOverlay = true,
}) {
  const videoRef = useRef(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Autoplay & Muted guarantees for all browsers (iOS Safari, Chrome, Firefox)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Hardcode muted properties directly on DOM element to bypass strict mobile autoplay blocks
    video.muted = true;
    video.defaultMuted = true;

    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsVideoLoaded(true);
        })
        .catch(() => {
          // If browser strictly prevents autoplay until user gesture, poster image stays visible
          setIsVideoLoaded(false);
        });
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
          videoRef.current.play().catch(() => {});
        }
      }
    };

    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  return (
    <div
      className={`${
        fixed ? 'fixed inset-0 z-0' : 'absolute inset-0'
      } w-full h-full overflow-hidden pointer-events-none select-none bg-[#0B100D] ${className}`}
      aria-hidden="true"
    >
      {/* 1. Instant Poster Fallback Image (Eliminates any blank flash before video buffer loads) */}
      <img
        src={poster}
        alt="Alpine mountain valley backdrop"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 scale-[1.02] ${
          isVideoLoaded && !prefersReducedMotion ? 'opacity-0' : 'opacity-100'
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
          className={`absolute inset-0 w-full h-full object-cover scale-[1.02] transition-opacity duration-1000 ${
            isVideoLoaded ? 'opacity-90' : 'opacity-0'
          }`}
          style={{
            filter: 'brightness(0.86) contrast(1.06) saturate(1.05)',
          }}
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      )}

      {/* 3. Refined Atmospheric Contrast & Vignette Overlays (Ensures text contrast without obscuring alpine movement) */}
      {showOverlay && (
        <>
          {/* Top Subtle Sky Shading (enhances top navigation & frame header contrast) */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(to bottom, rgba(11, 16, 13, 0.25) 0%, rgba(11, 16, 13, 0.05) 30%, rgba(11, 16, 13, 0.20) 70%, rgba(11, 16, 13, 0.65) 100%)',
            }}
          />

          {/* Natural Ambient Radial Vignette */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 38%, transparent 45%, rgba(11, 16, 13, 0.25) 75%, rgba(11, 16, 13, 0.60) 100%)',
            }}
          />
        </>
      )}
    </div>
  );
}
