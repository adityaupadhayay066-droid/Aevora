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
 * Editorial AI Route Recommendations & Comparison List.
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
            className="h-32 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.18] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!routes || routes.length === 0) {
    return (
      <div className="p-8 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] text-center space-y-2">
        <p className="font-atelier text-xl text-[#F4F3ED]">
          No Matching Corridors Found
        </p>
        <p className="text-xs text-[#9BA99F] max-w-sm mx-auto leading-relaxed">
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
      <div className="flex flex-col gap-3 pb-3 border-b border-[#CDB58F]/[0.18]">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#CDB58F] block">
              AI Route Recommendations
            </span>
            <h2 className="font-atelier text-2xl font-normal text-[#F4F3ED]">
              Curated <span className="italic text-[#CDB58F]">Corridors</span>
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[#9BA99F]">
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
                className={`px-3 py-1.5 rounded-sm text-[11px] font-sans tracking-wide border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#47765B]/35 border-[#CDB58F] text-[#F4F3ED] font-medium'
                    : 'bg-[#111913] border-[#CDB58F]/[0.18] text-[#9BA99F] hover:text-[#F4F3ED]'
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
              className={`p-4 rounded-sm border transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#151F18] border-[#CDB58F] shadow-[inset_3px_0_0_#CDB58F]'
                  : 'bg-[#111913] border-[#CDB58F]/[0.18] hover:border-[#CDB58F]/45 hover:bg-[#151F18]/70'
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
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.18] text-[10px] font-mono uppercase tracking-wider text-[#F4F3ED]"
                      >
                        <Icon className="w-3 h-3 text-[#CDB58F]" />
                        <span>{mm.label}</span>
                      </span>
                    );
                  })}
                  {isFastest && (
                    <span className="px-2 py-0.5 rounded-sm bg-[#47765B]/30 border border-[#47765B] text-[10px] font-mono text-[#F4F3ED]">
                      Fastest
                    </span>
                  )}
                  {isCheapest && (
                    <span className="px-2 py-0.5 rounded-sm bg-[#CDB58F]/15 border border-[#CDB58F]/45 text-[10px] font-mono text-[#CDB58F]">
                      Lowest Fare
                    </span>
                  )}
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono text-base font-semibold text-[#CDB58F] tabular-nums">
                    ₹{displayFare.toLocaleString('en-IN')}
                  </span>
                  <span className="block text-[9.5px] font-mono text-[#9BA99F]">
                    {passengers > 1 ? `for ${passengers} pax` : 'est. base'}
                  </span>
                </div>
              </div>

              {/* Departure -> Arrival & Route Title */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <h3 className="font-atelier text-lg font-normal text-[#F4F3ED]">
                  {route.origin.city} ({route.origin.code}){' '}
                  <span className="text-[#CDB58F] mx-1">&rarr;</span>{' '}
                  {route.destination.city} ({route.destination.code})
                </h3>
              </div>

              {/* Metrics Row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#9BA99F] mb-2.5">
                <span className="inline-flex items-center gap-1 text-[#F4F3ED]">
                  <Clock className="w-3 h-3 text-[#CDB58F]" />
                  {formatDuration(route.totalDurationMin)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Layers className="w-3 h-3 text-[#47765B]" />
                  {transfersCount === 0
                    ? 'Direct'
                    : `${transfersCount} Transfer${transfersCount > 1 ? 's' : ''}`}
                </span>
                <span>{route.totalDistanceKm} km</span>
              </div>

              {/* AI Recommendation Explanation */}
              <p className="text-xs text-[#9BA99F] leading-relaxed flex items-start gap-1.5 mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#CDB58F] shrink-0 mt-0.5" />
                <span>{explanation}</span>
              </p>

              {/* Select Journey Action Row */}
              <div className="pt-2.5 border-t border-[#CDB58F]/[0.14] flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] ${
                    isSelected ? 'text-[#CDB58F]' : 'text-[#9BA99F]'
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
                    className={`px-3 py-1.5 rounded-sm text-[10.5px] font-sans uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#CDB58F] text-[#0B100D] font-semibold'
                        : 'bg-[#0B100D] border border-[#CDB58F]/35 text-[#CDB58F] hover:bg-[#CDB58F] hover:text-[#0B100D]'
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
