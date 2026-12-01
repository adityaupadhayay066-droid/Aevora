import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Train, Plane, Bus, Ship, Search, ArrowRightLeft,
  Calendar, Sparkles, Radio, Globe2, Clock, Layers, Info
} from 'lucide-react';
import Container from '../components/ui/Container';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import StationAutocompleteInput from '../components/search/StationAutocompleteInput';
import SmartRouteComparison from '../components/search/SmartRouteComparison';
import FareBreakdownCard from '../components/search/FareBreakdownCard';
import AIForecastPanel from '../components/intelligence/AIForecastPanel';
import LiveTrainTrackerModal from '../components/intelligence/LiveTrainTrackerModal';
import BookingModal from '../components/booking/BookingModal';
import BookingTrackerPanel from '../components/booking/BookingTrackerPanel';
import { TRANSPORT_MODES, formatDuration } from '../data/routeExplorerData';

const MODE_TABS = [
  { id: 'all', label: 'Multi-Modal All', icon: Layers },
  { id: 'rail', label: 'Trains', icon: Train },
  { id: 'air', label: 'Flights', icon: Plane },
  { id: 'road', label: 'Buses', icon: Bus },
  { id: 'transit', label: 'Ferries', icon: Ship },
];

/**
 * Multi-Modal Journey Planner, Smart Comparison, AI Intelligence & Booking Workspace (/plan).
 * Connects directly to Phase 3 — 3D Route Explorer (/explore).
 */
export default function JourneyPlannerPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialFrom = searchParams.get('from') || '';
  const initialTo = searchParams.get('to') || '';
  const initialDate = searchParams.get('date') || undefined;
  const initialMode = searchParams.get('mode') || 'all';
  const initialPassengers = searchParams.get('passengers') || 1;

  const {
    routes,
    activeRoute,
    activeLegIndex,
    setActiveLegIndex,
    originQuery,
    setOriginQuery,
    destinationQuery,
    setDestinationQuery,
    departureDate,
    setDepartureDate,
    passengers,
    setPassengers,
    activeModes,
    toggleMode,
    sortBy,
    setSortBy,
    selectRoute,
    searchMultiModalRoutes,
    fetchLiveTrainTracking,
    resetFilters,
    isLoading,
    dataSource,
    searchMessage,
    forecasts,
    isForecastLoading,
    liveTrainStatus,
    isLiveStatusLoading,
  } = useMultiModalSearch({
    from: initialFrom,
    to: initialTo,
    date: initialDate,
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
  const [travelClass, setTravelClass] = useState('3A');
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('12005');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  // Run initial search when arriving from Home JourneySearch
  useEffect(() => {
    if (initialFrom && initialTo) {
      searchMultiModalRoutes();
    }
  }, [initialFrom, initialTo]);

  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      setTravelClass(activeRoute.availableClasses[0]);
    }
  }, [activeRoute?.id]);

  const handleModeTabSelect = (modeId) => {
    setSelectedModeTab(modeId);
    if (modeId === 'all') {
      ['rail', 'air', 'road', 'transit'].forEach((m) => {
        if (!activeModes.includes(m)) toggleMode(m);
      });
    } else {
      ['rail', 'air', 'road', 'transit'].forEach((m) => {
        if (m === modeId && !activeModes.includes(m)) toggleMode(m);
        if (m !== modeId && activeModes.includes(m)) toggleMode(m);
      });
    }
  };

  const handleSwap = () => {
    const tmp = originQuery;
    setOriginQuery(destinationQuery);
    setDestinationQuery(tmp);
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

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F1F3ED] pt-28 pb-24">
      <Container className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17221A] border border-[#C4A77D]/30 text-[11px] font-mono uppercase tracking-wider text-[#C4A77D] mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Multi-Modal Command & Bookings</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F3ED] tracking-tight">
              Plan, Compare & <span className="font-editorial italic font-normal text-[#C4A77D]">Track</span>
            </h1>
            <p className="text-sm text-[#A6B1A7] font-light mt-1.5 max-w-2xl">
              Search trains, flights, buses, ferries, and multi-modal itineraries with AI delay/crowd/occupancy/fare forecasts, live train telemetry, and end-to-end bookings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenLiveTrack(activeRoute?.serviceNumber)}
              className="px-4 py-2 rounded-xl bg-[#111A14] hover:bg-[#17221A] border border-[#C4A77D]/35 text-xs font-semibold text-[#F1F3ED] flex items-center gap-2 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>Live Train Status</span>
            </button>
            <button
              type="button"
              onClick={() => handleInspectOnGlobe(activeRoute)}
              className="px-4 py-2 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] flex items-center gap-2 cursor-pointer"
            >
              <Globe2 className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>Open 3D Route Explorer</span>
            </button>
          </div>
        </div>

        {/* Multi-Modal Search Bar Card */}
        <section className="p-5 sm:p-6 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {MODE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = selectedModeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleModeTabSelect(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                        : 'bg-white/5 border-white/10 text-[#A6B1A7] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-[11px] font-mono text-[#8F9E93]">
              {dataSource === 'live' ? 'Live Express/FastAPI Sync' : 'Verified Multi-Modal Index'}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchMultiModalRoutes();
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.25fr_40px_1.25fr_1fr_auto] gap-3 items-end"
          >
            <StationAutocompleteInput
              label="From Station / Hub"
              value={originQuery}
              onChange={setOriginQuery}
              placeholder="e.g. New Delhi (NDLS)"
              iconColor="#C4A77D"
            />

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap origin and destination"
                className="w-10 h-10 lg:mb-1 rounded-xl bg-white/5 hover:bg-[#315B40]/40 border border-white/10 flex items-center justify-center text-[#A6B1A7] hover:text-white cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>
            </div>

            <StationAutocompleteInput
              label="To Station / Hub"
              value={destinationQuery}
              onChange={setDestinationQuery}
              placeholder="e.g. Bhubaneswar (BBS)"
              iconColor="#91B39A"
            />

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#91B39A] mb-1.5 ml-1">
                Departure Date
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A6B1A7] pointer-events-none" />
                <input
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="glass-input w-full h-12 pl-10 pr-3 rounded-xl text-sm font-medium [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isLoading}
                className="btn-forest h-12 px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Search className="w-4 h-4 text-[#C4A77D]" />
                <span>{isLoading ? 'Searching...' : 'Search Routes'}</span>
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="h-12 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#A6B1A7] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>

          {searchMessage && (
            <p className="text-xs font-mono text-[#91B39A]">{searchMessage}</p>
          )}
        </section>

        {/* AI Forecast Intelligence Strip */}
        <AIForecastPanel
          forecasts={forecasts}
          isLoading={isForecastLoading}
        />

        {/* Main Workspace Split: Smart Comparison + Active Route Details & Fare Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <SmartRouteComparison
              routes={routes}
              activeRoute={activeRoute}
              sortBy={sortBy}
              onChangeSort={setSortBy}
              onSelectRoute={selectRoute}
              onInspectOnGlobe={handleInspectOnGlobe}
              onBookRoute={() => {
                setBookingError('');
                setBookingModalOpen(true);
              }}
            />
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Active Route Leg-by-Leg & Transfer Breakdown */}
            {activeRoute && (
              <div className="p-5 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D]">
                      Leg & Transfer Breakdown
                    </span>
                    <h3 className="font-display text-base font-bold text-[#F1F3ED]">
                      {activeRoute.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInspectOnGlobe(activeRoute)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-[#C4A77D] flex items-center gap-1 cursor-pointer"
                  >
                    <Globe2 className="w-3.5 h-3.5" />
                    <span>3D View</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {activeRoute.legs.map((leg, idx) => {
                    const mm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
                    const active = idx === activeLegIndex;
                    return (
                      <div
                        key={leg.id}
                        onClick={() => setActiveLegIndex(idx)}
                        className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#17221A] border-[#C4A77D]/55'
                            : 'bg-[#0B100D]/75 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${mm.badgeClass}`}>
                            Leg {idx + 1} • {mm.label}
                          </span>
                          <span className="text-[11px] font-mono text-[#91B39A] flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDuration(leg.durationMin)} • {leg.distanceKm} km
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#F1F3ED]">
                          {leg.carrier}
                        </p>
                        <p className="text-[11px] text-[#A6B1A7] mt-0.5">
                          {leg.from.name} ({leg.from.code}) → {leg.to.name} ({leg.to.code})
                        </p>

                        {leg.transferBufferMin > 0 && (
                          <p className="mt-2 px-2.5 py-1 rounded-lg bg-[#315B40]/20 border border-[#315B40]/45 text-[10.5px] font-mono text-[#91B39A]">
                            Interchange Buffer at {leg.to.code}: {leg.transferBufferMin} min
                          </p>
                        )}

                        {leg.notes && (
                          <p className="mt-1.5 text-[11px] text-[#8F9E93] flex items-start gap-1">
                            <Info className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
                            <span>{leg.notes}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Fare Calculator */}
            <FareBreakdownCard
              route={activeRoute}
              travelClass={travelClass}
              onChangeClass={setTravelClass}
              passengers={passengers}
              onChangePassengers={setPassengers}
              onProceedToBook={() => {
                setBookingError('');
                setBookingModalOpen(true);
              }}
            />
          </div>
        </div>

        {/* Booking Lifecycle Tracker Section */}
        <BookingTrackerPanel
          bookings={bookings}
          isLoading={isBookingsLoading}
          onRefresh={fetchBookings}
          onCancelBooking={cancelBooking}
          onAdvanceStatus={advanceLifecycleStatus}
          onTrackLive={handleOpenLiveTrack}
        />
      </Container>

      {/* Live Train Tracking Modal */}
      <LiveTrainTrackerModal
        isOpen={liveModalOpen}
        onClose={() => setLiveModalOpen(false)}
        liveStatus={liveTrainStatus}
        isLoading={isLiveStatusLoading}
        defaultTrainNumber={trackedTrainNum}
        onFetchStatus={fetchLiveTrainTracking}
      />

      {/* Booking Creation Modal */}
      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        route={activeRoute}
        journeyDate={departureDate}
        defaultClass={travelClass}
        defaultPassengers={passengers}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
      />
    </div>
  );
}
