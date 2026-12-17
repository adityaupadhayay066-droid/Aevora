import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bed,
  Calendar,
  CheckCircle2,
  Compass,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import Container from '../ui/Container';
import StationAutocompleteInput from '../search/StationAutocompleteInput';
import SmartRouteComparison from '../search/SmartRouteComparison';
import FareBreakdownCard from '../search/FareBreakdownCard';
import AIForecastPanel from '../intelligence/AIForecastPanel';
import BookingModal from '../booking/BookingModal';
import BookingTrackerPanel from '../booking/BookingTrackerPanel';
import LiveTrainTrackerModal from '../intelligence/LiveTrainTrackerModal';
import StayBookingPanel from '../booking/StayBookingPanel';
import DestinationAIRouteAdvisor from './DestinationAIRouteAdvisor';
import { useMultiModalSearch } from '../../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../../hooks/useBookingLifecycle';
import {
  addLocalDaysISO,
  getDestinationBookingMeta,
  getTodayLocalISO,
} from '../../data/destinationBookingMeta';

function openDatePicker(e) {
  try {
    e.currentTarget.showPicker?.();
  } catch {
    // Fallback cleanly when browser restricts programmatic showPicker
  }
}

export default function DestinationBookingStudio({ destination, initialFrom, initialDate }) {
  const meta = useMemo(() => getDestinationBookingMeta(destination), [destination]);
  const todayISO = useMemo(() => getTodayLocalISO(), []);
  const staysSectionRef = useRef(null);

  const {
    routes,
    activeRoute,
    originQuery,
    setOriginQuery,
    destinationQuery,
    setDestinationQuery,
    departureDate,
    setDepartureDate,
    passengers,
    setPassengers,
    sortBy,
    setSortBy,
    selectRoute,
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
    from: initialFrom || meta.defaultOrigin,
    to: meta.stationQuery,
    date: initialDate || addLocalDaysISO(todayISO, 1),
    passengers: 1,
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

  const [returnDate, setReturnDate] = useState(() => addLocalDaysISO(todayISO, 4));
  const [travelClass, setTravelClass] = useState('3A');
  const [seatPreference, setSeatPreference] = useState('No Preference');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('12005');
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [bookedJourney, setBookedJourney] = useState(null);
  const [staysHighlighted, setStaysHighlighted] = useState(false);

  // Sync destination gateway query & reset transient modal/ledger state when user switches destinations
  useEffect(() => {
    setOriginQuery(meta.defaultOrigin);
    setDestinationQuery(meta.stationQuery);
    setReturnDate(addLocalDaysISO(departureDate || todayISO, 3));
    setSearchError('');
    setBookingModalOpen(false);
    setLiveModalOpen(false);
    setIsLedgerOpen(false);
    setBookedJourney(null);
    setStaysHighlighted(false);
    searchMultiModalRoutes({
      origin: meta.defaultOrigin,
      destination: meta.stationQuery,
      date: departureDate,
      passengers,
    });
  }, [destination?.id, meta.defaultOrigin, meta.stationQuery]);

  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      setTravelClass((prev) =>
        activeRoute.availableClasses.includes(prev) ? prev : activeRoute.availableClasses[0]
      );
    }
  }, [activeRoute?.id]);

  const handleSearchRoutes = (e) => {
    e.preventDefault();
    if (!originQuery.trim()) {
      setSearchError('Enter your departure city or station to search routes.');
      return;
    }
    if (returnDate && returnDate < departureDate) {
      setSearchError('Return / check-out date cannot be before departure.');
      return;
    }
    setSearchError('');
    searchMultiModalRoutes({
      origin: originQuery.trim(),
      destination: destinationQuery.trim() || meta.stationQuery,
      date: departureDate,
      passengers,
    });
  };

  const handleBookRoute = (routeObj) => {
    if (routeObj?.id) {
      selectRoute(routeObj.id);
    }
    setBookingError('');
    setBookingModalOpen(true);
  };

  const scrollToStays = () => {
    setStaysHighlighted(true);
    window.setTimeout(() => {
      staysSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenLiveTrack = (trainNum) => {
    const num = trainNum || activeRoute?.serviceNumber || '12005';
    setTrackedTrainNum(num);
    setLiveModalOpen(true);
    fetchLiveTrainTracking(num);
  };

  const fieldLabelCls =
    'block h-4 leading-4 text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5 truncate';

  return (
    <section
      id="destination-booking-studio"
      aria-label={`Book Journey and Stays for ${destination.name}`}
      className="py-16 border-t border-[rgba(200,173,128,0.16)] bg-[#070C09]"
    >
      <Container className="space-y-8">
        {/* Studio Header & Sequential Progress Pill */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.26em] text-[#C8AD80]">
              <Compass className="w-3.5 h-3.5" />
              <span>Reserve &bull; AI Route &bull; Post-Booking Stays</span>
            </div>
            <h2 className="font-atelier text-3xl sm:text-4xl text-[#F3F1E9] font-normal">
              Book <span className="italic text-[#C8AD80]">{destination.name}</span> &amp; Curated Stays
            </h2>
            <p className="text-xs sm:text-sm text-[#A4ADA4] max-w-2xl leading-relaxed">
              Let Aveora AI recommend your optimal transport mode into {destinationQuery || meta.stationQuery}, reserve your journey tickets, and immediately book hotels or backpacker hostels for your arrival dates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={scrollToStays}
              className="px-4 py-2 rounded-full bg-[#101A14] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.28)] text-[11px] font-mono text-[#F3F1E9] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bed className="w-3.5 h-3.5 text-[#C8AD80]" />
              <span>Browse Hotels &amp; Hostels</span>
            </button>
            <button
              type="button"
              onClick={() => setIsLedgerOpen((v) => !v)}
              className="px-4 py-2 rounded-full bg-[#101A14] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.28)] text-[11px] font-mono text-[#C8AD80] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Journey Bookings ({bookings.length})</span>
            </button>
          </div>
        </div>

        {/* Sequential Flow Indicator */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-[#101A14] border border-[#C8AD80]/40 flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-[#C8AD80] text-[#080E0B] font-mono text-xs font-bold flex items-center justify-center shrink-0">
              01
            </span>
            <div className="min-w-0">
              <span className="text-xs font-medium text-white block">AI Route &amp; Transport Advice</span>
              <span className="text-[11px] text-[#A4ADA4] truncate block">Gateway: {destinationQuery || meta.stationQuery}</span>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-lg border flex items-center gap-3 ${
              bookedJourney
                ? 'bg-[#142219] border-[#91B39A]/50'
                : 'bg-[#101A14] border-[rgba(200,173,128,0.22)]'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                bookedJourney ? 'bg-[#91B39A] text-[#080E0B]' : 'bg-[#142019] text-[#C8AD80] border border-[#C8AD80]/40'
              }`}
            >
              {bookedJourney ? <CheckCircle2 className="w-4 h-4" /> : '02'}
            </span>
            <div className="min-w-0">
              <span className="text-xs font-medium text-white block">
                {bookedJourney ? 'Destination Booked' : 'Book Journey Tickets'}
              </span>
              <span className="text-[11px] text-[#A4ADA4] truncate block">
                {bookedJourney
                  ? `Ref: ${bookedJourney.booking_reference || bookedJourney.pnr}`
                  : 'Select corridor & reserve seats'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={scrollToStays}
            className={`p-3.5 rounded-lg border flex items-center gap-3 text-left transition-colors cursor-pointer ${
              bookedJourney || staysHighlighted
                ? 'bg-[#142219] border-[#C8AD80] shadow-[0_0_24px_rgba(200,173,128,0.14)]'
                : 'bg-[#101A14] border-[rgba(200,173,128,0.22)] hover:border-[#C8AD80]/60'
            }`}
          >
            <span className="w-7 h-7 rounded-full bg-[#C8AD80]/20 text-[#C8AD80] border border-[#C8AD80]/45 font-mono text-xs font-bold flex items-center justify-center shrink-0">
              03
            </span>
            <div className="min-w-0">
              <span className="text-xs font-medium text-white block">Hotel &amp; Hostel Booking</span>
              <span className="text-[11px] text-[#C8AD80] truncate block">
                {bookedJourney ? 'Ready — reserve your stay' : `Dorms, homestays & hotels (${meta.stayHub})`}
              </span>
            </div>
          </button>
        </div>

        {/* Search Parameters Strip */}
        <div className="p-5 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)]">
          <form
            onSubmit={handleSearchRoutes}
            noValidate
            className="grid grid-cols-1 md:grid-cols-12 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_175px_175px_115px_auto] gap-3 items-end"
          >
            <div className="md:col-span-6 xl:col-span-1 min-w-0">
              <StationAutocompleteInput
                label="Departure City / Station"
                value={originQuery}
                onChange={(val) => {
                  setOriginQuery(val);
                  setSearchError('');
                }}
                surface="command"
                includeDestinations
                placeholder="e.g. New Delhi, Mumbai, Bengaluru..."
                iconColor="#C8AD80"
              />
            </div>

            <div className="md:col-span-6 xl:col-span-1 min-w-0">
              <StationAutocompleteInput
                label={`Destination Gateway (${destination.name})`}
                value={destinationQuery}
                onChange={(val) => {
                  setDestinationQuery(val);
                  setSearchError('');
                }}
                surface="command"
                includeDestinations
                placeholder={meta.stationQuery}
                iconColor="#C8AD80"
              />
            </div>

            <div className="md:col-span-4 xl:col-span-1">
              <label htmlFor="dest-dep-date" className={fieldLabelCls}>
                Departure
              </label>
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
                <input
                  id="dest-dep-date"
                  type="date"
                  min={todayISO}
                  value={departureDate}
                  onClick={openDatePicker}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDepartureDate(next);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(next) && returnDate && returnDate < next) {
                      setReturnDate(addLocalDaysISO(next, 2));
                    }
                  }}
                  className="aveora-date-input w-full h-11 pl-9 pr-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="md:col-span-4 xl:col-span-1">
              <label htmlFor="dest-ret-date" className={fieldLabelCls}>
                Stay Check-Out
              </label>
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#858D99] absolute left-3 pointer-events-none" />
                <input
                  id="dest-ret-date"
                  type="date"
                  min={departureDate || todayISO}
                  value={returnDate}
                  onClick={openDatePicker}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="aveora-date-input w-full h-11 pl-9 pr-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="md:col-span-4 xl:col-span-1">
              <label htmlFor="dest-pax-count" className={fieldLabelCls}>
                Travellers
              </label>
              <div className="relative flex items-center">
                <Users className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
                <select
                  id="dest-pax-count"
                  value={passengers}
                  onChange={(e) => setPassengers(Number(e.target.value))}
                  className="w-full h-11 pl-9 pr-2 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Pax' : 'Pax'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="md:col-span-12 xl:col-span-1 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 xl:flex-none h-11 px-5 rounded-md bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Find Routes</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetFilters();
                  setOriginQuery(meta.defaultOrigin);
                  setDestinationQuery(meta.stationQuery);
                }}
                aria-label="Reset route parameters"
                className="h-11 w-11 rounded-md bg-[#060A10] border border-white/[0.14] text-[#9BA3B2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {searchError && (
            <div
              role="alert"
              className="mt-3 p-3 rounded-md bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{searchError}</span>
            </div>
          )}
        </div>

        {/* AI Assistant Route & Transport Recommendation Panel */}
        <DestinationAIRouteAdvisor
          destination={destination}
          meta={meta}
          originQuery={originQuery}
          routes={routes}
          isLoadingRoutes={isLoading}
          onSelectRoute={selectRoute}
          onBookRoute={handleBookRoute}
        />

        {/* Step 02: Full Route Selection, AI Forecast & Checkout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 p-5 rounded-xl bg-[#0B111A] border border-white/[0.12]">
            <SmartRouteComparison
              routes={routes}
              activeRoute={activeRoute}
              sortBy={sortBy}
              onChangeSort={setSortBy}
              onSelectRoute={selectRoute}
              onConfigureRoute={() => handleBookRoute(activeRoute)}
              isLoading={isLoading}
              passengers={passengers}
            />
          </div>

          <div className="lg:col-span-6 space-y-5">
            {activeRoute ? (
              <>
                <FareBreakdownCard
                  route={activeRoute}
                  travelClass={travelClass}
                  onChangeClass={setTravelClass}
                  passengers={passengers}
                  onChangePassengers={setPassengers}
                  seatPreference={seatPreference}
                  onChangeSeatPreference={setSeatPreference}
                  onProceedToBook={() => handleBookRoute(activeRoute)}
                />
                <AIForecastPanel forecasts={forecasts} isLoading={isForecastLoading} />
              </>
            ) : (
              <div className="p-8 rounded-xl bg-[#0B111A] border border-white/[0.12] text-center space-y-3">
                <Sparkles className="w-6 h-6 text-[#C8AD80] mx-auto" />
                <p className="text-sm text-white">
                  No direct route matched between {originQuery} and {destinationQuery}.
                </p>
                <p className="text-xs text-[#9BA3B2] max-w-md mx-auto">
                  Adjust your departure city (e.g. {meta.defaultOrigin}) above to inspect verified gateway corridors, or explore stays directly below.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Expandable Booking Lifecycle Ledger */}
        {isLedgerOpen && (
          <div className="rounded-xl overflow-hidden border border-white/[0.12]">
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

        {/* Step 03: Post-Booking Hotel & Hostel Stays */}
        <div
          ref={staysSectionRef}
          id="destination-stays-section"
          className={`rounded-xl transition-all duration-500 ${
            staysHighlighted ? 'ring-2 ring-[#C8AD80]/60' : ''
          }`}
        >
          <StayBookingPanel
            destinationName={destination.name}
            stayHubCity={meta.stayHub}
            defaultCheckIn={departureDate}
            defaultCheckOut={returnDate || addLocalDaysISO(departureDate, 2)}
            defaultGuests={passengers}
            bookedJourney={bookedJourney}
            variant="emerald"
            title={`Hotels, Hostels & Dorms in ${destination.name}`}
          />
        </div>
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
        stayDestinationName={destination.name}
        onContinueToStayBooking={() => {
          scrollToStays();
        }}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={(res) => {
          setBookedJourney(res?.booking || null);
          setIsLedgerOpen(true);
        }}
      />
    </section>
  );
}
