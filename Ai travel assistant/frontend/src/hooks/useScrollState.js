import { useState, useEffect } from 'react';

/**
 * Hook to track whether the user has scrolled past a threshold and whether
 * active window scrolling is currently in progress.
 */
export function useScrollState(threshold = 24, idleDelay = 220) {
  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > threshold : false
  );
  const [isScrolling, setIsScrolling] = useState(false);

  useEffect(() => {
    let ticking = false;
    let stopTimer = null;

    const update = () => {
      const next = window.scrollY > threshold;
      setIsScrolled((prev) => (prev !== next ? next : prev));
      ticking = false;
    };

    const handleScroll = () => {
      setIsScrolling((prev) => (prev ? prev : true));
      if (stopTimer) window.clearTimeout(stopTimer);
      stopTimer = window.setTimeout(() => {
        setIsScrolling(false);
      }, idleDelay);

      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    update();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (stopTimer) window.clearTimeout(stopTimer);
    };
  }, [threshold, idleDelay]);

  return { isScrolled, isScrolling };
}
