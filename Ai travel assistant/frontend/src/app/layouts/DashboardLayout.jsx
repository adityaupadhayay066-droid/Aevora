import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bookmark,
  Building2,
  ChevronDown,
  ChevronRight,
  Compass,
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  Leaf,
  LifeBuoy,
  LogOut,
  Menu,
  MonitorSmartphone,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Ticket,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSOS } from '../../context/SOSContext';
import { resolveMediaUrl } from '../../services/api';
import { dashboardApi } from '../../services/api/dashboardApi';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { AtelierEmblem } from '../../components/dashboard/DashboardPrimitives';

export const DASHBOARD_NAV_GROUPS = [
  {
    label: 'Travel & Bookings',
    items: [
      { code: '01', name: 'Overview', to: '/dashboard', end: true, icon: LayoutDashboard },
      { code: '02', name: 'My Bookings', to: '/dashboard/bookings', end: true, icon: Ticket },
      {
        code: '03',
        name: 'Booking Details',
        to: '/dashboard/bookings/latest',
        matchPrefix: '/dashboard/bookings/',
        icon: FileText,
      },
      { code: '04', name: 'Live Tracking', to: '/dashboard/tracking', icon: Radar },
      { code: '05', name: 'My Trips', to: '/dashboard/trips', icon: Compass },
      { code: '06', name: 'Saved Destinations', to: '/dashboard/saved', icon: Bookmark },
    ],
  },
  {
    label: 'Intelligence & Impact',
    items: [
      { code: '07', name: 'Hotels & Reservations', to: '/dashboard/hotels', icon: Building2 },
      { code: '08', name: 'Food Recommendations', to: '/dashboard/food', icon: Utensils },
      { code: '09', name: 'Carbon Footprint', to: '/dashboard/carbon', icon: Leaf },
      { code: '10', name: 'AI Travel History', to: '/dashboard/ai-history', icon: History },
    ],
  },
  {
    label: 'Account & Billing',
    items: [
      { code: '11', name: 'Notifications', to: '/dashboard/notifications', icon: Bell },
      { code: '12', name: 'Payment History', to: '/dashboard/payments', icon: CreditCard },
      { code: '13', name: 'Coupons & Rewards', to: '/dashboard/coupons', icon: Tag },
      { code: '14', name: 'Profile', to: '/dashboard/profile', icon: UserIcon },
    ],
  },
  {
    label: 'Security & Safety',
    items: [
      { code: '15', name: 'Security Settings', to: '/dashboard/security', icon: Shield },
      { code: '16', name: 'Devices & Sessions', to: '/dashboard/sessions', icon: MonitorSmartphone },
      { code: '17', name: 'Activity History', to: '/dashboard/activity', icon: Activity },
      { code: '18', name: 'Help & Support', to: '/dashboard/support', icon: LifeBuoy },
      { code: '19', name: 'Emergency SOS', to: '/dashboard/sos', icon: ShieldAlert, isSos: true },
    ],
  },
];

const FLAT_NAV_ITEMS = DASHBOARD_NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label }))
);

/**
 * Gucci-inspired Architectural Traveler Dashboard Shell (/dashboard/*).
 * Fixed collapsible 250px left sidebar, accessible top-layer swipe drawer for mobile,
 * compact top header with breadcrumbs, quick module search, notification count, profile menu, and discreet SOS trigger.
 */
export default function DashboardLayout() {
  const { user, isAdmin, logout } = useAuth();
  const { isOpen: isSosOpen, openSOS, toggleSOS } = useSOS();
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);

  const drawerDialogRef = useRef(null);
  const drawerScrollerRef = useRef(null);
  const drawerSheetRef = useRef(null);
  const drawerTriggerRef = useRef(null);
  const searchInputRef = useRef(null);
  const profileMenuRef = useRef(null);

  // Active item & breadcrumb derivation
  const currentMeta = useMemo(() => {
    for (const group of DASHBOARD_NAV_GROUPS) {
      for (const item of group.items) {
        if (item.end && location.pathname === item.to) {
          return { group: group.label, item };
        }
        if (item.matchPrefix && location.pathname.startsWith(item.matchPrefix)) {
          return { group: group.label, item };
        }
        if (!item.end && !item.matchPrefix && location.pathname.startsWith(item.to)) {
          return { group: group.label, item };
        }
      }
    }
    return { group: 'Travel & Bookings', item: FLAT_NAV_ITEMS[0] };
  }, [location.pathname]);

  // Fetch unread alert/notification count from verified backend endpoints
  useEffect(() => {
    let cancelled = false;
    const fetchCounts = async () => {
      try {
        const [notifRes, secRes] = await Promise.allSettled([
          dashboardApi.getNotifications(),
          dashboardApi.getSecurityAlerts(),
        ]);
        if (cancelled) return;
        const notifUnread =
          notifRes.status === 'fulfilled' && Array.isArray(notifRes.value)
            ? notifRes.value.filter((n) => n.unread).length
            : 0;
        const secAlerts =
          secRes.status === 'fulfilled' && Array.isArray(secRes.value)
            ? secRes.value.length
            : 0;
        setAlertCount(notifUnread + secAlerts);
      } catch {
        if (!cancelled) setAlertCount(0);
      }
    };
    fetchCounts();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  // Close quick search / profile dropdown on outside click or Escape, plus Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onPointerDown = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setSearchQuery('');
    }
  }, [searchOpen]);

  // ─── Top-Layer Accessible Swipe Navigation Drawer Lifecycle ───
  const closeDrawer = useCallback(() => {
    const scroller = drawerScrollerRef.current;
    const dialog = drawerDialogRef.current;
    if (!dialog || !dialog.open) return;
    if (scroller && !reducedMotion) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    } else {
      dialog.close();
      setDrawerOpen(false);
    }
  }, [reducedMotion]);

  const openDrawer = useCallback(async () => {
    const dialog = drawerDialogRef.current;
    const scroller = drawerScrollerRef.current;
    if (!dialog || !scroller) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    if (typeof CSS !== 'undefined' && !CSS.supports?.('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
    }

    scroller.scrollTo({ left: 0, behavior: reducedMotion ? 'instant' : 'auto' });
    setDrawerOpen(true);
  }, [reducedMotion]);

  // Close drawer automatically on route navigation
  useEffect(() => {
    closeDrawer();
    setProfileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, closeDrawer]);

  // Observe drawer snap visibility + fallback backdrop opacity for browsers without scroll-driven animations
  useEffect(() => {
    const dialog = drawerDialogRef.current;
    const scroller = drawerScrollerRef.current;
    const sheet = drawerSheetRef.current;
    if (!dialog || !scroller || !sheet) return undefined;

    const visibleThreshold = 1 / Math.max(window.innerWidth || 360, 1);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
          setDrawerOpen(false);
        } else if (entry.intersectionRatio >= 0.99 && dialog.open) {
          setDrawerOpen(true);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const supportsScrollTimeline =
      typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: scroll()');

    const onScroll = () => {
      if (!supportsScrollTimeline && sheet.offsetWidth > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
        dialog.style.setProperty('--drawer-backdrop', String(ratio));
      }
    };

    const onCancel = (e) => {
      if (e.cancelable) {
        e.preventDefault();
        closeDrawer();
      } else {
        setDrawerOpen(false);
      }
    };

    const onDialogClick = (e) => {
      if (!sheet.contains(e.target)) {
        closeDrawer();
      }
    };

    const onNativeClose = () => {
      setDrawerOpen(false);
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onDialogClick);
    dialog.addEventListener('close', onNativeClose);

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', onScroll);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('click', onDialogClick);
      dialog.removeEventListener('close', onNativeClose);
    };
  }, [closeDrawer]);

  const filteredQuickJump = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return FLAT_NAV_ITEMS;
    return FLAT_NAV_ITEMS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.code.includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const avatarSrc = resolveMediaUrl(user?.profile_image || user?.avatar);
  const userInitial = (user?.name || user?.email || 'M').charAt(0).toUpperCase();

  const renderSidebarNav = (compact = false) => (
    <div className="flex flex-col gap-5 py-5">
      {DASHBOARD_NAV_GROUPS.map((group) => (
        <div key={group.label} className="px-3">
          {!compact && (
            <div className="px-2 mb-2 text-[9.5px] font-atelier-sans uppercase tracking-[0.22em] text-[#8E9B90]">
              {group.label}
            </div>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              if (item.isSos) {
                return (
                  <button
                    key={item.code}
                    type="button"
                    title={compact ? `${item.code} ${item.name}` : undefined}
                    onClick={() => {
                      closeDrawer();
                      openSOS();
                    }}
                    className={`w-full flex items-center ${
                      compact ? 'justify-center px-2' : 'justify-between px-2.5'
                    } py-2.5 rounded-[2px] text-[12px] font-atelier-sans transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C81E32] border border-[#C81E32]/35 bg-[#C81E32]/12 text-[#F8F4F0] hover:bg-[#C81E32]/25 hover:border-[#C81E32]/70 cursor-pointer`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 w-full">
                      {!compact && (
                        <span className="text-[9px] font-mono tabular-nums w-4 shrink-0 text-[#E59A3C]">
                          {item.code}
                        </span>
                      )}
                      <Icon className="w-3.5 h-3.5 shrink-0 text-[#DC2626]" />
                      {!compact && <span className="truncate tracking-[0.01em]">{item.name}</span>}
                    </span>
                  </button>
                );
              }
              const customPrefixMatch =
                item.matchPrefix && location.pathname.startsWith(item.matchPrefix);

              return (
                <NavLink
                  key={item.code}
                  to={item.to}
                  end={item.end}
                  title={compact ? `${item.code} ${item.name}` : undefined}
                  className={({ isActive }) => {
                    const active = isActive || Boolean(customPrefixMatch);
                    return `atelier-underline flex items-center ${
                      compact ? 'justify-center px-2' : 'justify-between px-2.5'
                    } py-2.5 rounded-[2px] text-[12px] font-atelier-sans transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C4A77D] ${
                      active
                        ? 'bg-[#142219]/80 text-[#F1F3ED]'
                        : 'text-[#8E9B90] hover:text-[#F1F3ED] hover:bg-[#142219]/40'
                    }`;
                  }}
                >
                  {({ isActive }) => {
                    const active = isActive || Boolean(customPrefixMatch);
                    return (
                      <span
                        data-active={active ? 'true' : 'false'}
                        className="flex items-center gap-2.5 min-w-0 w-full"
                      >
                        {!compact && (
                          <span
                            className={`text-[9px] font-mono tabular-nums w-4 shrink-0 ${
                              active ? 'text-[#C4A77D]' : 'text-[#8E9B90]/60'
                            }`}
                          >
                            {item.code}
                          </span>
                        )}
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            active ? 'text-[#C4A77D]' : 'text-[#8E9B90]'
                          }`}
                        />
                        {!compact && (
                          <span className="truncate tracking-[0.01em]">{item.name}</span>
                        )}
                      </span>
                    );
                  }}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B100D] atelier-grain text-[#F1F3ED] pt-16 sm:pt-[68px] flex font-atelier-sans">
      {/* Desktop Fixed-Width Collapsible Sidebar (250px -> 68px) */}
      <aside
        aria-label="Traveler Dashboard Navigation"
        className={`hidden lg:flex flex-col shrink-0 bg-[#0B100D] border-r border-[#C4A77D]/16 ${
          reducedMotion ? '' : 'transition-[width] duration-300 ease-out'
        } ${sidebarCollapsed ? 'w-[68px]' : 'w-[250px]'}`}
      >
        <div className="h-12 px-4 flex items-center justify-between border-b border-[#C4A77D]/16 sticky top-16 sm:top-[68px] bg-[#0B100D] z-10">
          {!sidebarCollapsed && (
            <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>Member Dossier</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 text-[#8E9B90] hover:text-[#C4A77D] transition-colors cursor-pointer ml-auto rounded-[2px] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C4A77D]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto sticky top-[calc(4rem+3rem)] sm:top-[calc(68px+3rem)] max-h-[calc(100vh-4rem-3rem)]">
          {renderSidebarNav(sidebarCollapsed)}
        </nav>
      </aside>

      {/* Mobile Top-Layer Swipe Navigation Drawer (<dialog showModal>) */}
      <dialog
        ref={drawerDialogRef}
        id="dashboard-mobile-drawer"
        aria-label="Traveler Dashboard Navigation drawer"
        className="aveora-drawer lg:hidden"
      >
        <div ref={drawerScrollerRef} className="aveora-drawer-scroller">
          <nav
            ref={drawerSheetRef}
            aria-label="Mobile Dashboard Links"
            className="aveora-drawer-sheet bg-[#0B100D] border-r border-[#C4A77D]/25 text-[#F1F3ED]"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#C4A77D]/18 shrink-0">
              <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
                <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
                <span>Member Dossier</span>
              </span>
              <button
                type="button"
                autoFocus
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                className="p-1.5 text-[#8E9B90] hover:text-[#F1F3ED] rounded-[2px] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C4A77D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto pb-8">{renderSidebarNav(false)}</div>
          </nav>
        </div>
      </dialog>

      {/* Main Dashboard Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Header Bar */}
        <header className="h-12 px-4 sm:px-8 bg-[#0B100D]/92 backdrop-blur-md border-b border-[#C4A77D]/16 flex items-center justify-between gap-3 sticky top-16 sm:top-[68px] z-20">
          {/* Left: Mobile Trigger + Architectural Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={drawerTriggerRef}
              type="button"
              onClick={openDrawer}
              aria-label="Open Dashboard navigation"
              aria-expanded={drawerOpen}
              aria-controls="dashboard-mobile-drawer"
              className="lg:hidden p-1.5 rounded-[2px] border border-[#C4A77D]/25 text-[#F1F3ED] hover:border-[#C4A77D] transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0 text-[10.5px]">
              <Link
                to="/dashboard"
                className="uppercase tracking-[0.2em] text-[#8E9B90] hover:text-[#C4A77D] hidden sm:inline shrink-0"
              >
                Dashboard
              </Link>
              <ChevronRight className="w-3 h-3 text-[#8E9B90]/55 hidden sm:inline shrink-0" />
              <span className="uppercase tracking-[0.2em] text-[#8E9B90] hidden md:inline truncate">
                {currentMeta.group}
              </span>
              <ChevronRight className="w-3 h-3 text-[#8E9B90]/55 hidden md:inline shrink-0" />
              <span className="inline-flex items-center gap-1.5 text-[#F1F3ED] uppercase tracking-[0.18em] truncate">
                <span className="font-mono tabular-nums text-[#C4A77D]">
                  {currentMeta.item.code}
                </span>
                <span className="truncate">{currentMeta.item.name}</span>
              </span>
            </nav>
          </div>

          {/* Right: Quick Search, Notifications, Discreet SOS, User Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Quick Jump Search Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-expanded={searchOpen}
                aria-label="Quick module jump"
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] bg-[#111A14] hover:bg-[#17221A] border border-[#C4A77D]/18 text-[10px] uppercase tracking-[0.18em] text-[#8E9B90] hover:text-[#F1F3ED] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-[#C4A77D]" />
                <span className="hidden xl:inline">Quick Jump</span>
                <kbd className="hidden xl:inline font-mono text-[9px] text-[#8E9B90] border border-[#C4A77D]/20 px-1 py-0.5 rounded-[2px]">
                  ⌘K
                </kbd>
              </button>

              {searchOpen && (
                <div
                  role="dialog"
                  aria-label="Quick jump to dashboard module"
                  className="absolute right-0 mt-2 w-72 sm:w-80 rounded-[2px] bg-[#0E1511]/98 backdrop-blur-md border border-[#C4A77D]/30 shadow-2xl z-40 overflow-hidden"
                >
                  <div className="p-2.5 border-b border-[#C4A77D]/16 flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && filteredQuickJump.length > 0) {
                          if (filteredQuickJump[0].isSos) openSOS();
                          else navigate(filteredQuickJump[0].to);
                          setSearchOpen(false);
                        }
                      }}
                      placeholder="Filter 01–19 modules..."
                      className="w-full bg-transparent text-xs text-[#F1F3ED] placeholder:text-[#8E9B90] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {filteredQuickJump.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-[#8E9B90]">
                        No matching dashboard route.
                      </p>
                    ) : (
                      filteredQuickJump.map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            if (item.isSos) openSOS();
                            else navigate(item.to);
                          }}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs hover:bg-[#142219] text-[#D4DDD6] hover:text-[#F1F3ED] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-[#C4A77D] tabular-nums">
                              {item.code}
                            </span>
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="text-[9.5px] uppercase tracking-[0.14em] text-[#8E9B90] shrink-0">
                            {item.group.split(' ')[0]}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Notifications Trigger */}
            <Link
              to="/dashboard/notifications"
              aria-label={`Notifications (${alertCount} unread alerts)`}
              className="relative p-1.5 rounded-[2px] border border-[#C4A77D]/18 bg-[#111A14] hover:border-[#C4A77D]/50 text-[#D4DDD6] hover:text-[#F1F3ED] transition-colors"
            >
              <Bell className="w-3.5 h-3.5 text-[#C4A77D]" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-[2px] bg-[#C4A77D] text-[#0B100D] text-[9px] font-mono font-bold tabular-nums flex items-center justify-center">
                  {alertCount}
                </span>
              )}
            </Link>

            {/* User Profile Dropdown */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 px-2 py-1 rounded-[2px] bg-[#111A14] hover:bg-[#17221A] border border-[#C4A77D]/20 transition-colors cursor-pointer"
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt=""
                    className="w-5 h-5 rounded-[2px] object-cover shrink-0"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-[2px] bg-[#142219] border border-[#C4A77D]/45 text-[#C4A77D] font-mono text-[10px] flex items-center justify-center shrink-0">
                    {userInitial}
                  </span>
                )}
                <span className="hidden md:inline text-[11px] text-[#F1F3ED] max-w-[110px] truncate">
                  {user?.name || 'Member'}
                </span>
                <ChevronDown
                  className={`w-3 h-3 text-[#8E9B90] transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-[2px] bg-[#0E1511]/98 backdrop-blur-md border border-[#C4A77D]/28 p-1.5 shadow-2xl z-40"
                >
                  <div className="px-3 py-2 border-b border-[#C4A77D]/16 mb-1">
                    <p className="font-atelier text-base text-[#F1F3ED] truncate">
                      {user?.name || 'Member'}
                    </p>
                    <p className="text-[10.5px] font-mono text-[#8E9B90] truncate">
                      {user?.email}
                    </p>
                  </div>
                  {isAdmin && (
                    <Link
                      role="menuitem"
                      to="/admin"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-[#C4A77D] bg-[#142219]/60 hover:bg-[#142219] border border-[#C4A77D]/25 rounded-[2px] mb-1"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C4A77D]" />
                        <span>Admin Console</span>
                      </span>
                      <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#91B39A]">
                        ADMIN
                      </span>
                    </Link>
                  )}
                  <Link
                    role="menuitem"
                    to="/dashboard/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#D4DDD6] hover:bg-[#142219] hover:text-[#F1F3ED] rounded-[2px]"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>Member Profile</span>
                  </Link>
                  <Link
                    role="menuitem"
                    to="/dashboard/security"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#D4DDD6] hover:bg-[#142219] hover:text-[#F1F3ED] rounded-[2px]"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#91B39A]" />
                    <span>Security Settings</span>
                  </Link>
                  <Link
                    role="menuitem"
                    to="/dashboard/sessions"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#D4DDD6] hover:bg-[#142219] hover:text-[#F1F3ED] rounded-[2px]"
                  >
                    <MonitorSmartphone className="w-3.5 h-3.5 text-[#8E9B90]" />
                    <span>Active Sessions</span>
                  </Link>
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/', { replace: true });
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#C98B8B] hover:bg-[#1B1212] rounded-[2px] mt-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>

            {/* Discreet Emergency SOS Quick-Access */}
            <button
              type="button"
              onClick={(e) => toggleSOS(e.currentTarget)}
              aria-expanded={isSosOpen}
              aria-controls="aveora-sos-popover"
              aria-label="Open Emergency SOS Dispatch"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border border-[#EF4444]/65 bg-[#DC2626]/20 hover:bg-[#DC2626]/35 text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
              <span className="hidden sm:inline">SOS</span>
            </button>
          </div>
        </header>

        {/* Active Dashboard View */}
        <main className="flex-1 px-4 sm:px-8 lg:px-10 py-7 lg:py-9 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
