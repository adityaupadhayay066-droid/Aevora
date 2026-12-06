import React, { Suspense, lazy, useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Train,
  Plane,
  Bus,
  Ship,
  Search,
  ArrowRightLeft,
  Calendar,
  Radio,
  Globe2,
  Clock,
  Layers,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Users,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  Ticket,
  Compass,
  Navigation,
} from 'lucide-react';
import Container from '../components/ui/Container';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import StationAutocompleteInput from '../components/search/StationAutocompleteInput';
import SmartRouteComparison from '../components/search/SmartRouteComparison';
import FareBreakdownCard from '../components/search/FareBreakdownCard';
import AIForecastPanel from '../components/intelligence/AIForecastPanel';
import DestinationGuidePanel from '../components/planner/DestinationGuidePanel';
import LiveTrainTrackerModal from '../components/intelligence/LiveTrainTrackerModal';
import BookingModal from '../components/booking/BookingModal';
import BookingTrackerPanel from '../components/booking/BookingTrackerPanel';
import { TRANSPORT_MODES, formatDuration } from '../data/routeExplorerData';

const GlobeCanvas = lazy(() => import('../components/explorer/GlobeCanvas'));

const MODE_TABS = [
  { id: 'all', label: 'Multi-Modal', autocompleteMode: 'Train', icon: Layers },
  { id: 'rail', label: 'Trains', autocompleteMode: 'Train', icon: Train },
  { id: 'air', label: 'Flights', autocompleteMode: 'Flight', icon: Plane },
  { id: 'road', label: 'Buses', autocompleteMode: 'Bus', icon: Bus },
  { id: 'transit', label: 'Ferries', autocompleteMode: 'Ferry', icon: Ship },
];

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Aveora 3D AI Travel Command Center (/plan)
 * Clean destination search, AI Destination Guide & Activity Planner,
 * AI route recommendations, interactive 3D route explorer, and booking checkout.
 */
export default function JourneyPlannerPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();
  const todayISO = useMemo(() => getTodayISO(), []);

  const initialFrom = searchParams.get('from') || '';
  const initialTo = searchParams.get('to') || '';
  const initialDate = searchParams.get('date') || undefined;
  const initialMode = searchParams.get('mode') || 'all';
  const initialPassengers = Math.min(9, Math.max(1, Number(searchParams.get('passengers')) || 1));

  const {
    routes,
    activeRoute,
    activeLegIndex,
    setActiveLegIndex,
    selectedWaypoint,
    originQuery,
    setOriginQuery,
    destinationQuery,
    setDestinationQuery,
    departureDate,
    setDepartureDate,
    passengers,
    setPassengers,
    activeModes,
    setActiveModes,
    sortBy,
    setSortBy,
    cameraTarget,
    selectRoute,
    focusWaypoint,
    searchMultiModalRoutes,
    fetchLiveTrainTracking,
    resetFilters,
    isLoading,
    dataSource,
    searchMessage,
    searchError,
    setSearchError,
    forecasts,
    isForecastLoading,
    liveTrainStatus,
    isLiveStatusLoading,
  } = useMultiModalSearch({
    from: initialFrom,
    to: initialTo,
    date: initialDate,
    mode: initialMode,
    passengers: initialPassengers,
  });

  const {
    bookings,
    isLoading: isBookingsLoading,
    isSubmitting,
    error: bookingError,
    setError: setBookingError,
    fetchBookings,
    createBooking,
    cancelBooking,
    advanceLifecycleStatus,
  } = useBookingLifecycle();

  const [selectedModeTab, setSelectedModeTab] = useState(initialMode);
  const [travelClass, setTravelClass] = useState(searchParams.get('class') || '3A');
  const [seatPreference, setSeatPreference] = useState('No Preference');
  const quota = searchParams.get('quota') || undefined;
  const passengerCategory = searchParams.get('concession') || undefined;

  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('12005');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [isLedgerExpanded, setIsLedgerExpanded] = useState(false);

  const activeModeMeta = useMemo(
    () => MODE_TABS.find((t) => t.id === selectedModeTab) || MODE_TABS[0],
    [selectedModeTab]
  );

  useEffect(() => {
    if (initialFrom && initialTo) {
      searchMultiModalRoutes();
    }
  }, [initialFrom, initialTo]);

  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      setTravelClass((prev) =>
        activeRoute.availableClasses.includes(prev) ? prev : activeRoute.availableClasses[0]
      );
    }
  }, [activeRoute?.id]);

  const handleModeTabSelect = (modeId) => {
    setSelectedModeTab(modeId);
    setSearchError('');
    const nextModes = modeId === 'all' ? ['rail', 'air', 'road', 'transit'] : [modeId];
    setActiveModes(nextModes);

    if (originQuery.trim() && destinationQuery.trim()) {
      searchMultiModalRoutes({ modes: nextModes });
    }
  };

  const handleSwap = () => {
    const tmpOrigin = originQuery;
    const tmpDest = destinationQuery;
    setOriginQuery(tmpDest);
    setDestinationQuery(tmpOrigin);
    setSearchError('');
    if (tmpOrigin.trim() && tmpDest.trim() && tmpOrigin.trim().toLowerCase() !== tmpDest.trim().toLowerCase()) {
      searchMultiModalRoutes({ origin: tmpDest, destination: tmpOrigin });
    }
  };

  const handleDateChange = (nextDate) => {
    setDepartureDate(nextDate);
    if (originQuery.trim() && destinationQuery.trim()) {
      searchMultiModalRoutes({ date: nextDate });
    }
  };

  const handleLocationSelect = (field, stn) => {
    const formatted =
      activeModeMeta.autocompleteMode === 'Flight' && stn.airportCode
        ? `${stn.city || stn.station_name} (${stn.airportCode})`
        : `${stn.city || stn.station_name} (${stn.station_code})`;
    const nextOrigin = field === 'origin' ? formatted : originQuery;
    const nextDest = field === 'dest' ? formatted : destinationQuery;
    if (nextOrigin.trim() && nextDest.trim()) {
      searchMultiModalRoutes({ origin: nextOrigin, destination: nextDest });
    }
  };

  const handleResetAll = () => {
    resetFilters();
    setSelectedModeTab('all');
    setSeatPreference('No Preference');
  };

  const handleLegSelect = (leg, idx) => {
    setActiveLegIndex(idx);
    if (leg?.to && typeof leg.to.lat === 'number' && typeof leg.to.lng === 'number') {
      focusWaypoint({
        lat: leg.to.lat,
        lng: leg.to.lng,
        code: leg.to.code,
        name: leg.to.name,
      });
    }
  };

  const handleOpenLiveTrack = (trainNum) => {
    const num = trainNum || activeRoute?.serviceNumber || '12005';
    setTrackedTrainNum(num);
    setLiveModalOpen(true);
    fetchLiveTrainTracking(num);
  };

  const handleInspectOnGlobe = (route) => {
    const params = new URLSearchParams();
    if (route?.id && !route.id.startsWith('live-')) {
      params.set('corridor', route.id);
    }
    if (originQuery) params.set('from', originQuery);
    if (destinationQuery) params.set('to', destinationQuery);
    if (departureDate) params.set('date', departureDate);
    params.set('passengers', String(passengers));
    navigate(`/explore?${params.toString()}`);
  };

  const handleSubmitSearch = (e) => {
    e.preventDefault();
    searchMultiModalRoutes();
  };

  const fieldLabelCls =
    'block h-4 leading-4 text-[10px] font-mono uppercase tracking-[0.18em] text-[#B8BEC7] mb-1.5 truncate';

  return (
    <div className="relative min-h-screen bg-[#05080D] text-[#F5F3EF] pt-24 sm:pt-28 pb-20 font-sans overflow-x-clip">
      {/* Subtle Cosmic Night-Sky Atmosphere matching Aveora Homepage */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[440px] z-0 bg-cover bg-center opacity-20"
        style={{ backgroundImage: "url('/images/hero-starry-lake.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[460px] z-0 bg-gradient-to-b from-[#05080D]/40 via-[#05080D]/85 to-[#05080D]"
      />

      <Container className="relative z-10 space-y-8">
        {/* 1. Compact Editorial Hero + Clean Journey Search Bar */}
        <section className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span className="h-px w-6 bg-[#C7AD85]" />
                <span className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#C7AD85]">
                  3D AI Travel Command Center
                </span>
              </div>
              <h1 className="font-atelier font-normal text-3xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
                Your next journey, <span className="italic text-[#C7AD85]">intelligently planned.</span>
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#B8BEC7] font-light leading-relaxed">
                Enter your route to explore tourist places, plan daily activities with our local guide, and visualize your corridor in 3D.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenLiveTrack(activeRoute?.serviceNumber)}
                className="px-4 py-2 rounded-full bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.14] text-xs font-mono text-[#F5F3EF] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Live Rail Status</span>
              </button>
              <button
                type="button"
                onClick={() => setIsLedgerExpanded((v) => !v)}
                className="px-4 py-2 rounded-full bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.14] text-xs font-mono text-[#F5F3EF] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Ticket className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Bookings ({bookings.length})</span>
              </button>
            </div>
          </div>

          {/* Clean Search Bar (No Cluttered Option Strips) */}
          <div className="p-5 sm:p-6 rounded-xl bg-[#0B111A]/95 backdrop-blur-md border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_20px_50px_rgba(0,0,0,0.6)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
              <div
                role="tablist"
                aria-label="Transportation Type"
                className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
              >
                {MODE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = selectedModeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleModeTabSelect(tab.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-sans uppercase tracking-[0.14em] inline-flex items-center gap-1.5 border transition-colors shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                          : 'bg-[#060A10] border-white/[0.12] text-[#B8BEC7] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="text-[10.5px] font-mono text-[#858D99]">
                {dataSource === 'live' ? 'Live Express/FastAPI Sync' : 'Verified Corridor Index'}
              </span>
            </div>

            <form
              onSubmit={handleSubmitSearch}
              noValidate
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_38px_minmax(0,1.2fr)_175px_135px_auto] gap-3 items-end"
            >
              <StationAutocompleteInput
                label={
                  selectedModeTab === 'air'
                    ? 'From Airport'
                    : selectedModeTab === 'road'
                    ? 'From Terminal'
                    : selectedModeTab === 'transit'
                    ? 'From Port / Jetty'
                    : 'From'
                }
                value={originQuery}
                onChange={(val) => {
                  setOriginQuery(val);
                  setSearchError('');
                }}
                onSelectStation={(stn) => handleLocationSelect('origin', stn)}
                transportMode={activeModeMeta.autocompleteMode}
                surface="command"
                placeholder="e.g. New Delhi (NDLS)"
                iconColor="#C7AD85"
              />

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap departure and destination"
                  className="w-10 h-11 rounded-md bg-[#060A10] hover:border-[#C7AD85] border border-white/[0.14] flex items-center justify-center text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0" />
                </button>
              </div>

              <StationAutocompleteInput
                label={
                  selectedModeTab === 'air'
                    ? 'To Airport'
                    : selectedModeTab === 'road'
                    ? 'To Terminal'
                    : selectedModeTab === 'transit'
                    ? 'To Port / Jetty'
                    : 'To'
                }
                value={destinationQuery}
                onChange={(val) => {
                  setDestinationQuery(val);
                  setSearchError('');
                }}
                onSelectStation={(stn) => handleLocationSelect('dest', stn)}
                transportMode={activeModeMeta.autocompleteMode}
                surface="command"
                placeholder="e.g. Shimla, Leh Ladakh, Goa..."
                iconColor="#C7AD85"
              />

              <div>
                <label htmlFor="cmd-dep-date" className={fieldLabelCls}>
                  Departure Date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C7AD85] pointer-events-none" />
                  <input
                    id="cmd-dep-date"
                    type="date"
                    min={todayISO}
                    value={departureDate}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full h-11 pl-9 pr-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-[#F5F3EF] [color-scheme:dark]"
                  />
                </div>
              </div>

              <div>
                <span className={fieldLabelCls}>Passengers</span>
                <div className="h-11 px-2.5 rounded-md bg-[#060A10] border border-white/[0.14] flex items-center justify-between gap-1">
                  <span className="text-xs font-mono text-[#F5F3EF] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#C7AD85]" />
                    {passengers}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPassengers(Math.max(1, passengers - 1))}
                      disabled={passengers <= 1}
                      className="w-6 h-6 rounded hover:bg-[#131C2A] flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
                      aria-label="Decrease passengers"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPassengers(Math.min(9, passengers + 1))}
                      disabled={passengers >= 9}
                      className="w-6 h-6 rounded hover:bg-[#131C2A] flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
                      aria-label="Increase passengers"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 md:col-span-2 xl:col-span-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 xl:flex-none h-11 px-5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-sans text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{isLoading ? 'Planning...' : 'Search & Plan'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAll}
                  aria-label="Reset search filters"
                  title="Reset search"
                  className="h-11 px-3 rounded-full bg-[#060A10] hover:border-[#C7AD85]/50 border border-white/[0.14] text-xs text-[#B8BEC7] hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {(searchError || searchMessage) && (
              <div className="pt-2 border-t border-white/[0.06] text-xs">
                {searchError ? (
                  <span role="alert" className="inline-flex items-center gap-1.5 text-red-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {searchError}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[#B8BEC7]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#C7AD85]" />
                    {searchMessage}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2. Destination Guide, Tourist Places & Interactive Activity Planner */}
        {(destinationQuery.trim() || activeRoute) && (
          <DestinationGuidePanel
            originQuery={originQuery}
            destinationQuery={destinationQuery}
            departureDate={departureDate}
            passengers={passengers}
            activeRoute={activeRoute}
          />
        )}

        {/* 3. Main Editorial Split: Left = AI Recommendations | Right = Interactive 3D Route Explorer */}
        <section
          aria-label="AI Route Recommendations and 3D Globe Visualization"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-5">
            <SmartRouteComparison
              routes={routes}
              activeRoute={activeRoute}
              sortBy={sortBy}
              onChangeSort={setSortBy}
              onSelectRoute={selectRoute}
              onConfigureRoute={() => {
                setBookingError('');
                setBookingModalOpen(true);
              }}
              isLoading={isLoading}
              passengers={passengers}
            />
          </div>

          <div className="lg:col-span-7 rounded-lg bg-[#0B111A] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#C7AD85]" />
                <span className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                  Interactive 3D Route Explorer
                </span>
              </div>
              {activeRoute && (
                <button
                  type="button"
                  onClick={() => handleInspectOnGlobe(activeRoute)}
                  className="px-3 py-1 rounded-full bg-[#060A10] hover:border-[#C7AD85]/60 border border-white/[0.14] text-[10.5px] font-mono text-[#C7AD85] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>Fullscreen 3D Globe</span>
                </button>
              )}
            </div>

            <div className="relative h-[320px] sm:h-[400px] lg:h-[450px] w-full bg-[#05080D]">
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#858D99]">
                    Initializing 3D Cartography Engine...
                  </div>
                }
              >
                <GlobeCanvas
                  activeRoute={activeRoute}
                  activeLegIndex={activeLegIndex}
                  activeModes={activeModes}
                  selectedWaypoint={selectedWaypoint}
                  cameraTarget={cameraTarget}
                  reducedMotion={reducedMotion}
                />
              </Suspense>

              {activeRoute && (
                <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-md bg-[#05080D]/80 border border-white/[0.14] text-[10.5px] font-mono text-white space-y-0.5">
                  <div className="text-[#C7AD85] uppercase tracking-wider">
                    {activeRoute.origin.code} &rarr; {activeRoute.destination.code}
                  </div>
                  <div className="text-[#858D99]">
                    Drag to orbit &bull; Scroll to zoom
                  </div>
                </div>
              )}
            </div>

            {activeRoute ? (
              <div className="p-4 sm:p-5 border-t border-white/[0.08] space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-white/[0.06]">
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#858D99]">
                      Total Distance
                    </span>
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      {activeRoute.totalDistanceKm} km
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#858D99]">
                      Duration
                    </span>
                    <span className="font-mono text-sm font-semibold text-white tabular-nums inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#C7AD85]" />
                      {formatDuration(activeRoute.totalDurationMin)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#858D99]">
                      Departure
                    </span>
                    <span className="font-mono text-xs text-white truncate block">
                      {activeRoute.origin.city} ({activeRoute.origin.code})
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#858D99]">
                      Arrival
                    </span>
                    <span className="font-mono text-xs text-[#C7AD85] truncate block">
                      {activeRoute.destination.city} ({activeRoute.destination.code})
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99] flex items-center gap-1.5">
                    <Navigation className="w-3 h-3 text-[#C7AD85]" />
                    Segments &amp; Transfer Hubs (Click to focus globe)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeRoute.legs.map((leg, idx) => {
                      const mm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
                      const isLegActive = idx === activeLegIndex;
                      return (
                        <button
                          key={leg.id}
                          type="button"
                          onClick={() => handleLegSelect(leg, idx)}
                          className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                            isLegActive
                              ? 'bg-[#0F1724] border-[#C7AD85]/70'
                              : 'bg-[#060A10] border-white/[0.1] hover:border-[#C7AD85]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono mb-1">
                            <span className="text-[#C7AD85] uppercase">
                              Leg 0{idx + 1} &bull; {mm.label}
                            </span>
                            <span className="text-[#858D99]">
                              {formatDuration(leg.durationMin)} &bull; {leg.distanceKm} km
                            </span>
                          </div>
                          <p className="text-xs font-medium text-white truncate">
                            {leg.carrier}
                          </p>
                          <p className="text-[11px] font-mono text-[#B8BEC7] truncate mt-0.5">
                            {leg.from.code} &rarr; {leg.to.code}
                            {leg.transferBufferMin > 0 ? ` • ${leg.transferBufferMin}m transfer` : ''}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-[#858D99]">
                Select a recommended corridor on the left to inspect its 3D trajectory and transfer points.
              </div>
            )}
          </div>
        </section>

        {/* 4. AI Travel Intelligence & Selected Journey Fare Configuration */}
        {activeRoute && (
          <section
            aria-label="AI Travel Intelligence and Fare Configuration"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-7">
              <AIForecastPanel
                forecasts={forecasts}
                isLoading={isForecastLoading}
              />
            </div>

            <div className="lg:col-span-5">
              <FareBreakdownCard
                route={activeRoute}
                travelClass={travelClass}
                onChangeClass={setTravelClass}
                passengers={passengers}
                onChangePassengers={setPassengers}
                seatPreference={seatPreference}
                onChangeSeatPreference={setSeatPreference}
                quota={selectedModeTab === 'rail' ? quota : undefined}
                onProceedToBook={() => {
                  setBookingError('');
                  setBookingModalOpen(true);
                }}
              />
            </div>
          </section>
        )}

        {/* 5. Secondary Travel Features (Expandable Panel) */}
        <section
          aria-label="Secondary Travel Operations"
          className="rounded-lg bg-[#0B111A] border border-white/[0.12] overflow-hidden"
        >
          <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsLedgerExpanded((v) => !v)}
              aria-expanded={isLedgerExpanded}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-[#C7AD85]" />
              <div>
                <span className="text-xs font-medium text-white block">
                  Booking History, Cancellation &amp; Refund Status ({bookings.length})
                </span>
                <span className="text-[11px] text-[#858D99]">
                  Expand to manage reservations, view live train running status, or cancel trips
                </span>
              </div>
              {isLedgerExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#858D99] ml-2" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#858D99] ml-2" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOpenLiveTrack(activeRoute?.serviceNumber)}
              className="px-3.5 py-1.5 rounded-full bg-[#060A10] hover:border-[#C7AD85]/60 border border-white/[0.14] text-[11px] font-mono text-[#C7AD85] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Track Live Train</span>
            </button>
          </div>

          {isLedgerExpanded && (
            <div className="border-t border-white/[0.08]">
              <BookingTrackerPanel
                bookings={bookings}
                isLoading={isBookingsLoading}
                onRefresh={fetchBookings}
                onCancelBooking={cancelBooking}
                onAdvanceStatus={advanceLifecycleStatus}
                onTrackLive={handleOpenLiveTrack}
              />
            </div>
          )}
        </section>
      </Container>

      {/* Live Rail Telemetry Modal */}
      <LiveTrainTrackerModal
        isOpen={liveModalOpen}
        onClose={() => setLiveModalOpen(false)}
        liveStatus={liveTrainStatus}
        isLoading={isLiveStatusLoading}
        defaultTrainNumber={trackedTrainNum}
        onFetchStatus={fetchLiveTrainTracking}
      />

      {/* 4-Step Sequential Booking Modal */}
      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        route={activeRoute}
        journeyDate={departureDate}
        defaultClass={travelClass}
        defaultPassengers={passengers}
        defaultSeatPreference={seatPreference}
        quota={selectedModeTab === 'rail' ? quota : undefined}
        concession={selectedModeTab === 'rail' ? passengerCategory : undefined}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={() => setIsLedgerExpanded(true)}
      />
    </div>
  );
}
