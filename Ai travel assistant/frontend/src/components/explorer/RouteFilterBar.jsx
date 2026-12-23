import React, { useState, useRef, useEffect } from 'react';
import gsap from 'gsap';
import {
  Search, Train, Plane, Bus, Ship,
  ChevronDown, ChevronUp, RotateCcw, ArrowUpDown, ArrowRightLeft
} from 'lucide-react';
import { CAMERA_PRESETS, TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';
import StationAutocompleteInput from '../search/StationAutocompleteInput';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Left Architectural Panel: Corridor Index, Station Search, Mode Toggles & Presets.
 */
export default function RouteFilterBar({
  routes,
  activeRoute,
  corridors = [],
  originQuery,
  setOriginQuery,
  destinationQuery,
  setDestinationQuery,
  departureDate,
  setDepartureDate,
  passengers = 1,
  setPassengers,
  activeModes,
  toggleMode,
  sortBy,
  setSortBy,
  comparedIds = [],
  onToggleCompare,
  isLoading,
  dataSource,
  searchMessage,
  searchError,
  hasSearched,
  reducedMotion,
  onSelectRoute,
  onSearch,
  onReset,
  onFocusPreset,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [activePreset, setActivePreset] = useState('india-hub');
  const panelRef = useRef(null);
  const todayISO = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  useEffect(() => {
    if (reducedMotion || !panelRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(panelRef.current, {
        x: -22,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, panelRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <aside
      ref={panelRef}
      aria-label="Corridor Index and Multi-Modal Search"
      className="w-full sm:w-[360px] lg:w-[340px] xl:w-[384px] rounded-[4px] bg-[#0B120E]/92 backdrop-blur-md border border-[#C4A77D]/22 shadow-[0_24px_60px_rgba(0,0,0,0.72)] overflow-visible font-atelier-sans"
    >
      {/* Editorial Header */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-[#C4A77D]/16">
        <div className="flex items-center gap-2.5">
          <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
          <div>
            <h2 className="text-[10px] uppercase tracking-[0.22em] text-[#F1F3ED] font-medium">
              Corridor Index
            </h2>
            <p className="text-[10px] font-mono tabular-nums text-[#8E9B90]">
              {dataSource === 'live' ? 'Live Telemetry' : 'Curated Archive'} • {routes.length} routes
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand corridor index' : 'Collapse corridor index'}
          className="p-1.5 rounded-[2px] border border-[#C4A77D]/20 hover:border-[#C4A77D]/50 text-[#8E9B90] hover:text-[#F1F3ED] transition-colors cursor-pointer"
        >
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-3.5 sm:p-4 space-y-3.5">
          {/* Station Autocomplete Search (outside scroll area so dropdowns never clip) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearch?.();
            }}
            className="relative z-30 space-y-2"
          >
            <div className="relative space-y-2">
              <StationAutocompleteInput
                compact
                value={originQuery}
                onChange={setOriginQuery}
                placeholder="Origin (e.g. New Delhi / NDLS)"
                iconColor="#91B39A"
              />
              <StationAutocompleteInput
                compact
                value={destinationQuery}
                onChange={setDestinationQuery}
                placeholder="Destination (e.g. Srinagar / BBS)"
                iconColor="#C4A77D"
              />
              <button
                type="button"
                onClick={() => {
                  setOriginQuery?.(destinationQuery);
                  setDestinationQuery?.(originQuery);
                }}
                title="Swap origin and destination"
                aria-label="Swap origin and destination"
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 h-7 w-7 rounded-full border border-[#C4A77D]/30 hover:border-[#C4A77D] bg-[#0E1712] flex items-center justify-center text-[#C4A77D] hover:text-white shadow-md transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-3 h-3 rotate-90" />
              </button>
            </div>

            <div className="grid grid-cols-[1fr_auto_auto] gap-2 items-center">
              {setDepartureDate && (
                <input
                  type="date"
                  min={todayISO}
                  value={departureDate || ''}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  aria-label="Departure date"
                  className="w-full h-9 px-2.5 rounded-[2px] bg-[#080E0B] border border-[#C4A77D]/20 focus:border-[#C4A77D] focus:outline-none text-[11px] font-mono tabular-nums text-[#F1F3ED] [color-scheme:dark]"
                />
              )}
              {setPassengers && (
                <select
                  value={passengers}
                  onChange={(e) => setPassengers(Number(e.target.value) || 1)}
                  aria-label="Passengers"
                  className="h-9 px-2 rounded-[2px] bg-[#080E0B] border border-[#C4A77D]/20 focus:border-[#C4A77D] focus:outline-none text-[11px] font-mono text-[#F1F3ED] cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n} className="bg-[#0B100D]">
                      {n} Pax
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={onReset}
                title="Clear search"
                aria-label="Clear search"
                className="h-9 px-2.5 rounded-[2px] border border-[#C4A77D]/20 hover:border-[#C4A77D]/55 text-[10px] font-mono uppercase tracking-[0.12em] text-[#8E9B90] hover:text-[#F1F3ED] inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-9 px-3 rounded-[2px] bg-[#C4A77D] hover:bg-[#d3b992] disabled:opacity-50 text-[#0B100D] text-[10.5px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isLoading ? 'Syncing...' : 'Search Multi-Modal'}</span>
            </button>

            {searchError && (
              <p className="text-[10.5px] font-mono text-[#FCA5A5] leading-snug">
                {searchError}
              </p>
            )}

            {searchMessage && !searchError && (
              <p className="text-[10px] font-mono text-[#91B39A] leading-snug">
                {searchMessage}
              </p>
            )}
          </form>

          <div className="aveora-scroll space-y-3.5 max-h-[46vh] lg:max-h-[calc(100vh-25rem)] overflow-y-auto pr-1">

          {/* Transport Modes */}
          <div className="pt-2 border-t border-[#C4A77D]/14">
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#8E9B90] mb-2">
              Transport Disciplines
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
                    className={`px-2.5 py-1.5 rounded-[2px] border text-[10.5px] uppercase tracking-[0.12em] flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#142219] border-[#C4A77D]/50 text-[#F1F3ED]'
                        : 'bg-transparent border-[#C4A77D]/12 text-[#8E9B90] hover:text-[#F1F3ED]'
                    }`}
                  >
                    <Icon
                      className="w-3 h-3 shrink-0"
                      style={{ color: active ? '#C4A77D' : '#8E9B90' }}
                    />
                    <span className="truncate">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sharp Camera Focus Presets */}
          <div className="pt-2 border-t border-[#C4A77D]/14">
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#8E9B90] mb-2">
              Cartographic Focus
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {CAMERA_PRESETS.map((preset) => {
                const selected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setActivePreset(preset.id);
                      onFocusPreset?.(preset.id);
                    }}
                    className={`px-2.5 py-1.5 rounded-[2px] border text-[10px] uppercase tracking-[0.14em] text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#142219] border-[#C4A77D]/60 text-[#C4A77D]'
                        : 'bg-transparent border-[#C4A77D]/14 text-[#8E9B90] hover:text-[#F1F3ED] hover:border-[#C4A77D]/35'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lookbook Dossier Corridor List */}
          <div className="pt-2 border-t border-[#C4A77D]/14">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-[0.22em] text-[#8E9B90]">
                Verified Corridors
              </span>
              {setSortBy && (
                <div className="flex items-center gap-1 text-[10px] font-mono text-[#C4A77D]">
                  <ArrowUpDown className="w-3 h-3" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort routes"
                    className="bg-transparent focus:outline-none text-[#C4A77D] uppercase tracking-wider cursor-pointer"
                  >
                    <option value="recommended" className="bg-[#0B100D]">Recommended</option>
                    <option value="fastest" className="bg-[#0B100D]">Fastest</option>
                    <option value="cheapest" className="bg-[#0B100D]">Lowest Fare</option>
                    <option value="fewest_transfers" className="bg-[#0B100D]">Direct</option>
                  </select>
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="space-y-2" aria-busy="true">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-20 rounded-[2px] bg-[#142219]/50 border border-[#C4A77D]/12 animate-pulse"
                  />
                ))}
              </div>
            ) : routes.length === 0 ? (
              <div className="p-3.5 rounded-[2px] bg-[#111A14]/80 border border-[#C4A77D]/16 text-center space-y-2.5">
                <p className="font-atelier text-base text-[#F1F3ED]">
                  {hasSearched ? 'No Matching Corridors' : 'Search Live Corridors'}
                </p>
                <p className="text-[11px] text-[#8E9B90] leading-relaxed">
                  {hasSearched
                    ? 'Try another origin/destination, travel date, or enable more transport modes.'
                    : 'Enter an origin and destination above to query verified live routes.'}
                </p>
                {!hasSearched && corridors.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {corridors.map((c, idx) => {
                      const fromLabel = c.source_city || c.source_station_name || c.source || c.from;
                      const toLabel = c.destination_city || c.destination_station_name || c.destination || c.to;
                      if (!fromLabel || !toLabel) return null;
                      return (
                        <button
                          key={`${fromLabel}-${toLabel}-${idx}`}
                          type="button"
                          onClick={() => {
                            setOriginQuery?.(fromLabel);
                            setDestinationQuery?.(toLabel);
                            onSearch?.({ origin: fromLabel, destination: toLabel });
                          }}
                          className="px-2 py-1 rounded-[2px] bg-[#0B120E] hover:bg-[#192820] border border-[#C4A77D]/25 hover:border-[#C4A77D]/60 text-[10px] font-mono text-[#D5DBE3] hover:text-white transition-colors cursor-pointer"
                        >
                          {fromLabel} &rarr; {toLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
                {hasSearched && (
                  <button
                    type="button"
                    onClick={onReset}
                    className="atelier-btn-brass px-3.5 py-1.5 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#C4A77D]/16 border-y border-[#C4A77D]/16">
                {routes.map((route) => {
                  const selected = activeRoute?.id === route.id;
                  const isCompared = comparedIds.includes(route.id);
                  const transfers = route.transfersCount ?? Math.max(0, route.legs.length - 1);
                  return (
                    <div
                      key={route.id}
                      className={`py-3 px-3 transition-colors border-l-2 ${
                        selected
                          ? 'bg-[#142219]/85 border-l-[#C4A77D]'
                          : 'bg-transparent border-l-transparent hover:bg-[#142219]/45'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectRoute?.(route.id)}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C4A77D] truncate">
                            {route.badge}
                          </span>
                          <span className="text-[10.5px] font-mono tabular-nums text-[#91B39A] shrink-0">
                            {formatDuration(route.totalDurationMin)}
                          </span>
                        </div>
                        <p className="font-atelier text-[16px] font-normal text-[#F1F3ED] leading-snug mb-0.5">
                          {route.provider || route.name}
                        </p>
                        <p className="text-[10.5px] font-mono text-[#8E9B90] mb-1.5">
                          {route.origin?.code} ({route.departureTime || '—'}) &rarr; {route.destination?.code} ({route.arrivalTime || '—'})
                        </p>
                      </button>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-[#8E9B90]">
                        <span>
                          {transfers === 0 ? 'Direct' : `${transfers} transfer`} &bull; {route.availability || 'Available'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {onToggleCompare && (
                            <button
                              type="button"
                              onClick={() => onToggleCompare(route.id)}
                              className={`px-1.5 py-0.5 rounded-[2px] border text-[9.5px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
                                isCompared
                                  ? 'bg-[#C4A77D]/20 border-[#C4A77D] text-[#C4A77D]'
                                  : 'border-white/15 text-[#8E9B90] hover:text-white'
                              }`}
                            >
                              {isCompared ? 'Compared' : '+ Compare'}
                            </button>
                          )}
                          <span className="text-[#F1F3ED] font-semibold">
                            ₹{route.estimatedCostInr.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </div>
        </div>
      )}
    </aside>
  );
}
