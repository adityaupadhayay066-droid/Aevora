import React from 'react';
import { Link } from 'react-router-dom';
import Container from '../ui/Container';
import { openCookieSettings } from '../../utils/cookieConsent';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative z-10 bg-[#05080D] border-t border-white/[0.14] pt-16 pb-12 text-[#B8BEC7] text-sm font-sans">
      <Container>
        <div className="grid grid-cols-2 md:grid-cols-12 gap-10 pb-14 border-b border-white/[0.1]">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-4 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <svg
                className="w-5 h-5 text-[#C7AD85]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 19 21 12 17 5 21 12 2" fill="rgba(199, 173, 133, 0.14)" />
                <circle cx="12" cy="11" r="1.4" fill="#C7AD85" stroke="none" />
              </svg>
              <span className="font-atelier text-2xl tracking-[0.08em] uppercase text-white">
                Aveora
              </span>
            </Link>
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#C7AD85]">
              Travel Beyond Limits
            </p>
            <p className="text-xs text-[#858D99] font-light leading-relaxed max-w-sm">
              Discover extraordinary places and experience the world differently through curated itineraries and verified multi-modal intelligence.
            </p>
          </div>

          {/* Explore */}
          <div className="col-span-1 md:col-span-2 space-y-3">
            <h2 className="text-[10px] uppercase tracking-[0.24em] text-white font-semibold">
              Explore
            </h2>
            <ul className="space-y-2.5 text-xs text-[#B8BEC7]">
              <li>
                <Link to="/destinations" className="hover:text-[#C7AD85] transition-colors">
                  All Indian Sanctuaries
                </Link>
              </li>
              <li>
                <Link to="/destinations/pangong-lake" className="hover:text-[#C7AD85] transition-colors">
                  Pangong Lake — Ladakh
                </Link>
              </li>
              <li>
                <Link to="/destinations/spiti-valley" className="hover:text-[#C7AD85] transition-colors">
                  Spiti Valley — Himachal
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-[#C7AD85] transition-colors">
                  3D Route Atlas
                </Link>
              </li>
            </ul>
          </div>

          {/* Travel & AI */}
          <div className="col-span-1 md:col-span-2 space-y-3">
            <h2 className="text-[10px] uppercase tracking-[0.24em] text-white font-semibold">
              Travel &amp; AI
            </h2>
            <ul className="space-y-2.5 text-xs text-[#B8BEC7]">
              <li>
                <Link to="/book" className="hover:text-[#C7AD85] transition-colors">
                  Book &amp; Plan Trip
                </Link>
              </li>
              <li>
                <Link to="/ai-studio/assistant" className="hover:text-[#C7AD85] transition-colors">
                  AI Assistant
                </Link>
              </li>
              <li>
                <Link to="/ai-studio" className="hover:text-[#C7AD85] transition-colors">
                  AI Studio
                </Link>
              </li>
            </ul>
          </div>

          {/* About & Legal */}
          <div className="col-span-1 md:col-span-2 space-y-3">
            <h2 className="text-[10px] uppercase tracking-[0.24em] text-white font-semibold">
              About &amp; Privacy
            </h2>
            <ul className="space-y-2.5 text-xs text-[#B8BEC7]">
              <li>
                <Link to="/about" className="hover:text-[#C7AD85] transition-colors">
                  Philosophy
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-[#C7AD85] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openCookieSettings}
                  className="hover:text-[#C7AD85] transition-colors cursor-pointer text-left"
                >
                  Cookie Settings
                </button>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#C7AD85] transition-colors">
                  Member Access
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#C7AD85] transition-colors">
                  Private Registration
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Social */}
          <div className="col-span-1 md:col-span-2 space-y-3">
            <h2 className="text-[10px] uppercase tracking-[0.24em] text-white font-semibold">
              Contact
            </h2>
            <ul className="space-y-2.5 text-xs text-[#B8BEC7]">
              <li>
                <a
                  href="mailto:concierge@aveora.travel"
                  className="hover:text-[#C7AD85] transition-colors break-words focus-visible:outline-1 focus-visible:outline-[#C7AD85]"
                >
                  concierge@aveora.travel
                </a>
              </li>
              <li className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[10px] uppercase tracking-[0.18em] text-[#858D99]">
                <Link to="/destinations" className="hover:text-white transition-colors focus-visible:outline-1 focus-visible:outline-[#C7AD85]">
                  Sanctuaries
                </Link>
                <Link to="/explore" className="hover:text-white transition-colors focus-visible:outline-1 focus-visible:outline-[#C7AD85]">
                  Atlas
                </Link>
                <Link to="/ai-studio" className="hover:text-white transition-colors focus-visible:outline-1 focus-visible:outline-[#C7AD85]">
                  Concierge
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#858D99]">
          <p>&copy; {currentYear} Aveora Travel Intelligence. All rights reserved.</p>
          <p className="uppercase tracking-[0.2em] text-[10px]">
            Cinematic Horizons • Verified Routing
          </p>
        </div>
      </Container>
    </footer>
  );
}
