import { useState, useEffect } from 'react';

/**
 * Observes whether a container element is near or inside the viewport so
 * off-screen WebGL canvases can pause their render loops completely.
 */
export function useInViewport(ref, rootMargin = '200px') {
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInViewport(entry.isIntersecting);
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inViewport;
}
