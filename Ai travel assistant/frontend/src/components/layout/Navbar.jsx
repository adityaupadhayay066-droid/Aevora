import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu, X, ArrowUpRight, Sparkles,
  ChevronDown, LogOut, User as UserIcon, Compass
} from 'lucide-react';
import { useScrollState } from '../../hooks/useScrollState';
import { useAuth } from '../../context/AuthContext';

const navLinks = [
  { name: 'Explore', path: '/explore' },
  { name: 'Destinations', path: '/destinations' },
  { name: 'Route Map', path: '/explore', search: '?view=map' },
  { name: 'AI Studio', path: '/ai-studio', icon: Sparkles },
  { name: 'Concierge', path: '/ai-assistant' },
  { name: 'About', path: '/about' },
];

const focusRing =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A77D] focus-visible:ring-offset-0';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const userButtonRef = useRef(null);

  const { isScrolled } = useScrollState(16);
  const { user, isAuthenticated, logout } = useAuth();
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
          if (open) userButtonRef.current?.focus(); // return focus to the trigger
          return false;
        });
      }
    };
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, []);

  // Lock page scroll while the mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  // Active if path matches (including nested routes) and, when a link has a query, the query matches too
  const isActive = (link) => {
    const onPath =
      location.pathname === link.path ||
      location.pathname.startsWith(`${link.path}/`);
    if (!onPath) return false;
    if (link.search) return location.search.includes(link.search.replace('?', ''));
    // plain "Explore" shouldn't stay active when "Route Map" is the current view
    const mapLink = navLinks.find((l) => l.path === link.path && l.search);
    if (mapLink && location.search.includes(mapLink.search.replace('?', ''))) return false;
    return true;
  };

  const toPath = (link) => ({ pathname: link.path, search: link.search || '' });
  const aiActive = location.pathname.startsWith('/ai-assistant');
  const initial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();

  const Avatar = ({ size = 'w-6 h-6' }) =>
    user?.avatar ? (
      <img src={user.avatar} alt="" className={`${size} rounded-lg object-cover shrink-0`} />
    ) : (
      <div className={`${size} rounded-lg bg-[#315B40] text-white font-semibold text-xs flex items-center justify-center shrink-0`}>
        {initial}
      </div>
    );

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 w-full transition-all duration-300 ${
        isScrolled
          ? 'bg-[#0B100D]/92 backdrop-blur-md border-b border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.35)]'
          : 'bg-gradient-to-b from-[#0B100D]/75 via-[#0B100D]/30 to-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <nav
          aria-label="Aveora Main Navigation"
          className="h-16 sm:h-[68px] flex items-center justify-between"
        >
          {/* Brand Wordmark */}
          <Link to="/" className={`flex items-center gap-2.5 group rounded-md ${focusRing}`}>
            <svg
              className="w-5 h-5 text-[#C4A77D] transition-transform duration-300 group-hover:scale-105"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="12 2 19 21 12 17 5 21 12 2" fill="rgba(196, 167, 125, 0.16)" />
              <circle cx="12" cy="11" r="1.4" fill="#91B39A" stroke="none" />
            </svg>
            <span className="font-display font-semibold text-[18px] text-[#F1F3ED] tracking-[-0.02em]">
              Ave<span className="text-[#C4A77D]">ora</span>
            </span>
          </Link>

          {/* Primary Navigation Links */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => {
              const active = isActive(link);
              const LinkIcon = link.icon;
              return (
                <Link
                  key={link.name}
                  to={toPath(link)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 text-[13.5px] tracking-[0.01em] transition-colors relative py-1.5 rounded ${focusRing} ${
                    active
                      ? 'text-white font-semibold'
                      : 'text-[#D4DDD6]/90 hover:text-white font-medium'
                  }`}
                >
                  {LinkIcon && <LinkIcon className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />}
                  <span>{link.name}</span>
                  {active && (
                    <span className="absolute -bottom-0.5 left-0 right-0 h-[1.5px] bg-[#C4A77D]" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Auth Actions */}
          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userButtonRef}
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-xs font-medium cursor-pointer ${focusRing}`}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar />
                  <span className="text-[#F1F3ED] max-w-[160px] truncate text-left font-sans">
                    {user.name || user.email}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#8F9E93] shrink-0 transition-transform ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-xl bg-[#111A14] border border-white/12 p-2 shadow-2xl z-50 animate-in fade-in duration-150"
                  >
                    <div className="px-3 py-2.5 border-b border-white/10 mb-1">
                      <p className="text-xs font-semibold text-white truncate">{user.name || 'Account'}</p>
                      <p className="text-[11px] text-[#8F9E93] truncate font-mono mt-0.5">{user.email}</p>
                      {user.role && (
                        <span className="inline-block mt-1.5 text-[9px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#C4A77D] font-mono">
                          {user.role}
                        </span>
                      )}
                    </div>
                    <Link
                      role="menuitem"
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#D4DDD6] hover:text-white hover:bg-white/5 transition-colors ${focusRing}`}
                    >
                      <UserIcon className="w-4 h-4 text-[#C4A77D]" />
                      <span>Account Profile</span>
                    </Link>
                    <Link
                      role="menuitem"
                      to="/plan"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#D4DDD6] hover:text-white hover:bg-white/5 transition-colors ${focusRing}`}
                    >
                      <Compass className="w-4 h-4 text-[#91B39A]" />
                      <span>My Itineraries</span>
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors mt-1 cursor-pointer ${focusRing}`}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className={`px-3 py-1.5 text-[13.5px] font-medium text-[#D4DDD6] hover:text-white transition-colors rounded ${focusRing}`}
                >
                  Sign in
                </Link>
                <Link
                  to="/login?mode=register"
                  className={`px-4 py-2 rounded-lg bg-[#F1F3ED] hover:bg-white text-[#0B100D] text-[13.5px] font-semibold transition-colors shadow-sm ${focusRing}`}
                >
                  Create account
                </Link>
              </div>
            )}
          </div>

          {/* Mobile trigger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`p-2 rounded-lg bg-white/10 border border-white/15 text-white ${focusRing}`}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile drawer + backdrop (tap outside to close) */}
      {mobileMenuOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            tabIndex={-1}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 md:hidden cursor-default"
          />
          <div
            id="mobile-nav-drawer"
            className="fixed inset-x-4 top-20 z-50 max-h-[calc(100vh-6rem)] overflow-y-auto bg-[#111A14] border border-white/12 rounded-xl p-5 shadow-2xl md:hidden animate-in fade-in duration-200"
          >
            <div className="flex flex-col gap-1.5">
              {isAuthenticated && user && (
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-3 rounded-lg bg-[#17221A] border border-white/10 mb-2 flex items-center justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{user.name || 'Account'}</p>
                    <p className="text-xs text-[#8F9E93] font-mono truncate">{user.email}</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#C4A77D] shrink-0" />
                </Link>
              )}

              {navLinks.map((link) => {
                const active = isActive(link);
                const LinkIcon = link.icon;
                return (
                  <Link
                    key={link.name}
                    to={toPath(link)}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center justify-between p-3 rounded-lg text-sm font-medium transition-colors hover:bg-white/5 ${
                      active ? 'text-white bg-white/5' : 'text-[#D4DDD6] hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {LinkIcon && <LinkIcon className="w-4 h-4 text-[#C4A77D] shrink-0" />}
                      <span>{link.name}</span>
                    </span>
                    <ArrowUpRight className={`w-4 h-4 ${active ? 'text-[#C4A77D]' : 'text-[#8F9E93]'}`} />
                  </Link>
                );
              })}

              <div className="h-px bg-white/10 my-2" />

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="w-full text-center py-2.5 rounded-lg text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/20"
                >
                  Log Out
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-ghost-dark text-center py-2.5 text-xs font-medium"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/login?mode=register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 rounded-lg bg-[#F1F3ED] text-[#0B100D] text-center text-xs font-semibold"
                  >
                    Create account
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