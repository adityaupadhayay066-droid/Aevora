import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ticket, LayoutGrid, Sparkles } from 'lucide-react';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { travelApi } from '../services/api';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import GlobeCanvas from '../components/explorer/GlobeCanvas';
import RouteFilterBar from '../components/explorer/RouteFilterBar';
import JourneyTimelineHUD from '../components/explorer/JourneyTimelineHUD';
import RouteDetailsDrawer from '../components/explorer/RouteDetailsDrawer';
import RouteComparisonModal from '../components/explorer/RouteComparisonModal';
import RouteIntelligenceModal from '../components/explorer/RouteIntelligenceModal';
import LiveTrainTrackerModal from '../components/intelligence/LiveTrainTrackerModal';
import BookingModal from '../components/booking/BookingModal';
import BookingTrackerPanel from '../components/booking/BookingTrackerPanel';

/**
 * Phase 3 — Route Explorer Page (Luxury Atelier Cartography HUD)
 * Full-viewport interactive 3D globe, multi-modal search & comparison,
 * AI forecast intelligence, live train tracking, and booking creation/lifecycle.
 */
export default function RouteExplorerPage() {
  const [searchParams] = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();

  const initialCorridor = searchParams.get('corridor');
  const initialFrom = searchParams.get('from') || '';
  const initialTo = searchParams.get('to') || '';
  const initialDate = searchParams.get('date') || undefined;
  const initialPassengers = searchParams.get('passengers') || 1;

  const {
    routes,
    activeRoute,
    alternativeRoutes,
    activeLegIndex,
    setActiveLegIndex,
    selectedWaypoint,
    setSelectedWaypoint,
    isPlaying,
    setIsPlaying,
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
    cameraTarget,
    selectRoute,
    focusWaypoint,
    focusPreset,
    searchMultiModalRoutes,
    fetchLiveTrainTracking,
    resetFilters,
    isLoading,
    dataSource,
    searchMessage,
    searchError,
    hasSearched,
    forecasts,
    isForecastLoading,
    liveTrainStatus,
    isLiveStatusLoading,
  } = useMultiModalSearch({
    corridor: initialCorridor,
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

  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingClass, setBookingClass] = useState('3A');
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [comparedIds, setComparedIds] = useState([]);
  const [corridors, setCorridors] = useState([]);

  const toggleCompareRoute = useCallback((routeId) => {
    setComparedIds((prev) => {
      if (prev.includes(routeId)) return prev.filter((id) => id !== routeId);
      if (prev.length >= 4) return [...prev.slice(1), routeId];
      return [...prev, routeId];
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    travelApi
      .getCorridors({ limit: 4 })
      .then((res) => {
        if (cancelled) return;
        const list = res?.data?.corridors || res?.data || [];
        if (Array.isArray(list)) setCorridors(list.slice(0, 4));
      })
      .catch(() => {
        if (!cancelled) setCorridors([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initialFrom && initialTo) {
      searchMultiModalRoutes({
        origin: initialFrom,
        destination: initialTo,
        date: initialDate,
        passengers: initialPassengers,
      });
    }
  }, [initialFrom, initialTo, initialDate, initialPassengers]);

  const handleOpenLiveTrack = (trainNum) => {
    const num = trainNum || activeRoute?.serviceNumber || '';
    setTrackedTrainNum(num);
    setLiveModalOpen(true);
    if (num && num !== 'SVC') {
      fetchLiveTrainTracking(num);
    }
  };

  const handleOpenBooking = (_route, travelClass = '3A') => {
    setBookingError('');
    setBookingClass(travelClass);
    setBookingModalOpen(true);
  };

  return (
    <div className="relative min-h-screen w-full bg-[#080C0A] text-[#F1F3ED] overflow-x-clip pt-20 sm:pt-24 font-atelier-sans">
      {/* 3D Luxury Cartography Globe */}
      <div className="relative h-[38vh] min-h-[260px] lg:absolute lg:inset-0 lg:h-full w-full z-0">
        <GlobeCanvas
          activeRoute={activeRoute}
          activeLegIndex={activeLegIndex}
          activeModes={activeModes}
          selectedWaypoint={selectedWaypoint}
          cameraTarget={cameraTarget}
          reducedMotion={reducedMotion}
          onSelectLeg={(idx) => {
            setIsPlaying(false);
            setActiveLegIndex(idx);
          }}
          onSelectWaypoint={focusWaypoint}
        />
      </div>

      {/* Responsive HUD Overlay Grid */}
      <div className="relative z-10 lg:pointer-events-none lg:min-h-[calc(100vh-96px)] p-4 sm:p-5 lg:px-6 lg:pb-5 flex flex-col justify-between gap-3">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="lg:pointer-events-auto relative z-20 shrink-0">
            <RouteFilterBar
              routes={routes}
              activeRoute={activeRoute}
              corridors={corridors}
              originQuery={originQuery}
              setOriginQuery={setOriginQuery}
              destinationQuery={destinationQuery}
              setDestinationQuery={setDestinationQuery}
              departureDate={departureDate}
              setDepartureDate={setDepartureDate}
              passengers={passengers}
              setPassengers={setPassengers}
              activeModes={activeModes}
              toggleMode={toggleMode}
              sortBy={sortBy}
              setSortBy={setSortBy}
              comparedIds={comparedIds}
              onToggleCompare={toggleCompareRoute}
              isLoading={isLoading}
              dataSource={dataSource}
              searchMessage={searchMessage}
              searchError={searchError}
              hasSearched={hasSearched}
              reducedMotion={reducedMotion}
              onSelectRoute={selectRoute}
              onSearch={searchMultiModalRoutes}
              onReset={resetFilters}
              onFocusPreset={focusPreset}
            />
          </div>

          {/* Quiet Top-Center Telemetry & Action Strip (in-flow so it never overlaps panels) */}
          <div className="lg:pointer-events-auto order-first lg:order-2 flex flex-wrap items-center justify-center gap-2">
            <div className="pointer-events-none hidden xl:flex items-center px-3.5 py-1.5 rounded-[2px] bg-[#0E1511]/85 border border-[#C4A77D]/18 backdrop-blur-md text-[10px] uppercase tracking-[0.22em] text-[#8E9B90]">
              <span>Orbit &bull; Zoom &bull; Select Waypoint</span>
            </div>

            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="px-3.5 py-1.5 rounded-[2px] bg-[#0E1511]/90 hover:bg-[#142219] border border-[#C4A77D]/30 backdrop-blur-md text-[10px] font-mono tabular-nums uppercase tracking-[0.18em] text-[#F1F3ED] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Ticket className="w-3 h-3 text-[#C4A77D]" />
              <span>Bookings ({bookings.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-3.5 py-1.5 rounded-[2px] bg-[#142219]/90 hover:bg-[#315B40] border border-[#C4A77D]/40 backdrop-blur-md text-[10px] font-mono uppercase tracking-[0.18em] text-[#F1F3ED] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <LayoutGrid className="w-3 h-3 text-[#C4A77D]" />
              <span>Compare Matrix{comparedIds.length > 0 ? ` (${comparedIds.length})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              className="px-3.5 py-1.5 rounded-[2px] bg-[#142219]/90 hover:bg-[#315B40] border border-[#C4A77D]/40 backdrop-blur-md text-[10px] font-mono uppercase tracking-[0.18em] text-[#C4A77D] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>AI Intelligence</span>
            </button>
          </div>

          {activeRoute && (
            <div className="lg:pointer-events-auto order-3">
              <RouteDetailsDrawer
                route={activeRoute}
                alternativeRoutes={alternativeRoutes}
                activeLegIndex={activeLegIndex}
                selectedWaypoint={selectedWaypoint}
                forecasts={forecasts}
                isForecastLoading={isForecastLoading}
                passengers={passengers}
                onChangePassengers={setPassengers}
                reducedMotion={reducedMotion}
                onClearWaypoint={() => setSelectedWaypoint(null)}
                onSelectLeg={(idx) => {
                  setIsPlaying(false);
                  setActiveLegIndex(idx);
                }}
                onSelectRoute={selectRoute}
                onOpenLiveTrack={handleOpenLiveTrack}
                onOpenBooking={handleOpenBooking}
              />
            </div>
          )}
        </div>

        {/* Bottom Scrubber Bar */}
        {activeRoute && (
          <div className="lg:pointer-events-auto order-3">
            <JourneyTimelineHUD
              route={activeRoute}
              activeLegIndex={activeLegIndex}
              isPlaying={isPlaying}
              reducedMotion={reducedMotion}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onSelectLeg={(idx) => {
                setIsPlaying(false);
                setActiveLegIndex(idx);
              }}
            />
          </div>
        )}
      </div>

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
        defaultClass={bookingClass}
        defaultPassengers={passengers}
        stayDestinationName={destinationQuery || activeRoute?.destination?.city}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={() => {
          setTrackerOpen(true);
        }}
      />

      {/* Booking Lifecycle Overlay */}
      {trackerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Booking Lifecycle Tracker"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setTrackerOpen(false);
          }}
        >
          <div className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto aveora-scroll relative rounded-[2px]">
            <BookingTrackerPanel
              bookings={bookings}
              isLoading={isBookingsLoading}
              onRefresh={fetchBookings}
              onCancelBooking={cancelBooking}
              onAdvanceStatus={advanceLifecycleStatus}
              onTrackLive={(num) => {
                setTrackerOpen(false);
                handleOpenLiveTrack(num);
              }}
              onClose={() => setTrackerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Route Comparison Matrix Modal */}
      <RouteComparisonModal
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        routes={routes}
        comparedIds={comparedIds}
        onToggleCompare={toggleCompareRoute}
        onSelectRoute={selectRoute}
        onBookRoute={(r) => handleOpenBooking(r, r?.availableClasses?.[0] || '3A')}
      />

      {/* AI Route Intelligence Modal */}
      <RouteIntelligenceModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        originQuery={originQuery}
        destinationQuery={destinationQuery}
        departureDate={departureDate}
        routes={routes}
      />
    </div>
  );
}
