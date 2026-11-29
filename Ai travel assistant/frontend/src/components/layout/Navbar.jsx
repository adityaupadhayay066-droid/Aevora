import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu, X, ArrowRight, ArrowUpRight,
  ChevronDown, LogOut, User as UserIcon, Compass, Sparkles
} from 'lucide-react';
import { useScrollState } from '../../hooks/useScrollState';
import { useAuth } from '../../context/AuthContext';

// Each link needs a unique target, otherwise two links highlight at once.
// NOTE: "Route Map" now points to /explore?view=map — change it to your real route if different.
const navLinks = [
  { name: 'Explore', path: '/explore' },
  { name: 'Destinations', path: '/destinations' },
  { name: 'Route Map', path: '/explore', search: '?view=map' },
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
    <header className="sticky top-0 inset-x-0 z-50 w-full transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 pb-2">
        <nav
          aria-label="TravelIQ Main Navigation"
          className={`rounded-2xl transition-all duration-300 px-5 sm:px-6 py-3 flex items-center justify-between border ${isScrolled
              ? 'bg-[#111A14]/95 backdrop-blur-md border-white/[0.12] shadow-lg'
              : 'bg-[#111A14]/85 backdrop-blur-md border-white/10'
            }`}
        >
          {/* Brand */}
          <Link to="/" className={`flex items-center gap-3 group rounded-lg ${focusRing}`}>
            <div className="w-8 h-8 rounded-lg bg-[#17221A] border border-white/15 flex items-center justify-center transition-colors group-hover:border-[#91B39A]/60">
              <svg
                className="w-[18px] h-[18px] text-[#C4A77D]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2 19 21 12 17 5 21 12 2" fill="rgba(196, 167, 125, 0.20)" />
                <circle cx="12" cy="11" r="1.5" fill="#91B39A" stroke="none" />
              </svg>
            </div>
            <span className="font-display font-semibold text-lg text-[#F1F3ED] tracking-tight">
              Travel<span className="text-[#C4A77D]">IQ</span>
            </span>
          </Link>

          {/* Primary links */}
          <div className="hidden md:flex items-center gap-7">
            {navLinks.map((link) => {
              const active = isActive(link);
              return (
                <Link
                  key={link.name}
                  to={toPath(link)}
                  aria-current={active ? 'page' : undefined}
                  className={`text-sm font-medium transition-colors relative py-1 rounded ${focusRing} ${active ? 'text-[#F1F3ED] font-semibold' : 'text-[#D4DDD6] hover:text-white'
                    }`}
                >
                  {link.name}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#C4A77D] rounded-full" />
                  )}
                </Link>
              );
            })}

            <Link
              to="/ai-assistant"
              aria-current={aiActive ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 text-xs transition-colors py-1 pl-3 border-l border-white/10 ${focusRing} ${aiActive ? 'text-[#C4A77D]' : 'text-[#8F9E93] hover:text-[#C4A77D]'
                }`}
              title="TravelIQ AI Travel Assistant"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>AI Assistant</span>
            </Link>
          </div>

          {/* Auth */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userButtonRef}
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#17221A] hover:bg-[#1D2A21] border border-white/10 hover:border-white/20 transition-all text-xs font-medium cursor-pointer ${focusRing}`}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar />
                  <span className="text-[#F1F3ED] max-w-[180px] truncate text-left font-sans">
                    {user.name || user.email}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#8F9E93] shrink-0 transition-transform ${userMenuOpen ? 'rotate-180' : ''
                      }`}
                  />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#17221A] border border-white/[0.12] p-2 shadow-2xl z-50 animate-in fade-in duration-150"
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
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#D4DDD6] hover:text-white hover:bg-white/5 transition-colors ${focusRing}`}
                    >
                      <UserIcon className="w-4 h-4 text-[#C4A77D]" />
                      <span>Account Profile</span>
                    </Link>
                    <Link
                      role="menuitem"
                      to="/plan"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#D4DDD6] hover:text-white hover:bg-white/5 transition-colors ${focusRing}`}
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
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors mt-1 cursor-pointer ${focusRing}`}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium text-[#D4DDD6] hover:text-white transition-colors ${focusRing}`}
                >
                  Log In
                </Link>
                <Link
                  to="/login?mode=register"
                  className="btn-forest inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm shadow-sm"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Mobile trigger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`p-2 rounded-xl bg-white/5 border border-white/10 text-white ${focusRing}`}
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
            className="fixed inset-0 z-40 bg-black/40 md:hidden cursor-default"
          />
          <div
            id="mobile-nav-drawer"
            className="fixed inset-x-4 top-20 z-50 max-h-[calc(100vh-6rem)] overflow-y-auto bg-[#17221A] border border-white/[0.12] rounded-2xl p-5 shadow-2xl md:hidden animate-in fade-in duration-200"
          >
            <div className="flex flex-col gap-2">
              {isAuthenticated && user && (
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-3 rounded-xl bg-[#1D2A21] border border-white/10 mb-2 flex items-center justify-between"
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
                return (
                  <Link
                    key={link.name}
                    to={toPath(link)}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center justify-between p-3 rounded-xl text-sm font-medium transition-colors hover:bg-white/5 ${active ? 'text-white bg-white/5' : 'text-[#D4DDD6] hover:text-white'
                      }`}
                  >
                    <span>{link.name}</span>
                    <ArrowUpRight className={`w-4 h-4 ${active ? 'text-[#C4A77D]' : 'text-[#8F9E93]'}`} />
                  </Link>
                );
              })}

              <Link
                to="/ai-assistant"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 p-3 rounded-xl text-sm font-medium text-[#91B39A] hover:bg-white/5 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#C4A77D]" />
                <span>AI Assistant</span>
              </Link>

              <div className="h-px bg-white/10 my-2" />

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="w-full text-center py-2.5 rounded-xl text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/20"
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
                    Log In
                  </Link>
                  <Link
                    to="/login?mode=register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-forest text-center py-2.5 text-xs font-medium flex items-center justify-center gap-2"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="w-3.5 h-3.5" />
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