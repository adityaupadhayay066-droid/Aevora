import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bus,
  Calendar,
  CheckCircle2,
  Compass,
  GitBranch,
  Plane,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Train,
  Users,
} from 'lucide-react';
import StationAutocompleteInput from '../search/StationAutocompleteInput';
import SmartRouteComparison from '../search/SmartRouteComparison';
import FareBreakdownCard from '../search/FareBreakdownCard';
import AIForecastPanel from '../intelligence/AIForecastPanel';
import DestinationAIRouteAdvisor from './DestinationAIRouteAdvisor';

const TRANSPORT_MODES = [
  { id: 'all', label: 'All Modes', icon: Compass },
  { id: 'rail', label: 'Train', icon: Train },
  { id: 'road', label: 'Bus', icon: Bus },
  { id: 'air', label: 'Flight', icon: Plane },
  { id: 'connecting', label: 'Connecting', icon: GitBranch },
];

function openDatePicker(e) {
  try {
    e.currentTarget.showPicker?.();
  } catch {
    // Ignore restricted environments
  }
}

export default function GuidedTransportStep({
  destination,
  meta,
  todayISO,
  originQuery,
  setOriginQuery,
  destinationQuery,
  setDestinationQuery,
  departureDate,
  setDepartureDate,
  returnDate,
  setReturnDate,
  passengers,
  setPassengers,
  routes,
  activeRoute,
  sortBy,
  setSortBy,
  selectRoute,
  searchMultiModalRoutes,
  resetFilters,
  isLoading,
  searchError,
  forecasts,
  isForecastLoading,
  travelClass,
  setTravelClass,
  seatPreference,
  setSeatPreference,
  onBookRoute,
  onSkipTransport,
  onContinueToStay,
  bookedJourney,
}) {
  const [modeFilter, setModeFilter] = useState('all');

  const filteredRoutes = useMemo(() => {
    const list = Array.isArray(routes) ? routes : [];
    if (modeFilter === 'all') return list;
    if (modeFilter === 'connecting') {
      return list.filter(
        (r) =>
          r.raw?.route_type === 'Connecting' ||
          (Array.isArray(r.legs) && r.legs.length > 1) ||
          r.mode === 'multimodal'
      );
    }
    return list.filter((r) => r.mode === modeFilter);
  }, [routes, modeFilter]);

  const effectiveActiveRoute = useMemo(() => {
    if (!filteredRoutes.length) return null;
    if (activeRoute && filteredRoutes.some((r) => r.id === activeRoute.id)) {
      return activeRoute;
    }
    return filteredRoutes[0];
  }, [filteredRoutes, activeRoute]);

  const handleSearch = (e) => {
    e.preventDefault();
    searchMultiModalRoutes({
      origin: originQuery,
      destination: destinationQuery,
      date: departureDate,
      passengers,
    });
  };

  const fieldLabelCls =
    'block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] mb-1.5';

  return (
    <div className="space-y-6">
      {/* Header & Optional Skip Banner */}
      <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[rgba(200,173,128,0.14)]">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C8AD80] block mb-1">
              Step 02 · Guided Transportation (Optional)
            </span>
            <h2 className="font-atelier text-2xl sm:text-3xl text-[#F3F1E9] font-normal">
              Travel to {destination.name}
            </h2>
            <p className="text-xs text-[#A4ADA4] mt-1">
              Compare verified rail, bus, flight, and connecting corridors to{' '}
              <span className="text-[#F3F1E9]">{meta.gatewayLabel}</span> — or skip directly to accommodation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {bookedJourney && (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] bg-[#142019] border border-emerald-500/40 text-xs text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Booked: {bookedJourney.booking_reference || 'Confirmed'}</span>
              </span>
            )}
            <button
              type="button"
              onClick={onSkipTransport}
              className="h-10 px-4 rounded-[4px] bg-[#080E0B] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.28)] text-[#F3F1E9] text-xs font-mono uppercase tracking-[0.15em] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5 text-[#C8AD80]" />
              <span>Skip for Now</span>
            </button>
          </div>
        </div>

        {/* Search Controls */}
        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3.5 pt-5 items-end">
          <div className="md:col-span-6 xl:col-span-3">
            <label htmlFor="transport-origin" className={fieldLabelCls}>
              Departure City / Station
            </label>
            <StationAutocompleteInput
              id="transport-origin"
              value={originQuery}
              onChange={setOriginQuery}
              placeholder="e.g. New Delhi (NDLS)"
            />
          </div>

          <div className="md:col-span-6 xl:col-span-3">
            <label htmlFor="transport-dest" className={fieldLabelCls}>
              Destination Gateway
            </label>
            <StationAutocompleteInput
              id="transport-dest"
              value={destinationQuery}
              onChange={setDestinationQuery}
              placeholder={meta.gatewayLabel}
            />
          </div>

          <div className="md:col-span-4 xl:col-span-2">
            <label htmlFor="transport-dep-date" className={fieldLabelCls}>
              Departure Date
            </label>
            <div className="relative flex items-center">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
              <input
                id="transport-dep-date"
                type="date"
                min={todayISO}
                value={departureDate}
                onClick={openDatePicker}
                onChange={(e) => {
                  const next = e.target.value;
                  setDepartureDate(next);
                  if (returnDate && next && returnDate < next) {
                    setReturnDate(next);
                  }
                }}
                className="aveora-date-input w-full h-11 pl-9 pr-2.5 rounded-md bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="md:col-span-4 xl:col-span-2">
            <label htmlFor="transport-ret-date" className={fieldLabelCls}>
              Return Date
            </label>
            <div className="relative flex items-center">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
              <input
                id="transport-ret-date"
                type="date"
                min={departureDate || todayISO}
                value={returnDate}
                onClick={openDatePicker}
                onChange={(e) => setReturnDate(e.target.value)}
                className="aveora-date-input w-full h-11 pl-9 pr-2.5 rounded-md bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="md:col-span-4 xl:col-span-1">
            <label htmlFor="transport-pax" className={fieldLabelCls}>
              Travellers
            </label>
            <div className="relative flex items-center">
              <Users className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
              <select
                id="transport-pax"
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
                className="w-full h-11 pl-9 pr-2 rounded-md bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} Pax
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-12 xl:col-span-1 flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 xl:flex-none h-11 px-4 rounded-md bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetFilters();
                setOriginQuery(meta.defaultOrigin);
                setDestinationQuery(meta.stationQuery);
                setModeFilter('all');
              }}
              aria-label="Reset transport search"
              className="h-11 w-11 rounded-md bg-[#080E0B] border border-white/[0.14] text-[#9BA3B2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Transport Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-4 mt-4 border-t border-[rgba(200,173,128,0.12)]">
          {TRANSPORT_MODES.map((m) => {
            const Icon = m.icon;
            const active = modeFilter === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setModeFilter(m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[11px] font-sans uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C8AD80] text-[#080E0B] font-semibold'
                    : 'bg-[#080E0B] border border-white/[0.12] text-[#A4ADA4] hover:text-[#F3F1E9]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {searchError && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-md bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{searchError}</span>
          </div>
        )}
      </div>

      {/* AI Transport Recommendation */}
      <DestinationAIRouteAdvisor
        destination={destination}
        meta={meta}
        originQuery={originQuery}
        routes={routes}
        isLoadingRoutes={isLoading}
        onSelectRoute={selectRoute}
        onBookRoute={onBookRoute}
      />

      {/* Route Results OR Single Clean Empty State */}
      {isLoading || filteredRoutes.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 p-5 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)]">
            <SmartRouteComparison
              routes={filteredRoutes}
              activeRoute={effectiveActiveRoute}
              sortBy={sortBy}
              onChangeSort={setSortBy}
              onSelectRoute={selectRoute}
              onConfigureRoute={() => effectiveActiveRoute && onBookRoute(effectiveActiveRoute)}
              isLoading={isLoading}
              passengers={passengers}
            />
          </div>

          <div className="lg:col-span-6 space-y-5">
            {effectiveActiveRoute && (
              <>
                <FareBreakdownCard
                  route={effectiveActiveRoute}
                  travelClass={travelClass}
                  onChangeClass={setTravelClass}
                  passengers={passengers}
                  onChangePassengers={setPassengers}
                  seatPreference={seatPreference}
                  onChangeSeatPreference={setSeatPreference}
                  onProceedToBook={() => onBookRoute(effectiveActiveRoute)}
                />
                <AIForecastPanel forecasts={forecasts} isLoading={isForecastLoading} />
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="p-8 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] text-center space-y-4">
          <Sparkles className="w-6 h-6 text-[#C8AD80] mx-auto" />
          <div className="space-y-1.5">
            <h3 className="font-atelier text-2xl text-[#F3F1E9]">
              No {modeFilter === 'all' ? 'Direct Routes' : `${modeFilter.toUpperCase()} Services`} Found
            </h3>
            <p className="text-xs text-[#A4ADA4] max-w-lg mx-auto leading-relaxed">
              No verified schedules matched {originQuery} → {destinationQuery} for this selection.
              Try switching to All Modes, adjusting your departure hub (e.g. {meta.defaultOrigin}), or proceed directly to stays.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {modeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setModeFilter('all')}
                className="h-10 px-4 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.28)] text-xs text-[#F3F1E9] cursor-pointer"
              >
                Show All Modes
              </button>
            )}
            <button
              type="button"
              onClick={onSkipTransport}
              className="h-10 px-5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Accommodation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Next Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <p className="text-xs text-[#809587]">
          Need accommodation only? You can skip transport and reserve hotels or hostels independently.
        </p>
        <button
          type="button"
          onClick={onContinueToStay}
          className="h-10 px-5 rounded-[4px] bg-[#142019] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.3)] text-xs font-mono uppercase tracking-[0.16em] text-[#C8AD80] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <span>Proceed to Accommodation</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
