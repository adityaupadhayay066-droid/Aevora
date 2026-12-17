import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  CalendarRange,
  Compass,
  History,
  LayoutDashboard,
  LineChart,
  Menu,
  MessageSquare,
  Mic,
  Route,
  Search,
  Share2,
  Sliders,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { resolveMediaUrl } from '../../services/api';
import { AtelierStatusDot } from '../../features/ai-studio/components/StudioPrimitives';

const STUDIO_NAV_ITEMS = [
  { name: 'Dashboard', to: '/ai-studio', end: true, icon: LayoutDashboard },
  { name: 'AI Copilot', to: '/ai-studio/assistant', icon: MessageSquare },
  { name: 'Discover', to: '/ai-studio/discover', icon: Compass },
  { name: 'Archive', to: '/ai-studio/knowledge', icon: BookOpen },
  { name: 'Trip Architect', to: '/ai-studio/trip-planner', icon: CalendarRange },
  { name: 'Route Intelligence', to: '/ai-studio/route-intelligence', icon: Route },
  { name: 'Predictions', to: '/ai-studio/predictions', icon: LineChart },
  { name: 'Autonomous Agents', to: '/ai-studio/agents', icon: Bot },
  { name: 'Voice Assistant', to: '/ai-studio/voice', icon: Mic },
  { name: 'Knowledge Graph', to: '/ai-studio/knowledge-graph', icon: Share2 },
  { name: 'My Workspace', to: '/ai-studio/history', icon: History },
];

export default function AIStudioLayout() {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [backendStatus, setBackendStatus] = useState({ state: 'checking' });

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.admin_role === 'super_admin')
  );

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    aiStudioApi
      .getHealth()
      .then((res) => {
        if (!cancelled) {
          setBackendStatus({ state: res?.status === 'ok' ? 'online' : 'degraded' });
        }
      })
      .catch(() => {
        if (!cancelled) setBackendStatus({ state: 'offline' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return [];
    return STUDIO_NAV_ITEMS.filter((item) => item.name.toLowerCase().includes(q));
  }, [quickSearch]);

  const avatarUrl = user?.avatar ? resolveMediaUrl(user.avatar) : null;
  const userInitial = (user?.name || user?.email || 'A').charAt(0).toUpperCase();

  return (
    <div className="relative min-h-screen bg-[#071113] text-[#F5F2EA] pt-20 pb-10 px-3 sm:px-6 font-sans overflow-x-clip">
      {/* Full-Screen Cinematic Nature Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/ai-studio-bg.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 bg-gradient-to-b from-[#071316]/75 via-[#09181B]/70 to-[#060D0F]/88"
      />

      {/* Large Translucent Frosted-Glass Dashboard Shell */}
      <div className="relative z-10 max-w-[1460px] mx-auto rounded-3xl bg-[#102022]/65 backdrop-blur-2xl border border-white/20 shadow-[0_32px_90px_rgba(0,0,0,0.65)] overflow-hidden">
        {/* Top Studio Bar */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-white/[0.14] bg-[#0D1A1C]/45 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Aveora AI Studio Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/ai-studio" className="inline-flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-[#C7AD85]/20 border border-[#C7AD85]/45 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#C7AD85]" />
              </div>
              <div className="leading-tight">
                <span className="font-atelier text-lg text-[#F5F2EA] tracking-tight block">
                  Aveora <span className="text-[#C7AD85] italic">AI Studio</span>
                </span>
              </div>
            </Link>
          </div>

          {/* Right Controls: Quick Search, Preferences, Status, Avatar, Mobile Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-[#A5A8AD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={quickSearch}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setQuickSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchResults.length > 0) {
                    navigate(searchResults[0].to);
                    setQuickSearch('');
                  }
                }}
                placeholder="Search AI Studio..."
                aria-label="Search AI Studio modules"
                className="h-9 w-48 lg:w-60 pl-8 pr-3 rounded-full bg-white/[0.10] border border-white/[0.18] focus:border-[#C7AD85]/70 focus:outline-none text-xs text-[#F5F2EA] placeholder:text-[#A5A8AD]"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#0D1A1C]/95 backdrop-blur-xl border border-white/20 shadow-2xl z-40 py-1.5">
                  {searchResults.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.to}
                        type="button"
                        onMouseDown={() => {
                          navigate(item.to);
                          setQuickSearch('');
                        }}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 text-left text-xs text-[#F5F2EA] hover:bg-white/10 cursor-pointer"
                      >
                        <Icon className="w-3.5 h-3.5 text-[#C7AD85]" />
                        <span>{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="hidden md:flex items-center px-2.5 py-1.5 rounded-full bg-white/[0.08] border border-white/[0.14]">
              <AtelierStatusDot status={backendStatus.state} />
            </div>

            <Link
              to="/ai-studio/preferences"
              title="Personal AI Memory & Preferences"
              className="w-9 h-9 rounded-full bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] flex items-center justify-center text-[#F5F2EA] transition-colors"
            >
              <Sliders className="w-4 h-4 text-[#C7AD85]" />
            </Link>

            {isAdmin && (
              <Link
                to="/ai-studio/automation"
                title="Admin Automation Studio"
                className="w-9 h-9 rounded-full bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] flex items-center justify-center text-[#F5F2EA] transition-colors"
              >
                <Workflow className="w-4 h-4 text-[#C7AD85]" />
              </Link>
            )}

            <Link
              to={isAuthenticated ? '/ai-studio/history' : '/login'}
              title={isAuthenticated ? user?.name || 'My Workspace' : 'Sign In'}
              className="w-9 h-9 rounded-full overflow-hidden border border-[#C7AD85]/50 bg-[#132629] flex items-center justify-center text-xs font-mono text-[#C7AD85]"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                userInitial
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle AI Studio navigation"
              className="lg:hidden w-9 h-9 rounded-full bg-white/[0.10] border border-white/[0.18] flex items-center justify-center text-[#F5F2EA] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Desktop Compact Horizontal Studio Navigation */}
          <nav
            aria-label="AI Studio Navigation"
            className="hidden lg:flex w-full items-center gap-1 pt-2 border-t border-white/[0.08] overflow-x-auto aveora-scroll"
          >
            {STUDIO_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-white/[0.18] text-white border border-white/25 font-medium shadow-sm'
                        : 'text-[#D0D7D8] hover:text-white hover:bg-white/[0.08] border border-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-[#C7AD85]' : 'text-[#A5A8AD]'
                        }`}
                      />
                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile AI Studio Navigation"
              className="lg:hidden w-full grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-3 border-t border-white/[0.1]"
            >
              {STUDIO_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
                        isActive
                          ? 'bg-white/[0.18] text-white border border-white/25 font-medium'
                          : 'bg-white/[0.05] text-[#D0D7D8] border border-white/[0.08]'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </NavLink>
                );
              })}
            </nav>
          )}
        </header>

        {/* Active Studio Workspace Content */}
        <main className="p-4 sm:p-6 lg:p-8 min-h-[72vh]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
