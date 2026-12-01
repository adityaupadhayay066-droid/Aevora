import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Sparkles, Ticket, LayoutGrid, X } from 'lucide-react';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import GlobeCanvas from '../components/explorer/GlobeCanvas';
import RouteFilterBar from '../components/explorer/RouteFilterBar';
import JourneyTimelineHUD from '../components/explorer/JourneyTimelineHUD';
import RouteDetailsDrawer from '../components/explorer/RouteDetailsDrawer';
import LiveTrainTrackerModal from '../components/intelligence/LiveTrainTrackerModal';
import BookingModal from '../components/booking/BookingModal';
import BookingTrackerPanel from '../components/booking/BookingTrackerPanel';

/**
 * Phase 3 — Route Explorer Page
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
  const [trackedTrainNum, setTrackedTrainNum] = useState('12005');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingClass, setBookingClass] = useState('3A');
  const [trackerOpen, setTrackerOpen] = useState(false);

  // Trigger backend route search if navigated with ?from=...&to=...
  useEffect(() => {
    if (initialFrom && initialTo) {
      searchMultiModalRoutes();
    }
  }, [initialFrom, initialTo]);

  const handleOpenLiveTrack = (trainNum) => {
    const num = trainNum || activeRoute?.serviceNumber || '12005';
    setTrackedTrainNum(num);
    setLiveModalOpen(true);
    fetchLiveTrainTracking(num);
  };

  const handleOpenBooking = (route, travelClass = '3A') => {
    setBookingError('');
    setBookingClass(travelClass);
    setBookingModalOpen(true);
  };

  return (
    <div className="relative min-h-screen lg:h-screen w-full bg-[#0B100D] text-[#F1F3ED] overflow-x-hidden lg:overflow-hidden pt-16 sm:pt-[68px]">
      {/* 3D Globe Canvas */}
      <div className="relative h-[46vh] min-h-[320px] lg:absolute lg:inset-0 lg:h-full w-full z-0">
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

        {/* Top-Center Spatial Hint + Quick Navigation Pills */}
        <div className="absolute top-3 lg:top-20 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 max-w-[95vw]">
          <div className="pointer-events-none hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B100D]/80 border border-[#C4A77D]/25 backdrop-blur-md text-[11px] font-mono text-[#D4DDD6]">
            <Sparkles className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Drag to orbit • Scroll to zoom • Click node or arc</span>
          </div>

          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="px-3 py-1.5 rounded-full bg-[#111A14]/90 hover:bg-[#17221A] border border-[#C4A77D]/35 backdrop-blur-md text-[11px] font-mono text-[#F1F3ED] flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Bookings ({bookings.length})</span>
          </button>

          <Link
            to="/plan"
            className="px-3 py-1.5 rounded-full bg-[#315B40]/85 hover:bg-[#315B40] border border-[#91B39A]/40 backdrop-blur-md text-[11px] font-mono text-[#F1F3ED] flex items-center gap-1.5 shadow-lg"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Compare Matrix</span>
          </Link>
        </div>
      </div>

      {/* Responsive HUD Overlay Grid */}
      <div className="relative z-10 lg:pointer-events-none lg:h-[calc(100vh-68px)] p-4 sm:p-5 lg:p-6 flex flex-col justify-between gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="lg:pointer-events-auto">
            <RouteFilterBar
              routes={routes}
              activeRoute={activeRoute}
              originQuery={originQuery}
              setOriginQuery={setOriginQuery}
              destinationQuery={destinationQuery}
              setDestinationQuery={setDestinationQuery}
              activeModes={activeModes}
              toggleMode={toggleMode}
              sortBy={sortBy}
              setSortBy={setSortBy}
              isLoading={isLoading}
              dataSource={dataSource}
              searchMessage={searchMessage}
              reducedMotion={reducedMotion}
              onSelectRoute={selectRoute}
              onSearch={searchMultiModalRoutes}
              onReset={resetFilters}
              onFocusPreset={focusPreset}
            />
          </div>

          <div className="lg:pointer-events-auto order-3 lg:order-2">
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
        </div>

        {/* Bottom Row: Journey Timeline & Step Scrubber */}
        <div className="lg:pointer-events-auto order-2 lg:order-3">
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
        onClose={() => {
          setBookingModalOpen(false);
          setTrackerOpen(true);
        }}
        route={activeRoute}
        journeyDate={departureDate}
        defaultClass={bookingClass}
        defaultPassengers={passengers}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
      />

      {/* Booking Lifecycle Drawer Overlay */}
      {trackerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Booking Lifecycle Tracker"
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto relative rounded-2xl">
            <button
              type="button"
              onClick={() => setTrackerOpen(false)}
              aria-label="Close booking tracker"
              className="absolute top-4 right-4 z-10 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#A6B1A7] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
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
            />
          </div>
        </div>
      )}
    </div>
  );
}
