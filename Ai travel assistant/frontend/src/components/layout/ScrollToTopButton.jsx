import React from 'react';
import { ArrowUp } from 'lucide-react';
import { useScrollState } from '../../hooks/useScrollState';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export default function ScrollToTopButton() {
  const { isScrolled, isScrolling } = useScrollState(320);
  const reducedMotion = usePrefersReducedMotion();
  const visible = isScrolled && !isScrolling;

  const handleScrollTop = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label="Return to top"
      title="Return to top"
      aria-hidden={!visible || undefined}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#060A10]/82 backdrop-blur-[18px] border border-[#C7AD85]/35 hover:border-[#C7AD85]/85 text-[#C7AD85] hover:text-white shadow-[0_14px_34px_rgba(0,0,0,0.6)] transition-all duration-300 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] ${
        reducedMotion ? '' : 'hover:-translate-y-0.5'
      } ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
      <span className="hidden sm:inline font-sans text-[10px] uppercase tracking-[0.2em] font-medium">
        Top
      </span>
    </button>
  );
}
