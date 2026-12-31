import React from 'react';
import {
  Train,
  Plane,
  Bus,
  Ship,
  ArrowRight,
  Clock,
  Layers,
  Check,
  Sparkles,
} from 'lucide-react';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

function buildAiExplanation(route, { isFastest, isCheapest, transfersCount }) {
  if (isFastest && transfersCount === 0) {
    return 'Fastest direct corridor with zero interchange wait and high schedule reliability.';
  }
  if (isFastest) {
    return 'Shortest end-to-end travel duration using synchronized multi-leg transfers.';
  }
  if (isCheapest) {
    return 'Lowest estimated base fare across matched corridors for cost-efficient travel.';
  }
  if (transfersCount === 0) {
    return `Direct single-carrier journey (${route.reliabilityScore || 96}% on-time corridor score).`;
  }
  return `Balanced ${route.legs?.length || 1}-segment itinerary across verified transit hubs.`;
}

/**
 * Editorial AI Route Recommendations & Comparison List
 * Styled in Aveora's Midnight Obsidian (#05080D / #0B111A) & Champagne Gold (#C7AD85).
 */
export default function SmartRouteComparison({
  routes = [],
  activeRoute,
  sortBy,
  onChangeSort,
  onSelectRoute,
  onConfigureRoute,
  isLoading = false,
  passengers = 1,
}) {
  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading route recommendations">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-32 rounded-lg bg-[#0B111A] border border-white/[0.1] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!routes || routes.length === 0) {
    return (
      <div className="p-8 rounded-lg bg-[#0B111A] border border-white/[0.12] text-center space-y-2">
        <p className="font-atelier text-xl text-[#F5F3EF]">
          No Matching Corridors Found
        </p>
        <p className="text-xs text-[#B8BEC7] max-w-sm mx-auto leading-relaxed">
          Refine your origin, destination, departure date, or transportation filter to view available routes.
        </p>
      </div>
    );
  }

  const fastestId = [...routes].sort((a, b) => a.totalDurationMin - b.totalDurationMin)[0]?.id;
  const cheapestId = [...routes].sort((a, b) => a.estimatedCostInr - b.estimatedCostInr)[0]?.id;

  return (
    <div className="space-y-4">
      {/* Header + Editorial Sort Tabs */}
      <div className="flex flex-col gap-3 pb-3 border-b border-white/[0.1]">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85] block">
              AI Route Recommendations
            </span>
            <h2 className="font-atelier text-2xl font-normal text-white">
              Curated <span className="italic text-[#C7AD85]">Corridors</span>
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[#858D99]">
            {routes.length} {routes.length === 1 ? 'route' : 'routes'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Sort recommended routes">
          {[
            { id: 'recommended', label: 'Recommended' },
            { id: 'fastest', label: 'Fastest' },
            { id: 'cheapest', label: 'Lowest Fare' },
            { id: 'fewest_transfers', label: 'Fewest Transfers' },
          ].map((opt) => {
            const active = sortBy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeSort?.(opt.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-sans tracking-wide border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                    : 'bg-[#0B111A] border-white/[0.12] text-[#B8BEC7] hover:text-white hover:border-[#C7AD85]/40'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Stack of Route Recommendations */}
      <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
        {routes.map((route) => {
          const isSelected = activeRoute?.id === route.id;
          const isFastest = route.id === fastestId;
          const isCheapest = route.id === cheapestId;
          const transfersCount = Math.max(0, (route.legs?.length || 1) - 1);
          const uniqueModes = Array.from(new Set((route.legs || []).map((l) => l.mode)));
          const explanation = buildAiExplanation(route, {
            isFastest,
            isCheapest,
            transfersCount,
          });
          const displayFare = route.estimatedCostInr * Math.max(1, Number(passengers) || 1);

          return (
            <article
              key={route.id}
              onClick={() => onSelectRoute?.(route.id)}
              className={`p-4 rounded-lg border transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-[#0F1724] border-[#C7AD85]/70 shadow-[inset_3px_0_0_#C7AD85,0_12px_32px_rgba(0,0,0,0.45)]'
                  : 'bg-[#0B111A] border-white/[0.1] hover:border-[#C7AD85]/40 hover:bg-[#0E1520]'
              }`}
            >
              {/* Top Row: Transport Type + Badges + Price */}
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {uniqueModes.map((m) => {
                    const mm = TRANSPORT_MODES[m] || TRANSPORT_MODES.rail;
                    const Icon = MODE_ICONS[m] || Train;
                    return (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#060A10] border border-white/[0.1] text-[10px] font-mono uppercase tracking-wider text-[#F5F3EF]"
                      >
                        <Icon className="w-3 h-3 text-[#C7AD85]" />
                        <span>{mm.label}</span>
                      </span>
                    );
                  })}
                  {isFastest && (
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.15] text-[10px] font-mono text-[#F5F3EF]">
                      Fastest
                    </span>
                  )}
                  {isCheapest && (
                    <span className="px-2 py-0.5 rounded-md bg-[#C7AD85]/12 border border-[#C7AD85]/40 text-[10px] font-mono text-[#C7AD85]">
                      Lowest Fare
                    </span>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono text-base font-semibold text-[#C7AD85] tabular-nums">
                    ₹{displayFare.toLocaleString('en-IN')}
                  </span>
                  <span className="block text-[9.5px] font-mono text-[#858D99]">
                    {passengers > 1 ? `for ${passengers} pax` : 'est. base'}
                  </span>
                </div>
              </div>

              {/* Departure -> Arrival + Verified Carrier */}
              <div className="mb-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#C7AD85] mb-0.5">
                  <span>{route.provider || route.legs?.[0]?.carrier || 'Verified Carrier'}</span>
                  {route.serviceNumber && route.serviceNumber !== 'SVC' && (
                    <span className="px-1.5 py-0.5 rounded bg-[#060A10] border border-white/[0.1] text-[10px]">
                      #{route.serviceNumber}
                    </span>
                  )}
                  {route.departureTime && route.departureTime !== '—' && (
                    <span className="text-[#B8BEC7]">
                      {route.departureTime} &rarr; {route.arrivalTime || '—'}
                    </span>
                  )}
                </div>
                <h3 className="font-atelier text-lg font-normal text-white">
                  {route.origin.city} ({route.origin.code}){' '}
                  <span className="text-[#C7AD85] mx-1">&rarr;</span>{' '}
                  {route.destination.city} ({route.destination.code})
                </h3>
                {(route.availability || route.fareSource) && (
                  <p className="text-[10.5px] font-mono text-[#858D99] mt-0.5">
                    {route.availability || 'Schedule Verified'}
                    {route.fareSource ? ` · ${route.fareSource}` : ''}
                  </p>
                )}
              </div>

              {/* Metrics Row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#858D99] mb-2.5">
                <span className="inline-flex items-center gap-1 text-[#F5F3EF]">
                  <Clock className="w-3 h-3 text-[#C7AD85]" />
                  {formatDuration(route.totalDurationMin)}
                </span>
                <span className="inline-flex items-center gap-1 text-[#B8BEC7]">
                  <Layers className="w-3 h-3 text-[#C7AD85]/75" />
                  {transfersCount === 0
                    ? 'Direct'
                    : `${transfersCount} Transfer${transfersCount > 1 ? 's' : ''}`}
                </span>
                <span>{route.totalDistanceKm} km</span>
              </div>

              {/* AI Recommendation Explanation */}
              <p className="text-xs text-[#B8BEC7] leading-relaxed flex items-start gap-1.5 mb-3 font-light">
                <Sparkles className="w-3.5 h-3.5 text-[#C7AD85] shrink-0 mt-0.5" />
                <span>{explanation}</span>
              </p>

              {/* Select Journey Action Row */}
              <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.16em] ${
                    isSelected ? 'text-[#C7AD85]' : 'text-[#858D99]'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Selected Journey
                    </>
                  ) : (
                    'Select Journey'
                  )}
                </span>

                {onConfigureRoute && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRoute?.(route.id);
                      onConfigureRoute(route);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-[10.5px] font-sans uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#C7AD85] text-[#05080D] font-semibold'
                        : 'bg-[#060A10] border border-[#C7AD85]/35 text-[#C7AD85] hover:bg-[#C7AD85] hover:text-[#05080D]'
                    }`}
                  >
                    <span>Configure Fare</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
