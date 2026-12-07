import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquare,
  CalendarRange,
  Route,
  LineChart,
  BookOpen,
  Bot,
  Mic,
  Share2,
  Workflow,
  History,
  Bookmark,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  AtelierEmblem,
  AtelierStatusDot,
} from '../../features/ai-studio/components/StudioPrimitives';

const NAV_GROUPS = [
  {
    label: 'Atelier',
    items: [
      { code: '01', name: 'Overview', to: '/ai-studio', end: true, icon: LayoutDashboard, auth: 'public' },
      { code: '02', name: 'AI Assistant', to: '/ai-studio/assistant', icon: MessageSquare, auth: 'optionalAuth' },
      { code: '03', name: 'Trip Planner', to: '/ai-studio/trip-planner', icon: CalendarRange, auth: 'optionalAuth' },
      { code: '04', name: 'Route Intelligence', to: '/ai-studio/route-intelligence', icon: Route, auth: 'public' },
      { code: '05', name: 'Predictions', to: '/ai-studio/predictions', icon: LineChart, auth: 'auth' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { code: '06', name: 'Knowledge Explorer', to: '/ai-studio/knowledge', icon: BookOpen, auth: 'optionalAuth' },
      { code: '07', name: 'AI Agents', to: '/ai-studio/agents', icon: Bot, auth: 'auth' },
      { code: '08', name: 'Voice Studio', to: '/ai-studio/voice', icon: Mic, auth: 'optionalAuth' },
      { code: '09', name: 'Knowledge Graph', to: '/ai-studio/knowledge-graph', icon: Share2, auth: 'auth' },
      { code: '10', name: 'Automation Studio', to: '/ai-studio/automation', icon: Workflow, auth: 'admin' },
    ],
  },
  {
    label: 'Archive',
    items: [
      { code: '11', name: 'AI History', to: '/ai-studio/history', icon: History, auth: 'optionalAuth' },
      { code: '12', name: 'Saved Results', to: '/ai-studio/saved', icon: Bookmark, auth: 'optionalAuth' },
      { code: '13', name: 'AI Preferences', to: '/ai-studio/preferences', icon: Sliders, auth: 'auth' },
    ],
  },
];

/**
 * Midnight Obsidian & Champagne Gold Atelier Layout for Aveora AI Studio (/ai-studio/*).
 * Preserves all 13 disciplines while fixing navbar clearance & eliminating sticky subheader overlap.
 */
export default function AIStudioLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState({ state: 'checking', uptime: null });

  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.admin_role === 'super_admin')
  );

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const res = await aiStudioApi.getHealth();
        if (!cancelled && res?.status === 'ok') {
          setBackendStatus({ state: 'online', uptime: res.uptime, service: res.service });
        } else if (!cancelled) {
          setBackendStatus({ state: 'degraded', uptime: null });
        }
      } catch {
        if (!cancelled) {
          setBackendStatus({ state: 'offline', uptime: null });
        }
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentItem = (() => {
    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) =>
        item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
      );
      if (match) return match;
    }
    return { code: '00', name: 'Atelier' };
  })();

  const isGated = (authReq) => {
    if (authReq === 'auth' && !isAuthenticated) return true;
    if (authReq === 'admin' && !isAdmin) return true;
    return false;
  };

  const renderNavContent = (compact = false) => (
    <div className="flex flex-col gap-5 py-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="px-3">
          {!compact && (
            <div className="px-2.5 mb-2 text-[9.5px] font-mono uppercase tracking-[0.26em] text-[#858D99]">
              {group.label}
            </div>
          )}
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const locked = isGated(item.auth);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={compact ? item.name : undefined}
                  className={({ isActive }) =>
                    `flex items-center ${
                      compact ? 'justify-center px-2' : 'justify-between px-2.5'
                    } py-2.5 rounded-lg text-[12px] font-sans transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] ${
                      isActive
                        ? 'bg-[#101927] text-white border border-[#C7AD85]/45 shadow-[inset_2px_0_0_#C7AD85]'
                        : 'text-[#9BA3B2] hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <span className="flex items-center justify-between w-full gap-2">
                      <span className="flex items-center gap-2.5 min-w-0">
                        {!compact && (
                          <span
                            className={`text-[9.5px] font-mono tabular-nums w-4 shrink-0 ${
                              isActive ? 'text-[#C7AD85]' : 'text-[#858D99]/65'
                            }`}
                          >
                            {item.code}
                          </span>
                        )}
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[#C7AD85]' : 'text-[#858D99]'
                          }`}
                        />
                        {!compact && (
                          <span className={`truncate ${isActive ? 'font-medium' : ''}`}>
                            {item.name}
                          </span>
                        )}
                      </span>
                      {!compact && locked && (
                        <Lock
                          className="w-3 h-3 text-[#858D99] shrink-0"
                          aria-label="Requires sign-in or admin access"
                        />
                      )}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="relative min-h-screen bg-[#05080D] text-[#F5F3EF] pt-24 sm:pt-[96px] flex font-sans overflow-x-clip">
      {/* Subtle Celestial Horizon Backdrop matching Aveora Landing Page */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] z-0 bg-cover bg-center opacity-[0.14]"
        style={{ backgroundImage: "url('/images/hero-starry-lake.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[440px] z-0 bg-gradient-to-b from-[#05080D]/40 via-[#05080D]/85 to-[#05080D]"
      />

      {/* Desktop Atelier Rail (Sticky below top clearance, independent scroll) */}
      <aside
        aria-label="AI Studio Navigation"
        className={`relative z-10 hidden lg:flex flex-col shrink-0 bg-[#0B111A]/90 border-r border-white/[0.10] lg:sticky lg:top-[96px] lg:h-[calc(100vh-96px)] ${
          reducedMotion ? '' : 'transition-[width] duration-300 ease-out'
        } ${sidebarCollapsed ? 'w-[68px]' : 'w-[252px]'}`}
      >
        <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.08] shrink-0">
          {!sidebarCollapsed && (
            <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85]">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85]" />
              <span>Atelier Index</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-md text-[#858D99] hover:text-[#C7AD85] hover:bg-white/[0.04] transition-colors cursor-pointer ml-auto"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto">{renderNavContent(sidebarCollapsed)}</nav>
      </aside>

      {/* Mobile Slide-Over Atelier Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close Studio Menu"
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0B111A] border-r border-white/[0.12] h-full flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.08]">
              <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85]">
                <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Aveora Atelier</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-md text-[#858D99] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto">{renderNavContent(false)}</nav>
          </aside>
        </div>
      )}

      {/* Main Atelier Workspace */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Clean Non-Overlapping Workspace Context Bar */}
        <div className="h-12 px-4 sm:px-8 lg:px-12 bg-[#0B111A]/65 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open Studio sidebar"
              className="lg:hidden p-1.5 rounded-md border border-white/[0.14] bg-[#060A10] text-white"
            >
              <Menu className="w-4 h-4" />
            </button>

            <span className="text-[10px] font-mono tabular-nums tracking-[0.2em] text-[#C7AD85] hidden sm:inline">
              {currentItem.code} /
            </span>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#F5F3EF] truncate">
              {currentItem.name}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <AtelierStatusDot
              tone={
                backendStatus.state === 'online'
                  ? 'live'
                  : backendStatus.state === 'checking'
                  ? 'standby'
                  : 'offline'
              }
              label={
                backendStatus.state === 'online'
                  ? 'API Live'
                  : backendStatus.state === 'checking'
                  ? 'Verifying'
                  : 'API Offline'
              }
            />

            <span className="h-3.5 w-px bg-white/[0.14] hidden sm:block" aria-hidden="true" />

            {isAuthenticated ? (
              <div className="flex items-center gap-2.5">
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="px-2.5 py-0.5 rounded-full border border-[#C7AD85]/45 bg-[#060A10] text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] hover:bg-[#C7AD85] hover:text-[#05080D] transition-colors"
                  >
                    Admin
                  </Link>
                )}
                <span className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#B8BEC7] max-w-[150px] truncate">
                  {user?.name || 'Patron'}
                </span>
              </div>
            ) : (
              <Link
                to="/login"
                className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] hover:underline py-1"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Active Atelier View (Ample breathing room, never clipped) */}
        <main className="flex-1 px-4 sm:px-8 lg:px-12 py-8 lg:py-10 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
