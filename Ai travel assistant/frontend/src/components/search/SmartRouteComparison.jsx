import React from 'react';
import {
  Train, Plane, Bus, Ship, ArrowRight, Clock,
  Layers, Sparkles, Globe2, CheckCircle2
} from 'lucide-react';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Smart Route Comparison matrix & alternative itinerary cards.
 * Highlights fastest, cheapest, fewest transfers, and multi-modal combinations.
 */
export default function SmartRouteComparison({
  routes = [],
  activeRoute,
  sortBy,
  onChangeSort,
  onSelectRoute,
  onInspectOnGlobe,
  onBookRoute,
}) {
  if (!routes || routes.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-[#111A14]/80 border border-[#C4A77D]/20 text-center">
        <p className="text-sm font-semibold text-[#F1F3ED] mb-1">
          No matching multi-modal routes found
        </p>
        <p className="text-xs text-[#8F9E93]">
          Adjust origin, destination, or transport mode filters to explore alternative corridors.
        </p>
      </div>
    );
  }

  const fastestId = [...routes].sort((a, b) => a.totalDurationMin - b.totalDurationMin)[0]?.id;
  const cheapestId = [...routes].sort((a, b) => a.estimatedCostInr - b.estimatedCostInr)[0]?.id;

  return (
    <div className="space-y-4">
      {/* Sort & Comparison Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#F1F3ED]">
            Smart Route Comparison ({routes.length} options)
          </h3>
          <p className="text-xs text-[#8F9E93]">
            Compare duration, total fares, transfer points, and multi-modal mode mix.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'recommended', label: 'Recommended' },
            { id: 'fastest', label: 'Fastest' },
            { id: 'cheapest', label: 'Lowest Fare' },
            { id: 'fewest_transfers', label: 'Fewest Transfers' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeSort?.(opt.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-all cursor-pointer ${
                sortBy === opt.id
                  ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                  : 'bg-[#111A14]/75 border-white/10 text-[#A6B1A7] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Comparison Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {routes.map((route) => {
          const isSelected = activeRoute?.id === route.id;
          const isFastest = route.id === fastestId;
          const isCheapest = route.id === cheapestId;
          const transfersCount = Math.max(0, (route.legs?.length || 1) - 1);

          return (
            <div
              key={route.id}
              onClick={() => onSelectRoute?.(route.id)}
              className={`p-5 rounded-2xl border backdrop-blur-xl transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#17221A]/90 border-[#C4A77D]/70 shadow-[0_12px_36px_rgba(49,91,64,0.35)]'
                  : 'bg-[#111A14]/75 border-white/10 hover:border-[#C4A77D]/35'
              }`}
            >
              <div>
                {/* Top Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#315B40]/35 border border-[#315B40]/60 text-[10px] font-mono uppercase tracking-wider text-[#91B39A]">
                      {route.badge}
                    </span>
                    {isFastest && (
                      <span className="px-2 py-0.5 rounded-full bg-[#C4A77D]/15 border border-[#C4A77D]/45 text-[10px] font-mono text-[#C4A77D] flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" /> Fastest
                      </span>
                    )}
                    {isCheapest && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
                        Best Value
                      </span>
                    )}
                  </div>

                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#C4A77D]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Selected
                    </span>
                  )}
                </div>

                {/* Title & Tagline */}
                <h4 className="font-display text-sm sm:text-base font-bold text-[#F1F3ED] mb-1">
                  {route.name}
                </h4>
                <p className="text-xs text-[#A6B1A7] font-light mb-4">
                  {route.tagline}
                </p>

                {/* Mode Chain Pill Visualization */}
                <div className="flex flex-wrap items-center gap-1.5 mb-4">
                  {route.legs.map((leg, idx) => {
                    const mm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
                    const Icon = MODE_ICONS[leg.mode] || Train;
                    return (
                      <React.Fragment key={leg.id}>
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0B100D]/80 border border-white/10 text-[10.5px] font-mono text-[#D4DDD6]">
                          <Icon className="w-3 h-3" style={{ color: mm.color }} />
                          <span>{leg.from.code}→{leg.to.code}</span>
                        </span>
                        {idx < route.legs.length - 1 && (
                          <ArrowRight className="w-3 h-3 text-[#6F8D76]" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Metrics & Actions Footer */}
              <div className="pt-3.5 border-t border-white/10 space-y-3">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">Duration</span>
                    <span className="font-mono font-semibold text-[#F1F3ED] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#C4A77D]" />
                      {formatDuration(route.totalDurationMin)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">Transfers</span>
                    <span className="font-mono font-semibold text-[#F1F3ED] flex items-center gap-1">
                      <Layers className="w-3 h-3 text-[#91B39A]" />
                      {transfersCount === 0 ? 'Direct' : `${transfersCount} Hub${transfersCount > 1 ? 's' : ''}`}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">Est. Fare</span>
                    <span className="font-mono font-bold text-[#C4A77D]">
                      ₹{route.estimatedCostInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {onInspectOnGlobe && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspectOnGlobe(route);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs font-medium text-[#D4DDD6] hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Globe2 className="w-3.5 h-3.5 text-[#C4A77D]" />
                      <span>3D Globe</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRoute?.(route.id);
                      onBookRoute?.(route);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Book / Configure</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
