import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Code2,
  Compass,
  Cpu,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  ShieldAlert,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../services/api/adminApi';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { AtelierEmblem } from '../../components/admin/AdminPrimitives';
import { SectionLoader } from '../../components/ui/Skeleton';

export const ADMIN_NAV_ITEMS = [
  {
    code: '01',
    name: 'Command Overview',
    to: '/admin',
    end: true,
    icon: LayoutDashboard,
    roles: ['super_admin', 'admin', 'data_manager', 'support_admin'],
  },
  {
    code: '02',
    name: 'People & Access',
    to: '/admin/users',
    icon: Users,
    roles: ['super_admin', 'admin'],
  },
  {
    code: '03',
    name: 'Bookings & Revenue',
    to: '/admin/bookings',
    icon: Ticket,
    roles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    code: '04',
    name: 'Travel Infrastructure',
    to: '/admin/corridors',
    icon: Compass,
    roles: ['super_admin', 'admin', 'data_manager'],
  },
  {
    code: '05',
    name: 'AI & Intelligence',
    to: '/admin/ai-ops',
    icon: Cpu,
    roles: ['super_admin', 'admin', 'data_manager'],
  },
  {
    code: '06',
    name: 'SOS Command',
    to: '/admin/sos',
    icon: ShieldAlert,
    isSos: true,
    roles: ['super_admin', 'admin'],
  },
  {
    code: '07',
    name: 'Security & Audit',
    to: '/admin/security',
    icon: Shield,
    roles: ['super_admin', 'admin'],
  },
  {
    code: '08',
    name: 'Support Center',
    to: '/admin/support',
    icon: LifeBuoy,
    roles: ['super_admin', 'admin', 'support_admin'],
  },
  {
    code: '09',
    name: 'Developer & B2B',
    to: '/admin/developer',
    icon: Code2,
    roles: ['super_admin', 'admin'],
  },
  {
    code: '10',
    name: 'Stories & Editorial',
    to: '/admin/editorial',
    icon: BookOpen,
    roles: ['super_admin', 'admin', 'data_manager'],
  },
  {
    code: '11',
    name: 'Newsletter Subscribers',
    to: '/admin/editorial?tab=newsletter',
    icon: Mail,
    roles: ['super_admin', 'admin', 'data_manager'],
  },
];

function getEffectiveAdminRole(user) {
  if (!user) return 'admin';
  const role = String(user.role || '').toLowerCase();
  const adminRole = String(user.admin_role || '').toLowerCase();
  if (role === 'super_admin' || adminRole === 'super_admin') return 'super_admin';
  if (adminRole) return adminRole;
  return role || 'admin';
}

/**
 * Executive Admin Command Atelier Shell (/admin/*).
 * Swiss Horology Meets Executive Command:
 *   - Obsidian Titanium canvas (#080B09) & Precision Slate-Emerald surfaces (#0F1612)
 *   - GSAP morphing 2px champagne-gold vertical indicator bar on left Command Rail
 *   - Live System Status Ticker + Global Urgent SOS Banner
 *   - Ctrl/Cmd + K Command Palette across all 8 Admin modules
 */
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();

  const [collapsed, setCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const effectiveRole = useMemo(() => getEffectiveAdminRole(user), [user]);
  const visibleNavItems = useMemo(
    () =>
      ADMIN_NAV_ITEMS.filter(
        (item) => !item.roles || item.roles.includes(effectiveRole) || effectiveRole === 'super_admin'
      ),
    [effectiveRole]
  );
  const canAccessSafety = effectiveRole === 'super_admin' || effectiveRole === 'admin';
  const canAccessNotifications =
    effectiveRole === 'super_admin' ||
    effectiveRole === 'admin' ||
    effectiveRole === 'support_admin';

  const [ticker, setTicker] = useState({
    checking: true,
    backend: 'operational',
    dbLatency: '—',
    aiService: 'operational',
    activeSosCount: 0,
    unresolvedAlertsCount: 0,
  });

  const railListRef = useRef(null);
  const indicatorRef = useRef(null);
  const itemRefs = useRef({});
  const commandInputRef = useRef(null);
  const drawerDialogRef = useRef(null);
  const drawerScrollerRef = useRef(null);
  const drawerSheetRef = useRef(null);

  const activeItem = useMemo(() => {
    const fullPath = `${location.pathname}${location.search}`;
    const exactQueryMatch = visibleNavItems.find((item) => item.to === fullPath);
    if (exactQueryMatch) return exactQueryMatch;
    return (
      visibleNavItems.find((item) =>
        item.end ? location.pathname === item.to : location.pathname.startsWith(item.to.split('?')[0])
      ) ||
      visibleNavItems[0] ||
      ADMIN_NAV_ITEMS[0]
    );
  }, [location.pathname, location.search, visibleNavItems]);

  // Live system status ticker & active SOS check
  useEffect(() => {
    let cancelled = false;
    const pollTelemetry = async () => {
      const [healthRes, sosRes, alertsRes, notifRes] = await Promise.allSettled([
        adminApi.getSystemHealth(),
        canAccessSafety ? adminApi.getSosAlerts() : Promise.resolve([]),
        canAccessSafety ? adminApi.getSecurityAlerts() : Promise.resolve({ alerts: [] }),
        canAccessNotifications ? adminApi.getNotifications() : Promise.resolve({ notifications: [] }),
      ]);
      if (cancelled) return;

      const health = healthRes.status === 'fulfilled' ? healthRes.value : null;
      const sosList =
        sosRes.status === 'fulfilled'
          ? Array.isArray(sosRes.value)
            ? sosRes.value
            : sosRes.value?.alerts || []
          : [];
      const secAlerts =
        alertsRes.status === 'fulfilled' ? alertsRes.value?.alerts || [] : [];
      const notifList =
        notifRes.status === 'fulfilled'
          ? Array.isArray(notifRes.value)
            ? notifRes.value
            : notifRes.value?.notifications || notifRes.value?.data || []
          : [];
      setNotifications(notifList);

      const activeSos = sosList.filter((s) => (s.status || 'active') === 'active').length;
      const openSec = secAlerts.filter((a) => !(a.resolved || a.is_resolved)).length;

      setTicker({
        checking: false,
        backend: health?.services?.backend?.status || 'offline',
        dbLatency: health?.services?.database?.latency || '—',
        aiService: health?.services?.ai_service?.status || 'offline',
        activeSosCount: activeSos,
        unresolvedAlertsCount: openSec,
      });
    };

    pollTelemetry();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  // GSAP Morphing 2px Champagne-Gold Vertical Navigation Indicator
  useEffect(() => {
    const activeEl = itemRefs.current[activeItem.code];
    const indicatorEl = indicatorRef.current;
    if (!activeEl || !indicatorEl) return;

    const top = activeEl.offsetTop;
    const height = activeEl.offsetHeight;

    if (reducedMotion) {
      gsap.set(indicatorEl, { y: top, height, opacity: 1 });
    } else {
      gsap.to(indicatorEl, {
        y: top,
        height,
        opacity: 1,
        duration: 0.42,
        ease: 'power3.out',
      });
    }
  }, [activeItem.code, collapsed, reducedMotion]);

  // Ctrl/Cmd + K Global Command Search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (commandOpen) {
      window.setTimeout(() => commandInputRef.current?.focus(), 20);
    } else {
      setCommandQuery('');
    }
  }, [commandOpen]);

  // Mobile Drawer Controls
  const closeDrawer = useCallback(() => {
    const dialog = drawerDialogRef.current;
    const scroller = drawerScrollerRef.current;
    if (!dialog || !dialog.open) return;
    if (scroller && !reducedMotion) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    } else {
      dialog.close();
    }
  }, [reducedMotion]);

  const openDrawer = useCallback(async () => {
    const dialog = drawerDialogRef.current;
    const scroller = drawerScrollerRef.current;
    if (!dialog || !scroller) return;
    if (!dialog.open) dialog.showModal();
    if (typeof CSS !== 'undefined' && !CSS.supports?.('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: reducedMotion ? 'instant' : 'auto' });
  }, [reducedMotion]);

  useEffect(() => {
    closeDrawer();
    setCommandOpen(false);
  }, [location.pathname, closeDrawer]);

  useEffect(() => {
    const dialog = drawerDialogRef.current;
    const scroller = drawerScrollerRef.current;
    const sheet = drawerSheetRef.current;
    if (!dialog || !scroller || !sheet) return undefined;

    const threshold = 1 / Math.max(window.innerWidth || 360, 1);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry && entry.intersectionRatio < threshold && dialog.open) {
          dialog.close();
        }
      },
      { root: dialog, threshold: [threshold, 1] }
    );
    observer.observe(sheet);

    const onCancel = (e) => {
      if (e.cancelable) {
        e.preventDefault();
        closeDrawer();
      }
    };
    const onClick = (e) => {
      if (!sheet.contains(e.target)) closeDrawer();
    };
    const onScroll = () => {
      if (typeof CSS === 'undefined' || !CSS.supports('animation-timeline: scroll()')) {
        const w = sheet.offsetWidth || 1;
        dialog.style.setProperty('--drawer-backdrop', String(Math.max(0, Math.min(1, 1 - scroller.scrollLeft / w))));
      }
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onClick);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('click', onClick);
      scroller.removeEventListener('scroll', onScroll);
    };
  }, [closeDrawer]);

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    const extraLinks = [
      { code: 'EXT', name: 'Traveler Dashboard', to: '/dashboard', group: 'Workspace' },
      { code: 'EXT', name: 'n8n Automation Studio', to: '/ai-studio/automation', group: 'AI Studio' },
      { code: 'EXT', name: 'RAG Knowledge Explorer', to: '/ai-studio/knowledge', group: 'AI Studio' },
    ];
    const all = [
      ...visibleNavItems.map((i) => ({ ...i, group: 'Admin Command' })),
      ...extraLinks,
    ];
    if (!q) return all;
    return all.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [commandQuery, visibleNavItems]);

  const renderRailItems = (compact = false, registerRefs = false) => (
    <div ref={registerRefs ? railListRef : undefined} className="relative space-y-1 px-2.5 py-4">
      {registerRefs && (
        <span
          ref={indicatorRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 w-[2px] bg-[#C4A77D] opacity-0"
          style={{ top: 0, height: 36 }}
        />
      )}

      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.code}
            ref={(el) => {
              if (registerRefs && el) itemRefs.current[item.code] = el;
            }}
            to={item.to}
            end={item.end}
            title={compact ? `${item.code} ${item.name}` : undefined}
            className={({ isActive }) => {
              if (item.isSos) {
                return `flex items-center ${
                  compact ? 'justify-center px-2' : 'justify-between px-3'
                } py-2.5 rounded-[2px] text-[12px] transition-colors border ${
                  isActive
                    ? 'bg-[#C81E32]/20 border-[#C81E32]/70 text-[#F1F3ED]'
                    : 'bg-[#140B0D]/60 border-[#C81E32]/30 text-[#E4B8B8] hover:border-[#C81E32]/65'
                }`;
              }
              return `flex items-center ${
                compact ? 'justify-center px-2' : 'justify-between px-3'
              } py-2.5 rounded-[2px] text-[12px] transition-colors ${
                isActive
                  ? 'bg-[#141E18] text-[#F1F3ED]'
                  : 'text-[#8A968C] hover:text-[#F1F3ED] hover:bg-[#0F1612]'
              }`;
            }}
          >
            {({ isActive }) => (
              <span className="flex items-center justify-between w-full gap-2 min-w-0">
                <span className="flex items-center gap-2.5 min-w-0">
                  {!compact && (
                    <span
                      className={`font-mono text-[9.5px] tabular-nums w-4 shrink-0 ${
                        item.isSos
                          ? 'text-[#E59A3C]'
                          : isActive
                          ? 'text-[#C4A77D]'
                          : 'text-[#8A968C]/60'
                      }`}
                    >
                      {item.code}
                    </span>
                  )}
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      item.isSos
                        ? 'text-[#C81E32]'
                        : isActive
                        ? 'text-[#C4A77D]'
                        : 'text-[#8A968C]'
                    }`}
                  />
                  {!compact && <span className="truncate">{item.name}</span>}
                </span>

                {!compact && item.isSos && ticker.activeSosCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-[#C81E32] text-[#F1F3ED] font-mono text-[9.5px] font-bold tabular-nums">
                    {ticker.activeSosCount}
                  </span>
                )}
              </span>
            )}
          </NavLink>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080B10] text-[#F5F2EC] flex font-sans selection:bg-[#C9AD7C]/30 selection:text-white">
      {/* Desktop Command Rail (248px -> 68px) */}
      <aside
        aria-label="Admin Command Rail"
        className={`hidden lg:flex flex-col shrink-0 bg-[#0A0E14] border-r border-[#30343A] ${
          reducedMotion ? '' : 'transition-[width] duration-300 ease-out'
        } ${collapsed ? 'w-[68px]' : 'w-[248px]'}`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-[#30343A] sticky top-0 bg-[#0A0E14] z-20">
          {!collapsed && (
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C9AD7C] rounded"
            >
              <AtelierEmblem className="w-4 h-4 text-[#C9AD7C]" />
              <span className="font-atelier text-xl text-[#F5F2EC] tracking-[-0.01em]">
                Ave<span className="italic text-[#C9AD7C]">ora</span>
                <span className="ml-1.5 text-[9.5px] font-mono uppercase tracking-[0.2em] text-[#A4A6AA]">
                  Admin
                </span>
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand command rail' : 'Collapse command rail'}
            className="p-1.5 text-[#A4A6AA] hover:text-[#C9AD7C] transition-colors cursor-pointer ml-auto rounded"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto aveora-scroll sticky top-14 max-h-[calc(100vh-3.5rem)]">
          {renderRailItems(collapsed, true)}
        </nav>
      </aside>

      {/* Mobile Command Drawer */}
      <dialog
        ref={drawerDialogRef}
        id="admin-mobile-drawer"
        aria-label="Admin Command Navigation drawer"
        className="aveora-drawer lg:hidden"
      >
        <div ref={drawerScrollerRef} className="aveora-drawer-scroller">
          <nav
            ref={drawerSheetRef}
            className="aveora-drawer-sheet bg-[#080B09] border-r border-[#C4A77D]/25 text-[#F1F3ED]"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#C4A77D]/18 shrink-0">
              <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C4A77D]">
                <AtelierEmblem className="w-3.5 h-3.5" />
                <span>Admin Atelier</span>
              </span>
              <button
                type="button"
                autoFocus
                onClick={closeDrawer}
                aria-label="Close admin menu"
                className="p-1.5 text-[#8A968C] hover:text-[#F1F3ED] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto aveora-scroll pb-8">{renderRailItems(false, false)}</div>
          </nav>
        </div>
      </dialog>

      {/* Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Dedicated Admin Header Bar (Public Navbar hidden on /admin) */}
        <header className="h-14 px-4 sm:px-6 lg:px-8 bg-[#0A0E14]/95 backdrop-blur-md border-b border-[#30343A] flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open Admin Command Rail"
              className="lg:hidden p-1.5 rounded border border-[#30343A] hover:border-[#C9AD7C] text-[#F5F2EC] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Mobile / Collapsed Admin Logo linking to public landing page (/) */}
            <Link
              to="/"
              className={`inline-flex items-center gap-2 shrink-0 ${collapsed ? '' : 'lg:hidden'}`}
            >
              <AtelierEmblem className="w-4 h-4 text-[#C9AD7C]" />
              <span className="font-atelier text-lg text-[#F5F2EC]">
                Ave<span className="italic text-[#C9AD7C]">ora</span>
              </span>
            </Link>

            <div className="flex items-center gap-1.5 text-[10.5px] min-w-0">
              <Link
                to="/admin"
                className="font-mono uppercase tracking-[0.2em] text-[#C9AD7C] hover:underline hidden sm:inline"
              >
                ADMIN
              </Link>
              <ChevronRight className="w-3 h-3 text-[#A4A6AA]/60 hidden sm:inline" />
              <span className="font-mono text-[#C9AD7C] tabular-nums">{activeItem.code}</span>
              <span className="uppercase tracking-[0.18em] text-[#F5F2EC] truncate">
                {activeItem.name}
              </span>
            </div>
          </div>

          {/* Live System Telemetry Ticker + Global Command Search + Admin Identity */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <div className="hidden xl:flex items-center gap-4 text-[10px] font-mono uppercase tracking-[0.16em] text-[#A4A6AA] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    ticker.backend === 'operational' ? 'bg-[#4E8B63]' : 'bg-[#C81E32]'
                  }`}
                />
                <span>Express</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4E8B63]" />
                <span>MySQL {ticker.dbLatency}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    ticker.aiService === 'operational' ? 'bg-[#C9AD7C]' : 'bg-[#E59A3C]'
                  }`}
                />
                <span>FastAPI</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#141A22] hover:border-[#C9AD7C]/50 border border-[#30343A] text-[10px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA] hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#C9AD7C]" />
              <span className="hidden md:inline">Command</span>
              <kbd className="hidden md:inline text-[9px] border border-[#30343A] px-1 py-0.5 rounded">
                ⌘K
              </kbd>
            </button>

            {canAccessNotifications && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setAccountOpen(false);
                  }}
                  aria-label="Admin Notifications"
                  className="relative p-1.5 rounded bg-[#141A22] border border-[#30343A] hover:border-[#C9AD7C]/50 text-[#A4A6AA] hover:text-[#F5F2EC] transition-colors cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {notifications.some((n) => !n.is_read) && (
                    <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#C9AD7C] text-[#080B10] text-[9px] font-bold flex items-center justify-center">
                      {notifications.filter((n) => !n.is_read).length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#30343A] bg-[#10151D] shadow-2xl z-50 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
                      <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C9AD7C]">
                        Notifications
                      </span>
                      {notifications.some((n) => !n.is_read) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.markAllNotificationsRead().catch(() => {});
                            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                          }}
                          className="text-[10px] text-[#A4A6AA] hover:text-[#F5F2EC] cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-white/[0.06]">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-[#A4A6AA]">No notifications.</p>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <div
                            key={n.id}
                            className={`px-3.5 py-2.5 text-xs ${n.is_read ? 'opacity-65' : 'bg-white/[0.02]'}`}
                          >
                            <p className="font-medium text-[#F5F2EC] truncate">{n.title || 'Alert'}</p>
                            <p className="text-[11px] text-[#A4A6AA] line-clamp-2 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                    <Link
                      to="/admin/support"
                      onClick={() => setNotifOpen(false)}
                      className="block text-center py-2 text-[10px] font-mono uppercase tracking-[0.16em] text-[#C9AD7C] border-t border-white/10 hover:bg-white/[0.03]"
                    >
                      Open Support & Inbox →
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#141A22] border border-[#C9AD7C]/30 text-[10px] font-mono uppercase tracking-[0.14em] text-[#C9AD7C] hover:border-[#C9AD7C]/60 transition-colors cursor-pointer"
              >
                <span className="hidden sm:inline max-w-[120px] truncate text-[#F5F2EC]">
                  {user?.name || 'Admin'}
                </span>
                <span className="text-[#C9AD7C]">{effectiveRole.toUpperCase()}</span>
                <ChevronDown className="w-3 h-3 text-[#A4A6AA]" />
              </button>
              {accountOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#30343A] bg-[#10151D] shadow-2xl z-50 p-2">
                  <div className="px-2.5 py-2 border-b border-white/10">
                    <p className="text-xs font-medium text-[#F5F2EC] truncate">{user?.name || 'Administrator'}</p>
                    <p className="text-[11px] text-[#A4A6AA] truncate">{user?.email || ''}</p>
                  </div>
                  <Link
                    to="/dashboard"
                    onClick={() => setAccountOpen(false)}
                    className="block px-2.5 py-2 mt-1 rounded-lg text-xs text-[#D1D5DB] hover:bg-white/[0.05]"
                  >
                    Traveler Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      setAccountOpen(false);
                      await logout();
                      navigate('/login', { replace: true });
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Urgent Active SOS Banner */}
        {ticker.activeSosCount > 0 && (
          <div
            role="alert"
            className="px-4 sm:px-8 py-2 bg-[#1E0C10] border-b border-[#C81E32]/60 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2.5 text-[#F8F4F0]">
              <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span className="font-mono uppercase tracking-[0.16em] text-[10.5px] tabular-nums">
                Urgent: {ticker.activeSosCount} Active SOS Dispatch
                {ticker.activeSosCount > 1 ? 'es' : ''}
              </span>
            </div>
            <Link
              to="/admin/sos"
              className="px-3 py-1 rounded-[2px] bg-[#C81E32] hover:bg-[#DC2626] text-[10px] font-mono uppercase tracking-[0.18em] text-[#F8F4F0] shrink-0 transition-colors"
            >
              Open SOS Command →
            </Link>
          </div>
        )}

        {/* Active Admin Module */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1480px] w-full mx-auto">
          <Suspense fallback={<SectionLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Global Ctrl/Cmd + K Command Palette */}
      {commandOpen && (
        <div
          onClick={() => setCommandOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Admin Command Search"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/35 shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#C4A77D]/18 flex items-center gap-3">
              <Search className="w-4 h-4 text-[#C4A77D]" />
              <input
                ref={commandInputRef}
                type="search"
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredCommands.length > 0) {
                    navigate(filteredCommands[0].to);
                    setCommandOpen(false);
                  }
                }}
                placeholder="Jump to Admin module or action..."
                className="w-full bg-transparent text-sm text-[#F1F3ED] placeholder:text-[#8A968C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                aria-label="Close command palette"
                className="text-[#8A968C] hover:text-[#F1F3ED] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto py-1.5">
              {filteredCommands.map((item) => (
                <button
                  key={`${item.code}-${item.to}`}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setCommandOpen(false);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between text-left text-xs hover:bg-[#141E18] text-[#D4DDD6] hover:text-[#F1F3ED] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-[10px] text-[#C4A77D] tabular-nums">
                      {item.code}
                    </span>
                    <span>{item.name}</span>
                  </span>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#8A968C]">
                    {item.group}
                  </span>
                </button>
              ))}
              {filteredCommands.length === 0 && (
                <p className="py-6 text-center text-xs text-[#8A968C]">
                  No matching command.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
