import React, { useState, useRef, useEffect } from 'react';
import gsap from 'gsap';
import {
  Search, SlidersHorizontal, Train, Plane, Bus, Ship,
  ChevronDown, ChevronUp, RotateCcw, Compass, MapPin
} from 'lucide-react';
import { CAMERA_PRESETS, TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Collapsible floating Route Builder, Filter Bar & Route Comparison selector.
 */
export default function RouteFilterBar({
  routes,
  activeRoute,
  originQuery,
  setOriginQuery,
  destinationQuery,
  setDestinationQuery,
  activeModes,
  toggleMode,
  isLoading,
  dataSource,
  reducedMotion,
  onSelectRoute,
  onSearch,
  onReset,
  onFocusPreset,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    if (reducedMotion || !panelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(panelRef.current, {
        x: -24,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
      });
    }, panelRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <aside
      ref={panelRef}
      aria-label="Route Explorer Filters and Comparison"
      className="w-full sm:w-[340px] lg:w-[360px] rounded-2xl bg-[#0B100D]/82 backdrop-blur-xl border border-[#C4A77D]/25 shadow-[0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#315B40]/35 border border-[#315B40]/60 flex items-center justify-center">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#C4A77D]" />
          </div>
          <div>
            <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-[#F1F3ED]">
              Route Explorer
            </h2>
            <p className="text-[10px] font-mono text-[#8F9E93]">
              {dataSource === 'live' ? 'Live Backend Sync' : 'Verified Corridor Index'} • {routes.length} routes
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand route builder' : 'Collapse route builder'}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#D4DDD6] transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-4 space-y-4 max-h-[58vh] lg:max-h-[calc(100vh-16rem)] overflow-y-auto">
          {/* Origin / Destination Search */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearch?.();
            }}
            className="space-y-2"
          >
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-[#91B39A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={originQuery}
                  onChange={(e) => setOriginQuery(e.target.value)}
                  placeholder="Origin city..."
                  aria-label="Filter by origin city"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-[#111A14] border border-white/12 focus:border-[#C4A77D]/60 focus:outline-none text-xs text-[#F1F3ED] placeholder-[#6F8D76]"
                />
              </div>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-[#C4A77D] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={destinationQuery}
                  onChange={(e) => setDestinationQuery(e.target.value)}
                  placeholder="Destination..."
                  aria-label="Filter by destination city"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-[#111A14] border border-white/12 focus:border-[#C4A77D]/60 focus:outline-none text-xs text-[#F1F3ED] placeholder-[#6F8D76]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-2 px-3 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-[#F1F3ED] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isLoading ? 'Syncing...' : 'Find Corridors'}</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                title="Reset filters"
                aria-label="Reset route filters"
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#A6B1A7] hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Transport Mode Filter Chips */}
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-wider text-[#8F9E93] mb-2">
              Transport Modes
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.values(TRANSPORT_MODES).map((mode) => {
                const Icon = MODE_ICONS[mode.id] || Train;
                const active = activeModes.includes(mode.id);
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => toggleMode(mode.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#17221A] border-[#C4A77D]/45 text-[#F1F3ED]'
                        : 'bg-[#111A14]/60 border-white/8 text-[#6F8D76] hover:text-[#A6B1A7]'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" style={{ color: active ? mode.color : '#6F8D76' }} />
                    <span className="truncate">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Focus Presets */}
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-wider text-[#8F9E93] mb-2">
              Globe Camera Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onFocusPreset?.(preset.id)}
                  className="px-2.5 py-1 rounded-full bg-[#111A14] hover:bg-[#17221A] border border-white/10 hover:border-[#C4A77D]/40 text-[10.5px] text-[#D4DDD6] hover:text-[#F1F3ED] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Compass className="w-3 h-3 text-[#C4A77D]" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Route Comparison Cards */}
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-wider text-[#8F9E93] mb-2">
              Corridor Comparison
            </span>

            {isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-20 rounded-xl bg-[#17221A]/50 border border-white/8 animate-pulse"
                  />
                ))}
              </div>
            ) : routes.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#111A14]/80 border border-white/10 text-center">
                <p className="text-xs text-[#D4DDD6] font-medium mb-1">
                  No matching corridors
                </p>
                <p className="text-[11px] text-[#8F9E93] mb-3">
                  Try clearing your city filter or enabling more transport modes.
                </p>
                <button
                  type="button"
                  onClick={onReset}
                  className="px-3 py-1.5 rounded-lg bg-[#315B40] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {routes.map((route) => {
                  const selected = activeRoute?.id === route.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => onSelectRoute?.(route.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#17221A] border-[#C4A77D]/60 shadow-[0_0_24px_rgba(49,91,64,0.3)]'
                          : 'bg-[#111A14]/75 border-white/10 hover:border-white/25 hover:bg-[#17221A]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D] font-semibold">
                          {route.badge}
                        </span>
                        <span className="text-[11px] font-mono text-[#91B39A]">
                          {formatDuration(route.totalDurationMin)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#F1F3ED] leading-snug mb-1.5">
                        {route.name}
                      </p>
                      <div className="flex items-center justify-between text-[10.5px] text-[#8F9E93]">
                        <span>{route.legs.length} legs • {route.totalDistanceKm} km</span>
                        <span className="font-mono text-[#D4DDD6]">
                          ₹{route.estimatedCostInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
