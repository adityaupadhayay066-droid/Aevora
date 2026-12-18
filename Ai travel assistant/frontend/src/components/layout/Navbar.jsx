import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Compass,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useScrollState } from '../../hooks/useScrollState';
import { useAuth } from '../../context/AuthContext';
import { useSOS } from '../../context/SOSContext';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { resolveMediaUrl, walletApi } from '../../services/api';
import { destinationsCollection } from '../../data/destinationsData';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';
import WalletPopover, { formatINR } from '../wallet/WalletPopover';

const PUBLIC_NAV_LINKS = [
  { name: 'Home', path: '/' },
  { name: 'Book Trip', path: '/book' },
  { name: 'Destinations', path: '/destinations', hasDropdown: true },
  { name: 'Route Explorer', path: '/explore' },
  { name: 'AI Studio', path: '/ai-studio', icon: Sparkles, isAiStudio: true },
  { name: 'About', path: '/about' },
];

const DASHBOARD_NAV_LINKS = [
  { name: 'Home', path: '/' },
  { name: 'Book Trip', path: '/book' },
  { name: 'Destinations', path: '/destinations', hasDropdown: true },
  { name: 'My Trips', path: '/dashboard/trips' },
  { name: 'AI Studio', path: '/ai-studio', icon: Sparkles, isAiStudio: true },
];

const focusRing =
  'focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] focus-visible:ring-offset-0';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [destMenuOpen, setDestMenuOpen] = useState(false);
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const [walletData, setWalletData] = useState(null);
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false });

  const navShellRef = useRef(null);
  const userMenuRef = useRef(null);
  const userButtonRef = useRef(null);
  const destMenuRef = useRef(null);
  const walletMenuRef = useRef(null);
  const mobileWalletRef = useRef(null);
  const mobileWalletPopoverRef = useRef(null);
  const destHoverTimerRef = useRef(null);

  const { isScrolled } = useScrollState(40);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { isOpen: isSosOpen, toggleSOS } = useSOS();
  const reducedMotion = usePrefersReducedMotion();
  const location = useLocation();

  const previewDestinations = useMemo(() => destinationsCollection.slice(0, 6), []);

  const isDashboardRoute = location.pathname.startsWith('/dashboard');
  const isWorkspaceHeader =
    location.pathname.startsWith('/ai-studio') ||
    (isDashboardRoute && location.pathname !== '/dashboard');
  const NAV_LINKS = isDashboardRoute ? DASHBOARD_NAV_LINKS : PUBLIC_NAV_LINKS;
  const brandTarget = isWorkspaceHeader
    ? '/ai-studio'
    : isAuthenticated && isDashboardRoute
    ? '/dashboard'
    : '/';

  const fetchWallet = useCallback(async () => {
    if (!isAuthenticated) {
      setWalletData(null);
      setWalletTransactions([]);
      setWalletError('');
      return;
    }
    setWalletLoading(true);
    setWalletError('');
    try {
      const res = await walletApi.getWallet();
      setWalletData(res.data?.wallet || null);
      setWalletTransactions(res.data?.transactions || []);
    } catch (err) {
      setWalletError(err.response?.data?.message || 'Unable to load wallet.');
    } finally {
      setWalletLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchWallet();
    const onSync = () => fetchWallet();
    window.addEventListener('aveora:data-changed', onSync);
    return () => window.removeEventListener('aveora:data-changed', onSync);
  }, [fetchWallet]);

  const handleWalletUpdated = useCallback((updatedWallet, newTx) => {
    setWalletData(updatedWallet);
    if (newTx) {
      setWalletTransactions((prev) => [newTx, ...prev].slice(0, 25));
    }
    window.dispatchEvent(new CustomEvent('aveora:data-changed'));
  }, []);

  // Close open popovers when scrolling hides the floating landing navbar
  useEffect(() => {
    if (!isScrolled || isWorkspaceHeader) return;
    setUserMenuOpen(false);
    setDestMenuOpen(false);
    setWalletMenuOpen(false);
  }, [isScrolled, isWorkspaceHeader]);

  // Close open popovers on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    setDestMenuOpen(false);
    setWalletMenuOpen(false);
  }, [location.pathname, location.search]);

  // Escape & outside pointerdown dismissal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setDestMenuOpen(false);
        setWalletMenuOpen(false);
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
      if (destMenuRef.current && !destMenuRef.current.contains(e.target)) {
        setDestMenuOpen(false);
      }
      const inDesktopWallet = walletMenuRef.current?.contains(e.target);
      const inMobileWallet = mobileWalletRef.current?.contains(e.target);
      const inMobilePopover = mobileWalletPopoverRef.current?.contains(e.target);
      if (!inDesktopWallet && !inMobileWallet && !inMobilePopover) {
        setWalletMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, []);

  // Lock body scroll while mobile menu is open
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  // Very subtle 3D perspective tilt on fine pointers
  const handleShellPointerMove = (e) => {
    if (reducedMotion || destMenuOpen || userMenuOpen || walletMenuOpen) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return;
    const el = navShellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rx: Number((-ny * 1.15).toFixed(2)),
      ry: Number((nx * 1.15).toFixed(2)),
      hovered: true,
    });
  };

  const handleShellPointerLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false });
  };

  const openDestMenu = () => {
    if (destHoverTimerRef.current) clearTimeout(destHoverTimerRef.current);
    setDestMenuOpen(true);
  };

  const scheduleCloseDestMenu = () => {
    if (destHoverTimerRef.current) clearTimeout(destHoverTimerRef.current);
    destHoverTimerRef.current = window.setTimeout(() => {
      setDestMenuOpen(false);
    }, 150);
  };

  const isActive = (link) => {
    if (link.path === '/') return location.pathname === '/';
    const onPath =
      location.pathname === link.path || location.pathname.startsWith(`${link.path}/`);
    if (!onPath) return false;
    const moreSpecific = NAV_LINKS.some(
      (other) =>
        other.path !== '/' &&
        other.path !== link.path &&
        other.path.startsWith(`${link.path}/`) &&
        (location.pathname === other.path || location.pathname.startsWith(`${other.path}/`))
    );
    return !moreSpecific;
  };

  const initial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();
  const avatarUrl = resolveMediaUrl(user?.profile_image || user?.avatar);

  const Avatar = ({ size = 'w-6 h-6' }) =>
    avatarUrl ? (
      <img src={avatarUrl} alt="" className={`${size} rounded-full object-cover shrink-0`} />
    ) : (
      <div
        className={`${size} rounded-full bg-[#142219] border border-[#C7AD85]/50 text-[#C7AD85] font-mono text-[10.5px] flex items-center justify-center shrink-0`}
      >
        {initial}
      </div>
    );

  return (
    <>
      <header
        aria-hidden={(!isWorkspaceHeader && isScrolled) || undefined}
        inert={(!isWorkspaceHeader && isScrolled) ? '' : undefined}
        className={
          isWorkspaceHeader
            ? 'fixed top-0 inset-x-0 z-50 w-full h-16 bg-[#060A10]/95 backdrop-blur-xl border-b border-white/[0.10] pointer-events-auto'
            : `fixed top-0 inset-x-0 z-50 w-full px-3 sm:px-6 pt-3 sm:pt-4 transition-all duration-400 pointer-events-none ${
                isScrolled ? '-translate-y-full opacity-0' : 'opacity-100'
              }`
        }
      >
      <div
        ref={navShellRef}
        onPointerMove={isWorkspaceHeader ? undefined : handleShellPointerMove}
        onPointerLeave={isWorkspaceHeader ? undefined : handleShellPointerLeave}
        style={
          isWorkspaceHeader
            ? undefined
            : {
                transform: reducedMotion
                  ? undefined
                  : `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
                transition: tilt.hovered
                  ? 'transform 120ms ease-out, background-color 400ms ease, border-color 350ms ease, box-shadow 350ms ease'
                  : 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1), background-color 400ms ease, border-color 350ms ease, box-shadow 350ms ease',
              }
        }
        className={
          isWorkspaceHeader
            ? 'h-full w-full'
            : `relative mx-auto max-w-[1260px] rounded-full backdrop-blur-[22px] border transition-all bg-[#060A10]/68 border-[#C7AD85]/22 hover:border-[#C7AD85]/42 shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_14px_38px_rgba(0,0,0,0.48)] ${
                isScrolled ? 'pointer-events-none' : 'pointer-events-auto'
              }`
        }
      >
        {!isWorkspaceHeader && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#C7AD85]/45 to-transparent"
          />
        )}

        <nav
          aria-label={isWorkspaceHeader ? 'Aveora Workspace Header' : 'Aveora Main Navigation'}
          className={
            isWorkspaceHeader
              ? 'h-full flex items-center justify-between gap-3 px-4 sm:px-6'
              : `flex items-center justify-between gap-3 px-4 sm:px-6 transition-all duration-300 ${
                  isScrolled ? 'h-12 sm:h-[54px]' : 'h-14 sm:h-[60px]'
                }`
          }
        >
          {/* Left: Clickable Aveora Emblem & Wordmark */}
          <Link
            to={brandTarget}
            className={`flex items-center gap-2.5 group rounded-full py-1 pr-2 shrink-0 ${focusRing}`}
          >
            <svg
              className="w-5 h-5 text-[#C7AD85] transition-transform duration-500 group-hover:scale-105"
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
            <span className="font-atelier font-normal text-[21px] sm:text-[22px] text-white tracking-[-0.01em]">
              Ave<span className="italic text-[#C7AD85]">ora</span>
            </span>
          </Link>

          {/* Center: Horizontal Navigation Links (ONLY rendered on non-sidebar public views) */}
          {!isWorkspaceHeader && (
            <div className="hidden lg:flex items-center justify-center gap-4 xl:gap-6 min-w-0">
            {NAV_LINKS.map((link) => {
              const active = isActive(link);
              const LinkIcon = link.icon;

              if (link.hasDropdown) {
                return (
                  <div
                    key={link.name}
                    ref={destMenuRef}
                    className="relative"
                    onMouseEnter={openDestMenu}
                    onMouseLeave={scheduleCloseDestMenu}
                  >
                    <div className="flex items-center gap-0.5">
                      <Link
                        to={link.path}
                        aria-current={active ? 'page' : undefined}
                        className={`relative inline-flex items-center gap-1 py-1.5 font-sans text-[10.5px] lg:text-[11px] uppercase tracking-[0.16em] whitespace-nowrap transition-all duration-200 ${
                          reducedMotion ? '' : 'hover:-translate-y-0.5'
                        } ${focusRing} ${
                          active ? 'text-white font-medium' : 'text-[#B8BEC7] hover:text-white'
                        }`}
                      >
                        <span>{link.name}</span>
                        {active && (
                          <motion.span
                            layoutId="navbarActiveUnderline"
                            className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C7AD85] rounded-full"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          />
                        )}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDestMenuOpen((v) => !v)}
                        aria-expanded={destMenuOpen}
                        aria-controls="aveora-destinations-preview"
                        aria-label="Toggle Destinations Preview"
                        className={`p-1 text-[#B8BEC7] hover:text-[#C7AD85] transition-colors cursor-pointer rounded-full ${focusRing}`}
                      >
                        <ChevronDown
                          className={`w-3 h-3 transition-transform duration-200 ${
                            destMenuOpen ? 'rotate-180 text-[#C7AD85]' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {/* Animated Destinations Preview Dropdown with Real Photography */}
                    <AnimatePresence>
                      {destMenuOpen && (
                        <motion.div
                          id="aveora-destinations-preview"
                          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute left-1/2 -translate-x-1/2 top-full mt-4 w-[540px] max-w-[90vw] rounded-2xl bg-[#070C12]/92 backdrop-blur-[24px] border border-[#C7AD85]/28 p-4 shadow-[0_28px_70px_rgba(0,0,0,0.8)] z-50"
                        >
                          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.1]">
                            <span className="text-[10px] font-sans uppercase tracking-[0.24em] text-[#C7AD85]">
                              Curated Indian Sanctuaries
                            </span>
                            <Link
                              to="/destinations"
                              onClick={() => setDestMenuOpen(false)}
                              className="inline-flex items-center gap-1.5 text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] hover:text-white transition-colors"
                            >
                              <span>View All {destinationsCollection.length}</span>
                              <ArrowRight className="w-3 h-3 text-[#C7AD85]" />
                            </Link>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {previewDestinations.map((dest) => (
                              <Link
                                key={dest.id}
                                to={dest.slug}
                                onClick={() => setDestMenuOpen(false)}
                                className="group/item relative h-28 rounded-xl overflow-hidden bg-[#0B111A] border border-white/[0.12] hover:border-[#C7AD85]/60 transition-colors"
                              >
                                <img
                                  src={dest.image}
                                  alt={dest.name}
                                  loading="lazy"
                                  className={`absolute inset-0 w-full h-full object-cover ${
                                    reducedMotion
                                      ? ''
                                      : 'transition-transform duration-700 group-hover/item:scale-105'
                                  }`}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-[#05080D] via-[#05080D]/40 to-transparent" />
                                <div className="relative z-10 h-full p-2.5 flex flex-col justify-end">
                                  <span className="text-[9px] font-sans uppercase tracking-[0.18em] text-[#C7AD85] truncate">
                                    {dest.region}
                                  </span>
                                  <span className="font-atelier text-base text-white leading-tight truncate">
                                    {dest.name}
                                  </span>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              return (
                <Link
                  key={link.name}
                  to={link.path}
                  aria-current={active ? 'page' : undefined}
                  className={
                    link.isAiStudio
                      ? `relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-sans text-[10.5px] lg:text-[11px] uppercase tracking-[0.16em] whitespace-nowrap transition-all duration-200 ${
                          reducedMotion ? '' : 'hover:-translate-y-0.5'
                        } ${focusRing} ${
                          active
                            ? 'border-[#C7AD85] bg-[#C7AD85]/20 text-[#F5F2EA] font-medium'
                            : 'border-[#C7AD85]/35 bg-[#C7AD85]/10 text-[#C7AD85] hover:border-[#C7AD85]/70 hover:bg-[#C7AD85]/18 hover:text-[#F5F2EA]'
                        }`
                      : `relative inline-flex items-center gap-1.5 py-1.5 font-sans text-[10.5px] lg:text-[11px] uppercase tracking-[0.16em] whitespace-nowrap transition-all duration-200 ${
                          reducedMotion ? '' : 'hover:-translate-y-0.5'
                        } ${focusRing} ${
                          active ? 'text-white font-medium' : 'text-[#B8BEC7] hover:text-white'
                        }`
                  }
                >
                  {LinkIcon && <LinkIcon className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />}
                  <span>{link.name}</span>
                  {active && !link.isAiStudio && (
                    <motion.span
                      layoutId="navbarActiveUnderline"
                      className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C7AD85] rounded-full"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                </Link>
              );
            })}
            </div>
          )}

          {/* Right: Wallet, Profile / Auth & SOS Button (Always visible on SaaS workspace header, lg+ on marketing bar) */}
          <div
            className={`${
              isWorkspaceHeader ? 'flex' : 'hidden lg:flex'
            } items-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0`}
          >
            {/* Wallet Pill & Popover */}
            <div className="relative" ref={walletMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setWalletMenuOpen((v) => {
                    const next = !v;
                    if (next && isAuthenticated) fetchWallet();
                    return next;
                  });
                  setUserMenuOpen(false);
                  setDestMenuOpen(false);
                }}
                aria-expanded={walletMenuOpen}
                aria-label="Open Aveora Wallet"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border transition-colors text-[10px] font-sans uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer ${focusRing} ${
                  walletMenuOpen
                    ? 'border-[#C7AD85]/70 bg-[#C7AD85]/15 text-white'
                    : 'border-[#C7AD85]/30 bg-white/[0.04] hover:border-[#C7AD85]/60 text-[#E5E7EB] hover:text-white'
                }`}
              >
                <Wallet className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
                <span className={isWorkspaceHeader && !isAuthenticated ? 'hidden sm:inline' : ''}>
                  {isAuthenticated && walletData
                    ? formatINR(walletData.balance)
                    : 'Wallet'}
                </span>
              </button>

              {walletMenuOpen && (
                <div className="fixed inset-x-3 top-20 flex justify-center md:block md:inset-x-auto md:top-auto md:absolute md:right-0 md:mt-3 z-50">
                  <WalletPopover
                    isAuthenticated={isAuthenticated}
                    wallet={walletData}
                    transactions={walletTransactions}
                    loading={walletLoading}
                    error={walletError}
                    onRefresh={fetchWallet}
                    onWalletUpdated={handleWalletUpdated}
                    onClose={() => setWalletMenuOpen(false)}
                  />
                </div>
              )}
            </div>

            {isAuthenticated && user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userButtonRef}
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-[#C7AD85]/30 transition-colors text-[11px] font-sans cursor-pointer ${focusRing}`}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar />
                  <span className="text-white max-w-[100px] lg:max-w-[130px] truncate hidden lg:inline">
                    {user.name || user.email}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#B8BEC7] shrink-0 transition-transform ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-3 w-64 rounded-2xl bg-[#070C12]/95 backdrop-blur-xl border border-[#C7AD85]/28 p-2 shadow-2xl z-50"
                  >
                    <div className="px-3 py-2.5 border-b border-[#C7AD85]/18 mb-1">
                      <p className="font-atelier text-base text-white truncate">
                        {user.name || 'Patron'}
                      </p>
                      <p className="text-[11px] text-[#858D99] truncate font-mono mt-0.5">
                        {user.email}
                      </p>
                      {user.role && (
                        <span className="inline-block mt-1.5 text-[9.5px] uppercase tracking-[0.2em] text-[#C7AD85] font-mono">
                          {user.role}
                        </span>
                      )}
                    </div>

                    {isAdmin && (
                      <Link
                        role="menuitem"
                        to="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs text-[#C7AD85] bg-[#101A14]/80 hover:bg-[#142219] border border-[#C7AD85]/25 transition-colors mb-1.5 ${focusRing}`}
                      >
                        <span className="flex items-center gap-2.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C7AD85]" />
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
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white hover:bg-white/[0.06] transition-colors ${focusRing}`}
                    >
                      <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>Traveler Dashboard</span>
                    </Link>

                    <Link
                      role="menuitem"
                      to="/dashboard/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#B8BEC7] hover:text-white hover:bg-white/[0.06] transition-colors ${focusRing}`}
                    >
                      <UserIcon className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>Account Profile</span>
                    </Link>

                    <Link
                      role="menuitem"
                      to="/ai-studio"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#B8BEC7] hover:text-white hover:bg-white/[0.06] transition-colors ${focusRing}`}
                    >
                      <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>AI Studio</span>
                    </Link>

                    <Link
                      role="menuitem"
                      to="/book"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#B8BEC7] hover:text-white hover:bg-white/[0.06] transition-colors ${focusRing}`}
                    >
                      <Compass className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>Book a Trip</span>
                    </Link>

                    <Link
                      role="menuitem"
                      to="/dashboard/sos-history"
                      onClick={() => setUserMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#FCA5A5] hover:text-white hover:bg-[#1E0E12] transition-colors ${focusRing}`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
                      <span>SOS History</span>
                    </Link>

                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#FCA5A5] hover:bg-[#1E0E12] transition-colors mt-1 cursor-pointer ${focusRing}`}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className={`px-2 sm:px-3 py-1.5 rounded-full font-sans text-[10px] sm:text-[10.5px] uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#B8BEC7] hover:text-white transition-colors whitespace-nowrap ${focusRing}`}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className={`px-3 sm:px-4 py-1.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-sans text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.18em] transition-colors whitespace-nowrap ${focusRing}`}
                >
                  Join
                </Link>
              </div>
            )}

            {/* Rightmost Emergency SOS Pill Trigger */}
            <button
              type="button"
              onClick={(e) => toggleSOS(e.currentTarget)}
              aria-expanded={isSosOpen}
              aria-controls="aveora-sos-popover"
              aria-label="Open Emergency SOS Dispatch"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#EF4444]/65 bg-[#DC2626]/20 hover:bg-[#DC2626]/35 text-[10px] font-sans font-semibold uppercase tracking-[0.18em] text-white transition-colors whitespace-nowrap cursor-pointer ${focusRing}`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
              <span>SOS</span>
            </button>
          </div>

          {/* Mobile: Wallet, SOS Shortcut & Animated Hamburger (only on non-sidebar pages) */}
          {!isWorkspaceHeader && (
            <div className="flex lg:hidden items-center gap-1.5" ref={mobileWalletRef}>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setWalletMenuOpen((v) => {
                  const next = !v;
                  if (next && isAuthenticated) fetchWallet();
                  return next;
                });
              }}
              aria-expanded={walletMenuOpen}
              aria-label="Open Aveora Wallet"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#C7AD85]/35 bg-white/[0.05] text-[10px] font-sans uppercase tracking-[0.12em] text-white cursor-pointer ${focusRing}`}
            >
              <Wallet className="w-3.5 h-3.5 text-[#C7AD85]" />
              <span>{isAuthenticated && walletData ? formatINR(walletData.balance) : 'Wallet'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => toggleSOS(e.currentTarget)}
              aria-expanded={isSosOpen}
              aria-controls="aveora-sos-popover"
              aria-label="Open Emergency SOS Dispatch"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#EF4444]/65 bg-[#DC2626]/25 text-[10px] font-sans font-semibold uppercase tracking-[0.16em] text-white cursor-pointer ${focusRing}`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>SOS</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`w-9 h-9 rounded-full bg-white/[0.06] border border-[#C7AD85]/30 flex flex-col items-center justify-center gap-1 text-white cursor-pointer ${focusRing}`}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
            >
              <span
                className={`block w-4 h-[1.5px] bg-white transition-transform duration-300 ${
                  mobileMenuOpen ? 'translate-y-[5.5px] rotate-45' : ''
                }`}
              />
              <span
                className={`block w-4 h-[1.5px] bg-[#C7AD85] transition-opacity duration-200 ${
                  mobileMenuOpen ? 'opacity-0' : ''
                }`}
              />
              <span
                className={`block w-4 h-[1.5px] bg-white transition-transform duration-300 ${
                  mobileMenuOpen ? '-translate-y-[5.5px] -rotate-45' : ''
                }`}
              />
            </button>
            </div>
          )}
        </nav>
      </div>
      </header>

      {/* Mobile Wallet Popover (outside header transform/backdrop containing block) */}
      <AnimatePresence>
        {!isWorkspaceHeader && walletMenuOpen && (
          <motion.div
            ref={mobileWalletPopoverRef}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto fixed inset-x-3 top-20 z-50 flex justify-center lg:hidden"
          >
            <WalletPopover
              isAuthenticated={isAuthenticated}
              wallet={walletData}
              transactions={walletTransactions}
              loading={walletLoading}
              error={walletError}
              onRefresh={fetchWallet}
              onWalletUpdated={handleWalletUpdated}
              onClose={() => setWalletMenuOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Glass Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="Close navigation menu"
              tabIndex={-1}
              onClick={() => setMobileMenuOpen(false)}
              className="pointer-events-auto fixed inset-0 z-40 bg-black/65 lg:hidden cursor-default"
            />
            <motion.div
              id="mobile-nav-drawer"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto fixed inset-x-3 top-20 z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto bg-[#070C12]/95 backdrop-blur-[24px] border border-[#C7AD85]/28 rounded-2xl p-5 shadow-2xl lg:hidden"
            >
              <div className="flex flex-col gap-1">
                {isAuthenticated && user && (
                  <>
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-3 rounded-xl bg-white/[0.04] border border-[#C7AD85]/20 mb-2 flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <p className="font-atelier text-base text-white truncate">
                          {user.name || 'Account'}
                        </p>
                        <p className="text-xs text-[#858D99] font-mono truncate">{user.email}</p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#C7AD85] shrink-0" />
                    </Link>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#101A14]/80 border border-[#C7AD85]/30 text-[11px] uppercase tracking-[0.2em] text-[#C7AD85] mb-2"
                      >
                        <span className="inline-flex items-center gap-2">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
                          <span>Admin Console</span>
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-[#C7AD85]" />
                      </Link>
                    )}
                  </>
                )}

                {NAV_LINKS.map((link) => {
                  const active = isActive(link);
                  const LinkIcon = link.icon;
                  return (
                    <Link
                      key={link.name}
                      to={link.path}
                      onClick={() => setMobileMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center justify-between p-3 rounded-xl text-[11px] uppercase tracking-[0.2em] transition-colors ${
                        active
                          ? 'text-white bg-white/[0.08] border border-[#C7AD85]/30'
                          : 'text-[#B8BEC7] hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {LinkIcon && <LinkIcon className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />}
                        <span>{link.name}</span>
                      </span>
                      <ArrowUpRight
                        className={`w-4 h-4 ${active ? 'text-[#C7AD85]' : 'text-[#858D99]'}`}
                      />
                    </Link>
                  );
                })}

                <div className="h-px bg-white/[0.1] my-2" />

                {isAuthenticated ? (
                  <div className="space-y-2">
                    <Link
                      to="/dashboard/sos-history"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block w-full text-center py-2.5 rounded-full text-[11px] uppercase tracking-[0.2em] text-[#FCA5A5] border border-[#EF4444]/35 hover:bg-[#1E0E12]"
                    >
                      SOS History
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                      }}
                      className="w-full text-center py-2.5 rounded-full text-[11px] uppercase tracking-[0.2em] text-[#FCA5A5] border border-[#EF4444]/40 cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-center py-2.5 rounded-full border border-white/[0.2] text-white text-[11px] uppercase tracking-[0.18em]"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-center py-2.5 rounded-full bg-[#C7AD85] text-[#05080D] font-semibold text-[11px] uppercase tracking-[0.18em]"
                    >
                      Create Account
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
