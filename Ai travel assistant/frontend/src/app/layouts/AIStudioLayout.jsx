import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  CalendarRange,
  ChevronDown,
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
import { SectionLoader } from '../../components/ui/Skeleton';

const STUDIO_NAV_GROUPS = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { name: 'Dashboard', to: '/ai-studio', end: true, icon: LayoutDashboard },
      { name: 'Discover', to: '/ai-studio/discover', icon: Compass },
    ],
  },
  {
    id: 'ai-experiences',
    label: 'AI Experiences',
    items: [
      { name: 'AI Copilot', to: '/ai-studio/assistant', icon: MessageSquare },
      { name: 'Trip Architect', to: '/ai-studio/trip-planner', icon: CalendarRange },
      { name: 'Voice Assistant', to: '/ai-studio/voice', icon: Mic },
    ],
  },
  {
    id: 'intelligence',
    label: 'Intelligence',
    items: [
      { name: 'Route Intelligence', to: '/ai-studio/route-intelligence', icon: Route },
      { name: 'Predictions', to: '/ai-studio/predictions', icon: LineChart },
      { name: 'Autonomous Agents', to: '/ai-studio/agents', icon: Bot },
    ],
  },
  {
    id: 'knowledge',
    label: 'Knowledge',
    items: [
      { name: 'Archive', to: '/ai-studio/knowledge', icon: BookOpen },
      { name: 'Knowledge Graph', to: '/ai-studio/knowledge-graph', icon: Share2 },
    ],
  },
  {
    id: 'personal',
    label: 'Personal',
    items: [
      { name: 'My Workspace', to: '/ai-studio/history', icon: History },
      { name: 'AI Memory', to: '/ai-studio/preferences', icon: Sliders },
    ],
  },
];

const FLAT_STUDIO_ITEMS = STUDIO_NAV_GROUPS.flatMap((g) =>
  g.items.map((item) => ({ ...item, group: g.label }))
);

export default function AIStudioLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroupId, setOpenGroupId] = useState(null);
  const [quickSearch, setQuickSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const navRef = useRef(null);

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.admin_role === 'super_admin')
  );

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenGroupId(null);
  }, [location.pathname]);

  useEffect(() => {
    const onOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenGroupId(null);
      }
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = quickSearch.trim().toLowerCase();
    if (!q) return [];
    return FLAT_STUDIO_ITEMS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
    );
  }, [quickSearch]);

  const isGroupActive = (group) =>
    group.items.some((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    );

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
        <header
          ref={navRef}
          className="px-4 sm:px-6 py-3.5 border-b border-white/[0.14] bg-[#0D1A1C]/50 flex flex-wrap items-center justify-between gap-3"
        >
          {/* Left: Aveora AI Studio Brand */}
          <Link to="/ai-studio" className="inline-flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[#C7AD85]/20 border border-[#C7AD85]/45 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#C7AD85]" />
            </div>
            <span className="font-atelier text-lg text-[#F5F2EA] tracking-tight">
              Aveora <span className="text-[#C7AD85] italic">AI Studio</span>
            </span>
          </Link>

          {/* Center: Desktop Compact Grouped Navigation */}
          <nav
            aria-label="AI Studio Navigation"
            className="hidden lg:flex items-center gap-1.5"
          >
            {STUDIO_NAV_GROUPS.map((group) => {
              const active = isGroupActive(group);
              const isOpen = openGroupId === group.id;
              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenGroupId((prev) => (prev === group.id ? null : group.id))}
                    aria-expanded={isOpen}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs transition-colors cursor-pointer border ${
                      active
                        ? 'bg-white/[0.18] text-white border-white/25 font-medium'
                        : 'text-[#D0D7D8] hover:text-white hover:bg-white/[0.08] border-transparent'
                    }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#C7AD85] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#0B1719]/96 backdrop-blur-xl border border-white/20 shadow-2xl z-50 p-1.5 space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            onClick={() => setOpenGroupId(null)}
                            className={({ isActive }) =>
                              `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-colors ${
                                isActive
                                  ? 'bg-white/[0.16] text-white font-medium'
                                  : 'text-[#D0D7D8] hover:text-white hover:bg-white/[0.08]'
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
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right Controls: Search, AI Preferences, Admin Automation (no duplicate avatar) */}
          <div className="flex items-center gap-2 shrink-0">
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
                className="h-9 w-44 lg:w-52 pl-8 pr-3 rounded-full bg-white/[0.10] border border-white/[0.18] focus:border-[#C7AD85]/70 focus:outline-none text-xs text-[#F5F2EA] placeholder:text-[#A5A8AD]"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#0B1719]/96 backdrop-blur-xl border border-white/20 shadow-2xl z-50 py-1.5">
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
                        className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs text-[#F5F2EA] hover:bg-white/10 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5 text-[#C7AD85]" />
                          <span>{item.name}</span>
                        </span>
                        <span className="text-[10px] text-[#A5A8AD]">{item.group}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Link
              to="/ai-studio/preferences"
              title="AI Studio Preferences & Personal AI Memory"
              aria-label="AI Studio Preferences"
              className="w-9 h-9 rounded-full bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] flex items-center justify-center text-[#F5F2EA] transition-colors"
            >
              <Sliders className="w-4 h-4 text-[#C7AD85]" />
            </Link>

            {isAdmin && (
              <Link
                to="/ai-studio/automation"
                title="Admin Automation Studio"
                aria-label="Admin Automation Studio"
                className="w-9 h-9 rounded-full bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.16] flex items-center justify-center text-[#F5F2EA] transition-colors"
              >
                <Workflow className="w-4 h-4 text-[#C7AD85]" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle AI Studio navigation"
              title="Toggle Navigation"
              className="lg:hidden w-9 h-9 rounded-full bg-white/[0.10] border border-white/[0.18] flex items-center justify-center text-[#F5F2EA] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Mobile Grouped Navigation Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile AI Studio Navigation"
              className="lg:hidden w-full space-y-3 pt-3 border-t border-white/[0.12]"
            >
              {STUDIO_NAV_GROUPS.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] px-1">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {group.items.map((item) => {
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
                  </div>
                </div>
              ))}
            </nav>
          )}
        </header>

        {/* Active Studio Workspace Content */}
        <main className="p-4 sm:p-6 lg:p-8 min-h-[72vh]">
          <Suspense fallback={<SectionLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
