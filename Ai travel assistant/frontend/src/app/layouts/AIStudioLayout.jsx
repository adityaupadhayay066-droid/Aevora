import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard, MessageSquare, CalendarRange, Route, LineChart,
  BookOpen, Bot, Mic, Share2, Workflow, History, Bookmark, Sliders,
  PanelLeftClose, PanelLeftOpen, Menu, X, Lock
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
 * Bespoke Digital Atelier Layout for Aveora AI Studio (/ai-studio/*).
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

  // Verified service health check via GET /api/health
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
    <div className="flex flex-col gap-6 py-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className="px-3.5">
          {!compact && (
            <div className="px-2 mb-2 text-[9.5px] font-atelier-sans uppercase tracking-[0.26em] text-[#8E9B90]">
              {group.label}
            </div>
          )}
          <div className="space-y-0.5">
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
                    `atelier-underline flex items-center ${
                      compact ? 'justify-center px-2' : 'justify-between px-2'
                    } py-2.5 text-[12px] font-atelier-sans transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C4A77D] ${
                      isActive
                        ? 'bg-[#142219]/75 text-[#F1F3ED]'
                        : 'text-[#8E9B90] hover:text-[#F1F3ED] hover:bg-[#142219]/40'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <span
                      data-active={isActive ? 'true' : 'false'}
                      className="flex items-center justify-between w-full gap-2"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {!compact && (
                          <span
                            className={`text-[9px] font-mono tabular-nums w-4 shrink-0 ${
                              isActive ? 'text-[#C4A77D]' : 'text-[#8E9B90]/60'
                            }`}
                          >
                            {item.code}
                          </span>
                        )}
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[#C4A77D]' : 'text-[#8E9B90]'
                          }`}
                        />
                        {!compact && <span className="truncate tracking-[0.01em]">{item.name}</span>}
                      </span>
                      {!compact && locked && (
                        <Lock
                          className="w-3 h-3 text-[#8E9B90] shrink-0"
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
    <div className="min-h-screen bg-[#0B100D] atelier-grain text-[#F1F3ED] pt-16 sm:pt-[68px] flex font-atelier-sans">
      {/* Desktop Gallery Sidebar (240px) */}
      <aside
        aria-label="AI Studio Navigation"
        className={`hidden lg:flex flex-col shrink-0 bg-[#0B100D] border-r atelier-hairline ${
          reducedMotion ? '' : 'transition-[width] duration-300 ease-out'
        } ${sidebarCollapsed ? 'w-[64px]' : 'w-[240px]'}`}
      >
        <div className="h-12 px-4 flex items-center justify-between border-b atelier-hairline">
          {!sidebarCollapsed && (
            <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>Atelier Index</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 text-[#8E9B90] hover:text-[#C4A77D] transition-colors cursor-pointer ml-auto"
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
            className="fixed inset-0 bg-black/70"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0B100D] border-r atelier-hairline h-full flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b atelier-hairline">
              <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
                <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
                <span>Aveora Atelier</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-[#8E9B90] hover:text-[#F1F3ED]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto">{renderNavContent(false)}</nav>
          </aside>
        </div>
      )}

      {/* Main Atelier Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Bar */}
        <header className="h-12 px-4 sm:px-8 bg-[#0B100D]/90 backdrop-blur-md border-b atelier-hairline flex items-center justify-between gap-3 sticky top-16 sm:top-[68px] z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open Studio sidebar"
              className="lg:hidden p-1.5 border atelier-hairline text-[#F1F3ED]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <span className="text-[10px] font-mono tabular-nums tracking-[0.2em] text-[#C4A77D] hidden sm:inline">
              {currentItem.code} /
            </span>
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#F1F3ED] truncate">
              {currentItem.name}
            </span>
          </div>

          <div className="flex items-center gap-5 shrink-0">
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

            <span className="h-3.5 w-px bg-[#C4A77D]/20 hidden sm:block" aria-hidden="true" />

            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="px-2 py-0.5 rounded-[2px] border border-[#C4A77D]/45 text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C4A77D] hover:bg-[#142219] transition-colors"
                  >
                    Admin
                  </Link>
                )}
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#91B39A] max-w-[140px] truncate">
                  {user?.name || 'Patron'}
                </span>
              </div>
            ) : (
              <Link
                to="/login"
                className="atelier-underline text-[10px] uppercase tracking-[0.22em] text-[#C4A77D] py-1"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        {/* Active Atelier View */}
        <main className="flex-1 px-4 sm:px-8 lg:px-12 py-8 lg:py-10 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
