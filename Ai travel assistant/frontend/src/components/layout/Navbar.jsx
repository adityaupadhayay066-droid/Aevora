import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu, X, ArrowUpRight,
  ChevronDown, LogOut, User as UserIcon, Compass, ShieldCheck, ShieldAlert
} from 'lucide-react';
import { useScrollState } from '../../hooks/useScrollState';
import { useAuth } from '../../context/AuthContext';
import { useSOS } from '../../context/SOSContext';
import { resolveMediaUrl } from '../../services/api';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

const navLinks = [
  { name: 'Home', path: '/' },
  { name: 'Destinations', path: '/destinations' },
  { name: 'AI Planner', path: '/plan' },
  { name: 'Experiences', path: '/explore' },
  { name: 'AI Studio', path: '/ai-studio', icon: AtelierEmblem },
  { name: 'About', path: '/about' },
];

const LANGUAGES = [
  { code: 'EN', label: 'English' },
  { code: 'JA', label: '日本語' },
  { code: 'HI', label: 'हिन्दी' },
];

const focusRing =
  'focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] focus-visible:ring-offset-0';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [language, setLanguage] = useState('EN');
  const userMenuRef = useRef(null);
  const userButtonRef = useRef(null);
  const langMenuRef = useRef(null);

  const { isScrolled } = useScrollState(16);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { isOpen: isSosOpen, toggleSOS } = useSOS();
  const location = useLocation();

  // Close menus on navigation
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.search]);

  // Escape + outside click
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setUserMenuOpen((open) => {
          if (open) userButtonRef.current?.focus();
          return false;
        });
      }
    };
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, []);

  // Lock page scroll while mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  const isActive = (link) => {
    if (link.path === '/') {
      return location.pathname === '/';
    }
    const onPath =
      location.pathname === link.path ||
      location.pathname.startsWith(`${link.path}/`);
    if (!onPath) return false;
    const moreSpecificMatch = navLinks.some(
      (other) =>
        other.path !== '/' &&
        other.path !== link.path &&
        other.path.startsWith(`${link.path}/`) &&
        (location.pathname === other.path || location.pathname.startsWith(`${other.path}/`))
    );
    if (moreSpecificMatch) return false;
    return true;
  };

  const toPath = (link) => ({ pathname: link.path, search: link.search || '' });
  const initial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();
  const avatarUrl = resolveMediaUrl(user?.profile_image || user?.avatar);

  const Avatar = ({ size = 'w-6 h-6' }) =>
    avatarUrl ? (
      <img src={avatarUrl} alt="" className={`${size} rounded-[2px] object-cover shrink-0`} />
    ) : (
      <div className={`${size} rounded-[2px] bg-[#142219] border border-[#C4A77D]/45 text-[#C4A77D] font-mono text-[11px] flex items-center justify-center shrink-0`}>
        {initial}
      </div>
    );

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 w-full transition-all duration-500 ${
        isScrolled
          ? 'bg-[#05080D]/90 backdrop-blur-md border-b border-white/[0.16] shadow-[0_12px_36px_rgba(0,0,0,0.55)]'
          : 'bg-gradient-to-b from-[#05080D]/75 via-[#05080D]/28 to-transparent border-b border-white/[0.08]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <nav
          aria-label="Aveora Main Navigation"
          className="h-16 sm:h-[68px] flex items-center justify-between"
        >
          {/* Brand Wordmark */}
          <Link to="/" className={`flex items-center gap-2.5 group rounded-[2px] ${focusRing}`}>
            <svg
              className="w-5 h-5 text-[#C4A77D] transition-transform duration-500 group-hover:scale-105"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="12 2 19 21 12 17 5 21 12 2" fill="rgba(196, 167, 125, 0.12)" />
              <circle cx="12" cy="11" r="1.4" fill="#91B39A" stroke="none" />
            </svg>
            <span className="font-atelier font-normal text-[22px] text-[#F1F3ED] tracking-[-0.01em]">
              Ave<span className="italic text-[#C4A77D]">ora</span>
            </span>
          </Link>

          {/* Primary Navigation Links (revealed after sign in / sign up) */}
          {isAuthenticated && user && (
            <div className="hidden lg:flex items-center gap-5 xl:gap-7">
              {navLinks.map((link) => {
                const active = isActive(link);
                const LinkIcon = link.icon;
                return (
                  <Link
                    key={link.name}
                    to={toPath(link)}
                    data-active={active ? 'true' : 'false'}
                    aria-current={active ? 'page' : undefined}
                    className={`atelier-underline inline-flex items-center gap-1.5 font-atelier-sans text-[10.5px] uppercase tracking-[0.2em] transition-colors py-1.5 whitespace-nowrap ${focusRing} ${
                      active
                        ? 'text-[#F1F3ED] font-medium'
                        : 'text-[#8E9B90] hover:text-[#F1F3ED]'
                    }`}
                  >
                    {LinkIcon && <LinkIcon className="w-3 h-3 text-[#C4A77D] shrink-0" />}
                    <span>{link.name}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Auth, Language & SOS Actions */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {/* Compact Language Selector */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-expanded={langMenuOpen}
                aria-label="Select Language"
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-[2px] border border-white/[0.16] bg-[#0B111A]/60 hover:border-[#C7AD85]/60 text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer ${focusRing}`}
              >
                <span>{language}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {langMenuOpen && (
                <div className="absolute right-0 mt-2 w-28 rounded-[2px] bg-[#0B111A]/96 backdrop-blur-md border border-white/[0.18] py-1 shadow-2xl z-50">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => {
                        setLanguage(lang.code);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-[11px] flex items-center justify-between transition-colors cursor-pointer ${
                        language === lang.code
                          ? 'text-[#C7AD85] bg-white/[0.06]'
                          : 'text-[#B8BEC7] hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>{lang.label}</span>
                      <span className="text-[9px] font-mono opacity-70">{lang.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userButtonRef}
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[2px] bg-[#111A14]/90 hover:bg-[#17221A] border border-[#C4A77D]/25 transition-colors text-[11px] font-atelier-sans tracking-[0.06em] cursor-pointer ${focusRing}`}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar />
                  <span className="text-[#F1F3ED] max-w-[140px] truncate text-left">
                    {user.name || user.email}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#8E9B90] shrink-0 transition-transform ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-[2px] bg-[#0E1511]/95 backdrop-blur-md border border-[#C4A77D]/25 p-2 shadow-2xl z-50"
                  >
                    <div className="px-3 py-2.5 border-b border-[#C4A77D]/16 mb-1">
                      <p className="font-atelier text-base text-[#F1F3ED] truncate">{user.name || 'Patron'}</p>
                      <p className="text-[11px] text-[#8E9B90] truncate font-mono mt-0.5">{user.email}</p>
                      {user.role && (
                        <span className="inline-block mt-1.5 text-[9.5px] uppercase tracking-[0.2em] text-[#C4A77D] font-mono">
                          {user.role}
                        </span>
                      )}
                    </div>
                    {isAdmin && (
                      <Link
                        role="menuitem"
                        to="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-[2px] text-xs text-[#C4A77D] bg-[#142219]/60 hover:bg-[#142219] border border-[#C4A77D]/25 transition-colors mb-1.5 ${focusRing}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C4A77D]" />
                          <span>Admin Console</span>
                        </span>
                        <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#91B39A]">
                          ADMIN
                        </span>
                      </Link>
                    )}
                    <Link
                      role="menuitem"
                      to="/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-[2px] text-xs text-[#F1F3ED] hover:bg-[#142219] transition-colors ${focusRing}`}
                    >
                      <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
                      <span>Traveler Dashboard</span>
                    </Link>
                    <Link
                      role="menuitem"
                      to="/dashboard/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-[2px] text-xs text-[#D4DDD6] hover:text-[#F1F3ED] hover:bg-[#142219] transition-colors ${focusRing}`}
                    >
                      <UserIcon className="w-3.5 h-3.5 text-[#C4A77D]" />
                      <span>Account Profile</span>
                    </Link>
                    <Link
                      role="menuitem"
                      to="/plan"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-[2px] text-xs text-[#D4DDD6] hover:text-[#F1F3ED] hover:bg-[#142219] transition-colors ${focusRing}`}
                    >
                      <Compass className="w-3.5 h-3.5 text-[#91B39A]" />
                      <span>My Itineraries</span>
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[2px] text-xs text-[#C98B8B] hover:bg-[#1B1212] transition-colors mt-1 cursor-pointer ${focusRing}`}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-5">
                <Link
                  to="/login"
                  className={`atelier-underline py-1.5 font-atelier-sans text-[10.5px] uppercase tracking-[0.2em] text-[#D4DDD6] hover:text-[#F1F3ED] transition-colors whitespace-nowrap ${focusRing}`}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className={`px-4 py-2 rounded-[2px] bg-[#111A14] hover:bg-[#17221A] border border-[#C4A77D] text-[#F1F3ED] font-atelier-sans text-[10.5px] font-medium uppercase tracking-[0.2em] transition-colors whitespace-nowrap ${focusRing}`}
                >
                  Create Account
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => toggleSOS(e.currentTarget)}
              aria-expanded={isSosOpen}
              aria-controls="aveora-sos-popover"
              aria-label="Open Emergency SOS Dispatch"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border border-[#EF4444]/65 bg-[#DC2626]/20 hover:bg-[#DC2626]/35 text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors whitespace-nowrap cursor-pointer ${focusRing}`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
              <span>SOS</span>
            </button>
          </div>

          {/* Mobile trigger & SOS */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`p-2 rounded-[2px] bg-[#111A14]/90 border border-[#C4A77D]/30 text-[#F1F3ED] ${focusRing}`}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={(e) => toggleSOS(e.currentTarget)}
              aria-expanded={isSosOpen}
              aria-controls="aveora-sos-popover"
              aria-label="Open Emergency SOS Dispatch"
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-[2px] border border-[#EF4444]/65 bg-[#DC2626]/20 text-[10px] font-atelier-sans uppercase tracking-[0.18em] text-[#FFFFFF] cursor-pointer ${focusRing}`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>SOS</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile drawer + backdrop */}
      {mobileMenuOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            tabIndex={-1}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-black/65 lg:hidden cursor-default"
          />
          <div
            id="mobile-nav-drawer"
            className="fixed inset-x-4 top-20 z-50 max-h-[calc(100vh-6rem)] overflow-y-auto bg-[#0E1511] border border-[#C4A77D]/30 rounded-[2px] p-5 shadow-2xl lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {isAuthenticated && user && (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-3 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/20 mb-2 flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-atelier text-base text-[#F1F3ED] truncate">{user.name || 'Account'}</p>
                      <p className="text-xs text-[#8E9B90] font-mono truncate">{user.email}</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#C4A77D] shrink-0" />
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-between p-3 rounded-[2px] bg-[#142219]/75 border border-[#C4A77D]/30 text-[11px] uppercase tracking-[0.2em] text-[#C4A77D] mb-2"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />
                        <span>Admin Console</span>
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#C4A77D]" />
                    </Link>
                  )}
                </>
              )}

              {isAuthenticated && user && (
                <>
                  {navLinks.map((link) => {
                    const active = isActive(link);
                    const LinkIcon = link.icon;
                    return (
                      <Link
                        key={link.name}
                        to={toPath(link)}
                        onClick={() => setMobileMenuOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center justify-between p-3 rounded-[2px] text-[11px] uppercase tracking-[0.2em] transition-colors ${
                          active ? 'text-[#F1F3ED] bg-[#142219]' : 'text-[#8E9B90] hover:text-[#F1F3ED]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          {LinkIcon && <LinkIcon className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />}
                          <span>{link.name}</span>
                        </span>
                        <ArrowUpRight className={`w-4 h-4 ${active ? 'text-[#C4A77D]' : 'text-[#8E9B90]'}`} />
                      </Link>
                    );
                  })}

                  <div className="h-px bg-[#C4A77D]/16 my-3" />
                </>
              )}

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="w-full text-center py-2.5 rounded-[2px] text-[11px] uppercase tracking-[0.2em] text-[#C98B8B] border border-[#9E5A5A]/40"
                >
                  Sign Out
                </button>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2.5 rounded-[2px] border border-[#C4A77D]/25 text-[#D4DDD6] text-[11px] uppercase tracking-[0.2em]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/login?mode=register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2.5 rounded-[2px] bg-[#111A14] border border-[#C4A77D] text-[#F1F3ED] text-[11px] uppercase tracking-[0.2em]"
                  >
                    Create Account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
