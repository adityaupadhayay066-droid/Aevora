import { useEffect } from 'react';
import gsap from 'gsap';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';

/**
 * Editorial GSAP choreography for Aveora AI Studio pages.
 * Animates `[data-atelier-heading]`, `[data-atelier-rule]`, and `[data-atelier-row]`
 * using a weighted luxury ease while respecting `prefers-reduced-motion`.
 */
export function useAtelierReveal(scopeRef, deps = []) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !scopeRef?.current) return undefined;

    const ctx = gsap.context(() => {
      const headings = scopeRef.current.querySelectorAll('[data-atelier-heading]');
      const rules = scopeRef.current.querySelectorAll('[data-atelier-rule]');
      const rows = scopeRef.current.querySelectorAll('[data-atelier-row]');

      if (headings.length > 0) {
        gsap.from(headings, {
          y: 18,
          opacity: 0,
          duration: 0.85,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }

      if (rules.length > 0) {
        gsap.from(rules, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.95,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
        });
      }

      if (rows.length > 0) {
        gsap.from(rows, {
          y: 14,
          opacity: 0,
          duration: 0.75,
          stagger: 0.055,
          delay: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
    }, scopeRef);

    return () => ctx.revert();
  }, [reducedMotion, ...deps]);
}
