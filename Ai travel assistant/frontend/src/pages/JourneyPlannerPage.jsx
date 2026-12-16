import React, { Suspense, lazy, useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Search,
  ArrowRightLeft,
  Calendar,
  Radio,
  Globe2,
  Clock,
  AlertCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Ticket,
  Compass,
  Navigation,
  X,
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
import StayBookingPanel from '../components/booking/StayBookingPanel';
import { TRANSPORT_MODES, formatDuration } from '../data/routeExplorerData';

const GlobeCanvas = lazy(() => import('../components/explorer/GlobeCanvas'));

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Aveora Destination Exploration & AI Travel Guide (/plan)
 * Streamlined journey search, interactive destination guide, tourist attractions,
 * day-wise itinerary planner, AI guide assistant, and preserved 3D transit explorer.
 */
export default function JourneyPlannerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();
  const todayISO = useMemo(() => getTodayISO(), []);

  const initialFrom = searchParams.get('from') || '';
  const initialTo = searchParams.get('to') || '';
  const initialDate = searchParams.get('date') || undefined;
  const initialReturnDate = searchParams.get('returnDate') || '';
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
    sortBy,
    setSortBy,
    cameraTarget,
    selectRoute,
    focusWaypoint,
    searchMultiModalRoutes,
    fetchLiveTrainTracking,
    resetFilters,
    isLoading,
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
    mode: searchParams.get('mode') || 'all',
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

  const [returnDate, setReturnDate] = useState(initialReturnDate);
  const [travelClass, setTravelClass] = useState(searchParams.get('class') || '3A');
  const [seatPreference, setSeatPreference] = useState('No Preference');
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('12005');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [isTransitExpanded, setIsTransitExpanded] = useState(
    Boolean(initialFrom && initialTo) || Boolean(initialTo)
  );
  const [isLedgerExpanded, setIsLedgerExpanded] = useState(false);
  const [isStaysExpanded, setIsStaysExpanded] = useState(false);
  const [bookedJourney, setBookedJourney] = useState(null);

  useEffect(() => {
    setReturnDate(initialReturnDate);
  }, [initialReturnDate]);

  useEffect(() => {
    if (initialFrom && initialTo) {
      setIsTransitExpanded(true);
      searchMultiModalRoutes({
        origin: initialFrom,
        destination: initialTo,
        date: initialDate,
        passengers: initialPassengers,
      });
    } else if (initialTo) {
      setIsTransitExpanded(true);
      searchMultiModalRoutes({
        origin: '',
        destination: initialTo,
        date: initialDate,
        passengers: initialPassengers,
      });
    }
  }, [initialFrom, initialTo, initialDate, initialPassengers]);

  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      setTravelClass((prev) =>
        activeRoute.availableClasses.includes(prev) ? prev : activeRoute.availableClasses[0]
      );
    }
  }, [activeRoute?.id]);

  const handleSwap = () => {
    const tmpOrigin = originQuery;
    const tmpDest = destinationQuery;
    setOriginQuery(tmpDest);
    setDestinationQuery(tmpOrigin);
    setSearchError('');
  };

  const handleResetAll = () => {
    resetFilters();
    setReturnDate('');
    setSearchParams({});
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
    const cleanOrigin = originQuery.trim();
    const cleanDest = destinationQuery.trim();
    if (!cleanDest) {
      setSearchError('Please enter a destination to explore routes, places, and activities.');
      return;
    }
    if (cleanOrigin && cleanOrigin.toLowerCase() === cleanDest.toLowerCase()) {
      setSearchError('Departure city and destination cannot be identical.');
      return;
    }
    if (returnDate && returnDate < departureDate) {
      setSearchError('Return date must be on or after the departure date.');
      return;
    }

    setSearchError('');
    setIsTransitExpanded(true);
    setSearchParams({
      ...(cleanOrigin ? { from: cleanOrigin } : {}),
      to: cleanDest,
      date: departureDate,
      ...(returnDate ? { returnDate } : {}),
    });
    searchMultiModalRoutes({
      origin: cleanOrigin,
      destination: cleanDest,
      date: departureDate,
      passengers,
    });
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

      <Container className="relative z-10 space-y-10">
        {/* 1. Compact Hero + Clean Search Bar */}
        <section className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span className="h-px w-6 bg-[#C7AD85]" />
                <span className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#C7AD85]">
                  Aveora AI Travel Guide
                </span>
              </div>
              <h1 className="font-atelier font-normal text-3xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
                Your next journey, <span className="italic text-[#C7AD85]">intelligently planned.</span>
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#B8BEC7] font-light leading-relaxed">
                Explore tourist attractions, discover local activities, and organize a complete day-by-day trip plan tailored to your destination.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleInspectOnGlobe(activeRoute)}
                className="px-4 py-2 rounded-full bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.14] text-xs font-mono text-[#C7AD85] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>3D Route Explorer</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenLiveTrack(activeRoute?.serviceNumber)}
                className="px-4 py-2 rounded-full bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.14] text-xs font-mono text-[#F5F3EF] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Live Rail Status</span>
              </button>
            </div>
          </div>

          {/* Minimal Clean Search Interface (Only From, To, Departure, Return, Explore) */}
          <div className="p-5 sm:p-6 rounded-xl bg-[#0B111A]/95 backdrop-blur-md border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_20px_50px_rgba(0,0,0,0.6)]">
            <form
              onSubmit={handleSubmitSearch}
              noValidate
              className="grid grid-cols-1 md:grid-cols-12 xl:grid-cols-[minmax(0,1.2fr)_38px_minmax(0,1.2fr)_175px_185px_auto] gap-3 items-end"
            >
              <div className="md:col-span-5 xl:col-span-1 min-w-0">
                <StationAutocompleteInput
                  label="From"
                  value={originQuery}
                  onChange={(val) => {
                    setOriginQuery(val);
                    setSearchError('');
                  }}
                  surface="command"
                  includeDestinations
                  placeholder="e.g. Delhi, Mumbai, Bengaluru..."
                  iconColor="#C7AD85"
                />
              </div>

              <div className="md:col-span-2 xl:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={handleSwap}
                  aria-label="Swap departure and destination"
                  className="w-10 h-11 rounded-md bg-[#060A10] hover:border-[#C7AD85] border border-white/[0.14] flex items-center justify-center text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0" />
                </button>
              </div>

              <div className="md:col-span-5 xl:col-span-1 min-w-0">
                <StationAutocompleteInput
                  label="To"
                  value={destinationQuery}
                  onChange={(val) => {
                    setDestinationQuery(val);
                    setSearchError('');
                  }}
                  surface="command"
                  includeDestinations
                  placeholder="e.g. Manali, Ladakh, Goa, Udaipur..."
                  iconColor="#C7AD85"
                />
              </div>

              <div className="md:col-span-4 xl:col-span-1 min-w-0">
                <label htmlFor="plan-dep-date" className={fieldLabelCls}>
                  Departure Date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C7AD85] pointer-events-none" />
                  <input
                    id="plan-dep-date"
                    type="date"
                    min={todayISO}
                    value={departureDate}
                    onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDepartureDate(next);
                      if (/^\d{4}-\d{2}-\d{2}$/.test(next) && returnDate && returnDate < next) {
                        setReturnDate(next);
                      }
                      setSearchError('');
                    }}
                    className="aveora-date-input w-full h-11 pl-9 pr-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-[#F5F3EF]"
                  />
                </div>
              </div>

              <div className="md:col-span-4 xl:col-span-1 min-w-0">
                <label htmlFor="plan-ret-date" className={fieldLabelCls}>
                  Return Date (Optional)
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#858D99] pointer-events-none" />
                  <input
                    id="plan-ret-date"
                    type="date"
                    min={departureDate || todayISO}
                    value={returnDate}
                    onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
                    onChange={(e) => {
                      setReturnDate(e.target.value);
                      setSearchError('');
                    }}
                    className={`aveora-date-input w-full h-11 pl-9 ${returnDate ? 'pr-8' : 'pr-2.5'} rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-[#F5F3EF]`}
                  />
                  {returnDate && (
                    <button
                      type="button"
                      onClick={() => setReturnDate('')}
                      aria-label="Clear return date"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#858D99] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-4 xl:col-span-1 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 xl:flex-none h-11 px-5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-sans text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{isLoading ? 'Loading...' : 'Explore'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetAll}
                  aria-label="Reset search"
                  title="Reset search"
                  className="h-11 px-3 rounded-full bg-[#060A10] hover:border-[#C7AD85]/50 border border-white/[0.14] text-xs text-[#B8BEC7] hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {searchError && (
              <div
                role="alert"
                className="mt-3 pt-2.5 border-t border-white/[0.06] text-xs text-red-400 inline-flex items-center gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{searchError}</span>
              </div>
            )}
          </div>
        </section>

        {/* 2. DESTINATION EXPLORATION, TOURIST ATTRACTIONS, DAY-WISE PLANNER & AI GUIDE */}
        <DestinationGuidePanel
          originQuery={originQuery}
          destinationQuery={destinationQuery || activeRoute?.destination?.city || ''}
          departureDate={departureDate}
          returnDate={returnDate}
          suggestedRoutes={routes}
          onFocusCoordinate={focusWaypoint}
          onSwitchToGlobeSection={() => {
            setIsTransitExpanded(true);
            window.setTimeout(() => {
              document.getElementById('transit-3d-command')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }}
        />

        {/* 3. Expandable Secondary Panel: 3D Transit Explorer, Route Corridors, AI Forecast & Bookings */}
        <section
          id="transit-3d-command"
          aria-label="3D Route Visualization and Transit Corridors"
          className="rounded-xl bg-[#0B111A] border border-white/[0.12] overflow-hidden"
        >
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsTransitExpanded((v) => !v)}
              aria-expanded={isTransitExpanded}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <Compass className="w-5 h-5 text-[#C7AD85]" />
              <div>
                <span className="text-sm font-medium text-white block">
                  3D Trajectory Globe, Transit Corridors &amp; Reservations
                </span>
                <span className="text-xs text-[#858D99]">
                  Compare rail/air/bus/ferry routes, view AI delay/fare intelligence, or reserve transit tickets
                </span>
              </div>
              {isTransitExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#858D99] ml-2" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#858D99] ml-2" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsLedgerExpanded((v) => !v)}
              className="px-3.5 py-1.5 rounded-full bg-[#060A10] hover:border-[#C7AD85]/60 border border-white/[0.14] text-[11px] font-mono text-[#C7AD85] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Bookings ({bookings.length})</span>
            </button>
          </div>

          {isTransitExpanded && (
            <div className="p-6 border-t border-white/[0.08] space-y-6 bg-[#05080D]/60">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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

                <div className="lg:col-span-7 rounded-lg bg-[#0B111A] border border-white/[0.12] overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                      Interactive 3D Globe &bull; Selected Route
                    </span>
                    {activeRoute && (
                      <button
                        type="button"
                        onClick={() => handleInspectOnGlobe(activeRoute)}
                        className="px-3 py-1 rounded-full bg-[#060A10] border border-white/[0.14] text-[10.5px] font-mono text-[#C7AD85] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Globe2 className="w-3.5 h-3.5" />
                        <span>Fullscreen 3D Globe</span>
                      </button>
                    )}
                  </div>

                  <div className="relative h-[340px] sm:h-[400px] w-full bg-[#05080D]">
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
                  </div>

                  {activeRoute && (
                    <div className="p-4 border-t border-white/[0.08] space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="block text-[9.5px] font-mono uppercase text-[#858D99]">Distance</span>
                          <span className="font-mono font-semibold text-white">{activeRoute.totalDistanceKm} km</span>
                        </div>
                        <div>
                          <span className="block text-[9.5px] font-mono uppercase text-[#858D99]">Duration</span>
                          <span className="font-mono font-semibold text-white inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#C7AD85]" />
                            {formatDuration(activeRoute.totalDurationMin)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[9.5px] font-mono uppercase text-[#858D99]">From</span>
                          <span className="font-mono text-white truncate block">{activeRoute.origin.city}</span>
                        </div>
                        <div>
                          <span className="block text-[9.5px] font-mono uppercase text-[#858D99]">To</span>
                          <span className="font-mono text-[#C7AD85] truncate block">{activeRoute.destination.city}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeRoute.legs.map((leg, idx) => {
                          const mm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
                          return (
                            <button
                              key={leg.id}
                              type="button"
                              onClick={() => handleLegSelect(leg, idx)}
                              className={`text-left p-2.5 rounded border text-xs cursor-pointer ${
                                idx === activeLegIndex
                                  ? 'bg-[#0F1724] border-[#C7AD85]/70'
                                  : 'bg-[#060A10] border-white/[0.1]'
                              }`}
                            >
                              <div className="flex justify-between text-[10px] font-mono text-[#C7AD85]">
                                <span>Leg 0{idx + 1} &bull; {mm.label}</span>
                                <span>{formatDuration(leg.durationMin)}</span>
                              </div>
                              <p className="text-white truncate mt-0.5">{leg.carrier}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {activeRoute && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7">
                    <AIForecastPanel forecasts={forecasts} isLoading={isForecastLoading} />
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
                      onProceedToBook={() => {
                        setBookingError('');
                        setBookingModalOpen(true);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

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

        {/* 4. Hotels, Hostels & Stays after Journey Booking */}
        <section id="planner-stays-section" aria-label="Hotels and Hostels Booking">
          {isStaysExpanded ? (
            <StayBookingPanel
              destinationName={destinationQuery || initialTo || activeRoute?.destination?.city || ''}
              stayHubCity={destinationQuery || initialTo || activeRoute?.destination?.city || ''}
              defaultCheckIn={departureDate}
              defaultCheckOut={returnDate || undefined}
              defaultGuests={passengers}
              bookedJourney={bookedJourney}
              allowCityInput
              variant="obsidian"
              title={`Hotels, Hostels & Dorms${destinationQuery ? ` in ${destinationQuery}` : ''}`}
            />
          ) : (
            <div className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
                  Post-Booking Accommodation
                </span>
                <p className="text-sm text-white mt-0.5">
                  Need a hotel, backpacker hostel, or homestay near {destinationQuery || 'your destination'}?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsStaysExpanded(true)}
                className="px-4 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] cursor-pointer"
              >
                Browse Hotels &amp; Hostels
              </button>
            </div>
          )}
        </section>
      </Container>

      <LiveTrainTrackerModal
        isOpen={liveModalOpen}
        onClose={() => setLiveModalOpen(false)}
        liveStatus={liveTrainStatus}
        isLoading={isLiveStatusLoading}
        defaultTrainNumber={trackedTrainNum}
        onFetchStatus={fetchLiveTrainTracking}
      />

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        route={activeRoute}
        journeyDate={departureDate}
        defaultClass={travelClass}
        defaultPassengers={passengers}
        defaultSeatPreference={seatPreference}
        stayDestinationName={destinationQuery || activeRoute?.destination?.city}
        onContinueToStayBooking={() => {
          setIsStaysExpanded(true);
          window.setTimeout(() => {
            document.getElementById('planner-stays-section')?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={(res) => {
          setBookedJourney(res?.booking || null);
          setIsLedgerExpanded(true);
        }}
      />
    </div>
  );
}
