import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard, MessageSquare, CalendarRange, Route, LineChart,
  BookOpen, Bot, Mic, Share2, Workflow, History, Bookmark, Sliders,
  PanelLeftClose, PanelLeftOpen, Menu, X, ShieldCheck, Activity, Lock
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { name: 'Overview', to: '/ai-studio', end: true, icon: LayoutDashboard, auth: 'public' },
      { name: 'AI Assistant', to: '/ai-studio/assistant', icon: MessageSquare, auth: 'optionalAuth' },
      { name: 'Trip Planner', to: '/ai-studio/trip-planner', icon: CalendarRange, auth: 'optionalAuth' },
      { name: 'Route Intelligence', to: '/ai-studio/route-intelligence', icon: Route, auth: 'public' },
      { name: 'Predictions', to: '/ai-studio/predictions', icon: LineChart, auth: 'auth' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { name: 'Knowledge Explorer', to: '/ai-studio/knowledge', icon: BookOpen, auth: 'optionalAuth' },
      { name: 'AI Agents', to: '/ai-studio/agents', icon: Bot, auth: 'auth' },
      { name: 'Voice Studio', to: '/ai-studio/voice', icon: Mic, auth: 'optionalAuth' },
      { name: 'Knowledge Graph', to: '/ai-studio/knowledge-graph', icon: Share2, auth: 'auth' },
      { name: 'Automation Studio', to: '/ai-studio/automation', icon: Workflow, auth: 'admin' },
    ],
  },
  {
    label: 'Personal',
    items: [
      { name: 'AI History', to: '/ai-studio/history', icon: History, auth: 'optionalAuth' },
      { name: 'Saved Results', to: '/ai-studio/saved', icon: Bookmark, auth: 'optionalAuth' },
      { name: 'AI Preferences', to: '/ai-studio/preferences', icon: Sliders, auth: 'auth' },
    ],
  },
];

/**
 * Persistent Dark Luxury Workspace Layout for Aveora AI Studio (/ai-studio/*).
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

  // Close mobile drawer on route navigation
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Real service health check via verified GET /api/health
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

  const currentTitle = (() => {
    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) =>
        item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
      );
      if (match) return match.name;
    }
    return 'AI Studio';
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
            <div className="px-2.5 mb-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#A6B1A7]/70">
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
                    `flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-2.5'} py-2 rounded-xl text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C4A77D] ${
                      isActive
                        ? 'bg-[#17221A] text-[#F1F3ED] border border-[#C4A77D]/45 shadow-sm'
                        : 'text-[#A6B1A7] hover:text-[#F1F3ED] hover:bg-[#142219]/80 border border-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#C4A77D]' : 'text-[#91B39A]'
                          }`}
                        />
                        {!compact && <span className="truncate">{item.name}</span>}
                      </span>
                      {!compact && locked && (
                        <Lock
                          className="w-3 h-3 text-[#C4A77D]/70 shrink-0"
                          aria-label="Requires sign-in or admin access"
                        />
                      )}
                    </>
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
    <div className="min-h-screen bg-[#0B100D] text-[#F1F3ED] pt-16 sm:pt-[68px] flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="AI Studio Navigation"
        className={`hidden lg:flex flex-col shrink-0 bg-[#111A14] border-r border-white/10 ${
          reducedMotion ? '' : 'transition-[width] duration-200'
        } ${sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'}`}
      >
        <div className="h-12 px-3 flex items-center justify-between border-b border-white/10">
          {!sidebarCollapsed && (
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#C4A77D] font-semibold">
              Aveora Studio
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#A6B1A7] hover:text-[#F1F3ED] cursor-pointer ml-auto"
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

      {/* Mobile Slide-Over Sidebar */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close Studio Menu"
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/65"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#111A14] border-r border-white/12 h-full flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
              <span className="text-xs font-mono uppercase tracking-wider text-[#C4A77D] font-semibold">
                Aveora AI Studio
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-lg bg-white/5 text-[#A6B1A7] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto">{renderNavContent(false)}</nav>
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Workspace Top Bar */}
        <header className="h-12 px-4 sm:px-6 bg-[#111A14]/85 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3 sticky top-16 sm:top-[68px] z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open Studio sidebar"
              className="lg:hidden p-1.5 rounded-lg bg-white/5 border border-white/10 text-[#F1F3ED]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <span className="text-xs font-mono text-[#A6B1A7] hidden sm:inline">
              AI Studio
            </span>
            <span className="text-xs text-[#A6B1A7] hidden sm:inline">/</span>
            <span className="text-xs sm:text-sm font-semibold text-[#F1F3ED] truncate">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Real Backend Health Indicator */}
            <div
              title={
                backendStatus.state === 'online'
                  ? 'Express /api/health connected'
                  : 'Express backend unreachable'
              }
              className="px-2.5 py-1 rounded-full bg-[#17221A] border border-white/10 text-[10.5px] font-mono flex items-center gap-1.5"
            >
              <Activity
                className={`w-3 h-3 ${
                  backendStatus.state === 'online'
                    ? 'text-[#91B39A]'
                    : backendStatus.state === 'checking'
                    ? 'text-[#C4A77D]'
                    : 'text-rose-400'
                }`}
              />
              <span className="text-[#D4DDD6] hidden sm:inline">
                API: {backendStatus.state === 'online' ? 'Online' : backendStatus.state === 'checking' ? 'Checking' : 'Offline'}
              </span>
            </div>

            {/* Auth Status Pill */}
            {isAuthenticated ? (
              <div className="px-2.5 py-1 rounded-full bg-[#142219] border border-[#315B40]/60 text-[10.5px] font-mono text-[#91B39A] flex items-center gap-1.5">
                <ShieldCheck className="w-3 h-3 text-[#C4A77D]" />
                <span className="max-w-[110px] truncate">{user?.name || 'Member'}</span>
              </div>
            ) : (
              <Link
                to="/login"
                className="px-2.5 py-1 rounded-full bg-[#315B40] hover:bg-[#3b6d4d] text-[10.5px] font-mono text-[#F1F3ED] transition-colors"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        {/* Active AI Studio View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
