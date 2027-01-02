import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import {
  OPEN_COOKIE_SETTINGS_EVENT,
  getCookieConsent,
  setCookieConsent,
} from '../../utils/cookieConsent';

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(() => !getCookieConsent());
  const [currentChoice, setCurrentChoice] = useState(() => getCookieConsent()?.choice || null);

  useEffect(() => {
    const handleOpen = () => {
      setCurrentChoice(getCookieConsent()?.choice || null);
      setVisible(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpen);
  }, []);

  if (!visible) return null;

  const handleDecision = (choice) => {
    setCookieConsent(choice);
    setCurrentChoice(choice);
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie Consent Preferences"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-md z-[60] rounded-xl bg-[#0B111A]/95 backdrop-blur-xl border border-[#C7AD85]/35 shadow-[0_24px_64px_rgba(0,0,0,0.85)] p-5 text-[#F1F3ED]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/40 flex items-center justify-center shrink-0">
            <Cookie className="w-3.5 h-3.5 text-[#C7AD85]" aria-hidden="true" />
          </span>
          <h2 className="font-atelier text-base tracking-wide text-white">
            Cookie &amp; Privacy Preferences
          </h2>
        </div>
        {currentChoice && (
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Close cookie preferences"
            className="p-1 rounded-full text-[#858D99] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="mt-2.5 text-xs text-[#B8BEC7] leading-relaxed">
        We use strictly necessary cookies and local storage for authentication, security, and bookings. Optional analytics or non-essential scripts remain disabled unless you click <strong className="text-white">Accept All</strong>.{' '}
        <Link
          to="/privacy-policy"
          className="text-[#C7AD85] hover:underline font-medium"
        >
          Read Privacy Policy
        </Link>
        .
      </p>

      {currentChoice && (
        <p className="mt-2 text-[11px] font-mono text-[#91B39A] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Current setting: {currentChoice === 'all' ? 'All cookies accepted' : 'Essential cookies only'}
          </span>
        </p>
      )}

      <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleDecision('essential')}
          className="flex-1 py-2.5 px-3.5 rounded-[2px] border border-white/[0.2] hover:border-[#C7AD85]/60 text-xs font-medium text-[#E2E6EC] hover:text-white transition-colors cursor-pointer"
        >
          Reject Non-Essential
        </button>
        <button
          type="button"
          onClick={() => handleDecision('all')}
          className="flex-1 py-2.5 px-3.5 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer"
        >
          Accept All
        </button>
      </div>
    </aside>
  );
}
