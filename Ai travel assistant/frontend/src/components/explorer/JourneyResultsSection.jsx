import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Bus,
  Check,
  MapPin,
  Plane,
  Radio,
  RefreshCw,
  Ship,
  SlidersHorizontal,
  Train,
} from 'lucide-react';
import Container from '../ui/Container';
import { formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * 05 / Journey Search Results (#0C1712 Midnight Forest)
 * Clean editorial horizontal timelines with sorting, filters, loading, empty & retry states.
 */
export default function JourneyResultsSection({
  routes = [],
  activeRoute,
  comparedIds = [],
  sortBy,
  setSortBy,
  isLoading,
  hasSearched,
  searchError,
  onRetry,
  onSelectRoute,
  onToggleCompare,
  onOpenLiveTrack,
  onOpenBooking,
}) {
  const [maxFareFilter, setMaxFareFilter] = useState('all'); // 'all' | '1500' | '4000' | '8000'
  const [maxTransfersFilter, setMaxTransfersFilter] = useState('all'); // 'all' | '0' | '1'
  const [maxDurationFilter, setMaxDurationFilter] = useState('all'); // 'all' | '360' | '720'

  const refinedRoutes = useMemo(() => {
    return routes.filter((r) => {
      const fare = Number(r.estimatedCostInr || 0);
      const dur = Number(r.totalDurationMin || 0);
      const transfers = r.transfersCount ?? Math.max(0, (r.legs?.length || 1) - 1);

      if (maxFareFilter !== 'all' && fare > Number(maxFareFilter)) return false;
      if (maxDurationFilter !== 'all' && dur > Number(maxDurationFilter)) return false;
      if (maxTransfersFilter !== 'all' && transfers > Number(maxTransfersFilter)) return false;
      return true;
    });
  }, [routes, maxFareFilter, maxTransfersFilter, maxDurationFilter]);

  return (
    <section
      id="journey-results"
      className="bg-[#0C1712] text-[#F1EBDD] py-16 sm:py-24 border-b border-[rgba(220,215,195,0.15)]"
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[#BDA77E] block mb-2">
              Verified Schedules
            </span>
            <h2 className="font-atelier text-3xl sm:text-5xl text-[#F1EBDD] font-normal">
              Journey <span className="italic text-[#BDA77E]">Results.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <div className="inline-flex items-center gap-1.5 text-[#899889]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#BDA77E]" />
              <select
                value={maxFareFilter}
                onChange={(e) => setMaxFareFilter(e.target.value)}
                aria-label="Filter by maximum fare"
                className="h-9 px-2.5 rounded-[2px] bg-[#14231C] border border-[rgba(220,215,195,0.18)] text-[#F1EBDD] focus:outline-none cursor-pointer"
              >
                <option value="all">Any Fare</option>
                <option value="1500">Under ₹1,500</option>
                <option value="4000">Under ₹4,000</option>
                <option value="8000">Under ₹8,000</option>
              </select>

              <select
                value={maxDurationFilter}
                onChange={(e) => setMaxDurationFilter(e.target.value)}
                aria-label="Filter by maximum duration"
                className="h-9 px-2.5 rounded-[2px] bg-[#14231C] border border-[rgba(220,215,195,0.18)] text-[#F1EBDD] focus:outline-none cursor-pointer"
              >
                <option value="all">Any Duration</option>
                <option value="360">Under 6 hrs</option>
                <option value="720">Under 12 hrs</option>
              </select>

              <select
                value={maxTransfersFilter}
                onChange={(e) => setMaxTransfersFilter(e.target.value)}
                aria-label="Filter by transfers"
                className="h-9 px-2.5 rounded-[2px] bg-[#14231C] border border-[rgba(220,215,195,0.18)] text-[#F1EBDD] focus:outline-none cursor-pointer"
              >
                <option value="all">Any Transfers</option>
                <option value="0">Direct Only</option>
                <option value="1">Up to 1 Transfer</option>
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#BDA77E]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort results"
                className="h-9 px-3 rounded-[2px] bg-[#14231C] border border-[rgba(220,215,195,0.18)] text-[#F1EBDD] focus:outline-none cursor-pointer"
              >
                <option value="recommended">Recommended</option>
                <option value="cheapest">Lowest Price</option>
                <option value="fastest">Shortest Duration</option>
                <option value="fewest_transfers">Fewest Transfers</option>
              </select>
            </div>
          </div>
        </div>

        {searchError ? (
          <div className="p-8 rounded-[2px] bg-[#14231C] border border-red-400/35 text-center space-y-4">
            <AlertCircle className="w-7 h-7 text-red-300 mx-auto" />
            <p className="text-sm text-[#F1EBDD]">{searchError}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-5 py-2.5 rounded-[2px] bg-[#BDA77E] text-[#0C1712] text-[11px] font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Search</span>
              </button>
            )}
          </div>
        ) : isLoading ? (
          <div className="space-y-4" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-[2px] bg-[#14231C]/70 border border-[rgba(220,215,195,0.12)] animate-pulse"
              />
            ))}
          </div>
        ) : refinedRoutes.length === 0 ? (
          <div className="p-12 rounded-[2px] bg-[#14231C]/60 border border-[rgba(220,215,195,0.15)] text-center space-y-3">
            <MapPin className="w-7 h-7 text-[#BDA77E] mx-auto opacity-80" />
            <h3 className="font-atelier text-2xl text-[#F1EBDD]">
              {hasSearched ? 'No Matching Journeys' : 'Begin Your Route Discovery'}
            </h3>
            <p className="text-xs sm:text-sm text-[#D8C9AB] max-w-lg mx-auto font-light">
              {hasSearched
                ? 'No verified services matched your current filters. Adjust fare, duration, or transport filters above.'
                : 'Enter your origin and destination in the search section above to view verified schedules.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(220,215,195,0.15)] border-y border-[rgba(220,215,195,0.15)]">
            {refinedRoutes.map((route) => {
              const selected = activeRoute?.id === route.id;
              const compared = comparedIds.includes(route.id);
              const transfers = route.transfersCount ?? Math.max(0, route.legs.length - 1);
              const ModeIcon = MODE_ICON_MAP[route.mode] || Train;

              return (
                <article
                  key={route.id}
                  className={`py-7 px-4 sm:px-6 transition-colors ${
                    selected ? 'bg-[#14231C]' : 'hover:bg-[#14231C]/55'
                  }`}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    {/* Provider */}
                    <div className="lg:col-span-4 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#BDA77E]">
                          <ModeIcon className="w-3.5 h-3.5" />
                          <span>{route.badge}</span>
                        </span>
                        <span className="text-[10.5px] font-mono text-[#899889]">
                          {route.availability || 'Available'}
                        </span>
                      </div>
                      <h3 className="font-atelier text-2xl sm:text-[26px] text-[#F1EBDD] font-normal leading-snug">
                        {route.provider || route.name}
                      </h3>
                      <p className="text-xs font-mono text-[#899889]">
                        {route.serviceNumber !== 'SVC' ? `#${route.serviceNumber} • ` : ''}
                        {route.bookingStatus || 'Scheduled'}
                      </p>
                    </div>

                    {/* Editorial Timeline */}
                    <div className="lg:col-span-4 flex items-center justify-between gap-4">
                      <div>
                        <span className="text-xl font-mono text-[#F1EBDD] block">
                          {route.departureTime || '—'}
                        </span>
                        <span className="text-xs text-[#D8C9AB]">
                          {route.origin?.city} ({route.origin?.code})
                        </span>
                      </div>

                      <div className="flex-1 text-center px-2">
                        <span className="text-[11px] font-mono text-[#BDA77E] block">
                          {formatDuration(route.totalDurationMin)}
                        </span>
                        <div className="h-px bg-[rgba(220,215,195,0.25)] my-2 relative">
                          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#BDA77E]" />
                          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#F1EBDD]" />
                        </div>
                        <span className="text-[10px] font-mono text-[#899889]">
                          {transfers === 0 ? 'Direct' : `${transfers} Transfer(s)`} &bull;{' '}
                          {route.totalDistanceKm} km
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-xl font-mono text-[#F1EBDD] block">
                          {route.arrivalTime || '—'}
                        </span>
                        <span className="text-xs text-[#D8C9AB]">
                          {route.destination?.city} ({route.destination?.code})
                        </span>
                      </div>
                    </div>

                    {/* Fare & Actions */}
                    <div className="lg:col-span-4 flex flex-wrap items-center justify-between lg:justify-end gap-3">
                      <div className="lg:text-right mr-2">
                        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#899889] block">
                          Fare
                        </span>
                        <span className="font-atelier text-3xl text-[#BDA77E]">
                          ₹{Number(route.estimatedCostInr || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectRoute?.(route.id)}
                        className={`px-3.5 py-2 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.14em] cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#BDA77E]/15 border-[#BDA77E] text-[#BDA77E]'
                            : 'border-[rgba(220,215,195,0.2)] text-[#D8C9AB] hover:border-[#BDA77E]'
                        }`}
                      >
                        {selected ? 'On Map' : 'Plot Map'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleCompare?.(route.id)}
                        className={`px-3.5 py-2 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          compared
                            ? 'bg-[#26352A] border-[#BDA77E] text-[#F1EBDD]'
                            : 'border-[rgba(220,215,195,0.2)] text-[#899889] hover:text-[#F1EBDD]'
                        }`}
                      >
                        {compared && <Check className="w-3 h-3 text-[#BDA77E]" />}
                        <span>{compared ? 'Comparing' : 'Compare'}</span>
                      </button>

                      {route.isBookableTrain && (
                        <button
                          type="button"
                          onClick={() => onOpenLiveTrack?.(route.serviceNumber)}
                          className="px-3 py-2 rounded-[2px] border border-[rgba(220,215,195,0.2)] hover:border-[#BDA77E] text-[10.5px] font-mono uppercase text-[#899889] hover:text-[#F1EBDD] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Radio className="w-3 h-3 text-[#BDA77E]" />
                          <span>Live</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenBooking?.(route, route.availableClasses?.[0] || '3A')}
                        className="px-5 py-2 rounded-[2px] bg-[#BDA77E] hover:bg-[#D8C9AB] text-[#0C1712] text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Book</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Container>
    </section>
  );
}
