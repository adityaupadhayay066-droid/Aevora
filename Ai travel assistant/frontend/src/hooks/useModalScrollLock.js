import { useEffect } from 'react';

let activeModalLocks = 0;
let savedState = null;

/**
 * Ref-counted modal scroll lock that freezes background page scrolling
 * (including Lenis smooth-scroll, wheel, trackpad, and mobile touch)
 * while preserving and restoring the exact scroll position on close/unmount.
 */
export function useModalScrollLock(isOpen) {
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    if (activeModalLocks === 0) {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const html = document.documentElement;
      const body = document.body;

      savedState = {
        scrollY,
        htmlOverflow: html.style.overflow,
        htmlOverscroll: html.style.overscrollBehavior,
        bodyOverflow: body.style.overflow,
        bodyPosition: body.style.position,
        bodyTop: body.style.top,
        bodyWidth: body.style.width,
        bodyOverscroll: body.style.overscrollBehavior,
      };

      try {
        window.__aveoraLenis?.stop?.();
      } catch {
        // Ignore
      }

      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.overflow = 'hidden';
      body.style.position = 'fixed';
      body.style.top = `-${scrollY}px`;
      body.style.width = '100%';
      body.style.overscrollBehavior = 'none';
    }

    activeModalLocks += 1;

    return () => {
      activeModalLocks = Math.max(0, activeModalLocks - 1);
      if (activeModalLocks === 0 && savedState) {
        const {
          scrollY,
          htmlOverflow,
          htmlOverscroll,
          bodyOverflow,
          bodyPosition,
          bodyTop,
          bodyWidth,
          bodyOverscroll,
        } = savedState;
        savedState = null;

        const html = document.documentElement;
        const body = document.body;

        html.style.overflow = htmlOverflow;
        html.style.overscrollBehavior = htmlOverscroll;
        body.style.overflow = bodyOverflow;
        body.style.position = bodyPosition;
        body.style.top = bodyTop;
        body.style.width = bodyWidth;
        body.style.overscrollBehavior = bodyOverscroll;

        window.scrollTo(0, scrollY);
        try {
          window.__aveoraLenis?.start?.();
        } catch {
          // Ignore
        }
      }
    };
  }, [isOpen]);
}
