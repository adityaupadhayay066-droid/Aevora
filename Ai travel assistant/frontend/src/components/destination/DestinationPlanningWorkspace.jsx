import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Container from '../ui/Container';
import BookingModal from '../booking/BookingModal';
import LiveTrainTrackerModal from '../intelligence/LiveTrainTrackerModal';
import HotelDiscoveryView from '../booking/HotelDiscoveryView';
import HostelDiscoveryView from '../booking/HostelDiscoveryView';
import TripJourneyStepper from './TripJourneyStepper';
import GuidedTransportStep from './GuidedTransportStep';
import TripSummaryStep from './TripSummaryStep';
import { useMultiModalSearch } from '../../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../../hooks/useBookingLifecycle';
import {
  addLocalDaysISO,
  getDestinationBookingMeta,
  getTodayLocalISO,
} from '../../data/destinationBookingMeta';

export default function DestinationPlanningWorkspace({
  destination,
  initialFrom,
  initialDate,
  initialReturnDate,
  initialGuests = 1,
  activeStep,
  setActiveStep,
  stayMode,
  setStayMode,
  workspaceRef,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const meta = useMemo(() => getDestinationBookingMeta(destination), [destination]);
  const todayISO = useMemo(() => getTodayLocalISO(), []);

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
    passengers: Math.max(1, Number(initialGuests) || 1),
  });

  const {
    isSubmitting,
    error: bookingError,
    setError: setBookingError,
    createBooking,
  } = useBookingLifecycle();

  const [returnDate, setReturnDate] = useState(
    () => initialReturnDate || addLocalDaysISO(initialDate || addLocalDaysISO(todayISO, 1), 3)
  );
  const [adults, setAdults] = useState(() => Math.max(1, Number(initialGuests) || 1));
  const [childrenCount, setChildrenCount] = useState(0);
  const [roomsCount, setRoomsCount] = useState(1);

  const [travelClass, setTravelClass] = useState('3A');
  const [seatPreference, setSeatPreference] = useState('No Preference');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum] = useState('12005');

  const [bookedJourney, setBookedJourney] = useState(null);
  const [bookedStay, setBookedStay] = useState(null);
  const [transportSkipped, setTransportSkipped] = useState(false);
  const lastLoadedDestId = useRef(null);

  // Sync URL query params cleanly without losing destination context on refresh
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let changed = false;
    const desired = {
      from: originQuery,
      to: destination.name,
      date: departureDate,
      returnDate,
      guests: String(passengers),
    };
    Object.entries(desired).forEach(([k, v]) => {
      if (v && next.get(k) !== v) {
        next.set(k, v);
        changed = true;
      }
    });
    if (changed) {
      setSearchParams(next, { replace: true });
    }
  }, [originQuery, destination.name, departureDate, returnDate, passengers, searchParams, setSearchParams]);

  // Initial route discovery per destination
  useEffect(() => {
    if (lastLoadedDestId.current === destination?.id) return;
    lastLoadedDestId.current = destination?.id;

    setOriginQuery(initialFrom || meta.defaultOrigin);
    setDestinationQuery(meta.stationQuery);
    setSearchError('');
    setBookingModalOpen(false);
    setLiveModalOpen(false);
    setBookedJourney(null);
    setBookedStay(null);
    setTransportSkipped(false);

    searchMultiModalRoutes({
      origin: initialFrom || meta.defaultOrigin,
      destination: meta.stationQuery,
      date: departureDate,
      passengers,
    });
  }, [destination?.id]);

  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      setTravelClass((prev) =>
        activeRoute.availableClasses.includes(prev) ? prev : activeRoute.availableClasses[0]
      );
    }
  }, [activeRoute?.id]);

  const handleBookRoute = (routeToBook) => {
    if (routeToBook) selectRoute(routeToBook);
    setBookingError('');
    setBookingModalOpen(true);
  };

  const scrollIntoWorkspace = () => {
    workspaceRef?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStepChange = (step) => {
    setActiveStep(step);
    scrollIntoWorkspace();
  };

  return (
    <section
      ref={workspaceRef}
      id="destination-booking-studio"
      className="py-12 border-t border-[rgba(200,173,128,0.18)] bg-[#080E0B]"
    >
      <Container className="space-y-6">
        <TripJourneyStepper
          activeStep={activeStep}
          onSelectStep={handleStepChange}
          stayMode={stayMode}
          onSelectStayMode={setStayMode}
          hasTransportBooking={Boolean(bookedJourney)}
          transportSkipped={transportSkipped}
          hasStayBooking={Boolean(bookedStay)}
        />

        {activeStep === 'destination' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => handleStepChange('transport')}
              className="text-left p-5 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] hover:border-[#C8AD80] transition-colors cursor-pointer space-y-2"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
                02 · Guided Transport
              </span>
              <h3 className="font-atelier text-2xl text-[#F3F1E9]">Search Trains, Buses &amp; Flights</h3>
              <p className="text-xs text-[#A4ADA4]">
                Compare verified corridors to {destination.name} or skip transport if travelling independently.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStayMode('hotels');
                handleStepChange('accommodation');
              }}
              className="text-left p-5 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] hover:border-[#C8AD80] transition-colors cursor-pointer space-y-2"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
                03A · Hotel Discovery
              </span>
              <h3 className="font-atelier text-2xl text-[#F3F1E9]">Find Your Perfect Stay</h3>
              <p className="text-xs text-[#A4ADA4]">
                Filter luxury, 3–5 star, boutique, and resort hotels with room-level pricing and amenities.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStayMode('hostels');
                handleStepChange('accommodation');
              }}
              className="text-left p-5 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] hover:border-[#C8AD80] transition-colors cursor-pointer space-y-2"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
                03B · Backpacker Stays
              </span>
              <h3 className="font-atelier text-2xl text-[#F3F1E9]">Discover Hostels &amp; Dorms</h3>
              <p className="text-xs text-[#A4ADA4]">
                Explore mixed dorms, female-only sanctuaries, capsule pods, and private hostel rooms.
              </p>
            </button>
          </div>
        )}

        {activeStep === 'transport' && (
          <GuidedTransportStep
            destination={destination}
            meta={meta}
            todayISO={todayISO}
            originQuery={originQuery}
            setOriginQuery={setOriginQuery}
            destinationQuery={destinationQuery}
            setDestinationQuery={setDestinationQuery}
            departureDate={departureDate}
            setDepartureDate={setDepartureDate}
            returnDate={returnDate}
            setReturnDate={setReturnDate}
            passengers={passengers}
            setPassengers={setPassengers}
            routes={routes}
            activeRoute={activeRoute}
            sortBy={sortBy}
            setSortBy={setSortBy}
            selectRoute={selectRoute}
            searchMultiModalRoutes={searchMultiModalRoutes}
            resetFilters={resetFilters}
            isLoading={isLoading}
            searchError={searchError}
            forecasts={forecasts}
            isForecastLoading={isForecastLoading}
            travelClass={travelClass}
            setTravelClass={setTravelClass}
            seatPreference={seatPreference}
            setSeatPreference={setSeatPreference}
            onBookRoute={handleBookRoute}
            onSkipTransport={() => {
              setTransportSkipped(true);
              setActiveStep('accommodation');
              scrollIntoWorkspace();
            }}
            onContinueToStay={() => {
              setActiveStep('accommodation');
              scrollIntoWorkspace();
            }}
            bookedJourney={bookedJourney}
          />
        )}

        {activeStep === 'accommodation' && stayMode === 'hotels' && (
          <HotelDiscoveryView
            destinationName={destination.name}
            stayHubCity={meta.stayHub}
            destinationImage={destination.image}
            checkInDate={departureDate}
            setCheckInDate={setDepartureDate}
            checkOutDate={returnDate}
            setCheckOutDate={setReturnDate}
            adults={adults}
            setAdults={setAdults}
            childrenCount={childrenCount}
            setChildrenCount={setChildrenCount}
            roomsCount={roomsCount}
            setRoomsCount={setRoomsCount}
            todayISO={todayISO}
            onReservationCreated={(res) => {
              setBookedStay(res?.reservation || res);
              setActiveStep('summary');
              scrollIntoWorkspace();
            }}
            onSwitchToHostels={() => setStayMode('hostels')}
            onProceedToSummary={() => {
              setActiveStep('summary');
              scrollIntoWorkspace();
            }}
          />
        )}

        {activeStep === 'accommodation' && stayMode === 'hostels' && (
          <HostelDiscoveryView
            destinationName={destination.name}
            stayHubCity={meta.stayHub}
            destinationImage={destination.image}
            checkInDate={departureDate}
            setCheckInDate={setDepartureDate}
            checkOutDate={returnDate}
            setCheckOutDate={setReturnDate}
            guests={passengers}
            setGuests={setPassengers}
            todayISO={todayISO}
            onReservationCreated={(res) => {
              setBookedStay(res?.reservation || res);
              setActiveStep('summary');
              scrollIntoWorkspace();
            }}
            onSwitchToHotels={() => setStayMode('hotels')}
            onProceedToSummary={() => {
              setActiveStep('summary');
              scrollIntoWorkspace();
            }}
          />
        )}

        {activeStep === 'summary' && (
          <TripSummaryStep
            destination={destination}
            originQuery={originQuery}
            departureDate={departureDate}
            returnDate={returnDate}
            passengers={passengers}
            bookedJourney={bookedJourney}
            bookedStay={bookedStay}
            onEditTransport={() => {
              setActiveStep('transport');
              scrollIntoWorkspace();
            }}
            onEditHotel={() => {
              setStayMode('hotels');
              setActiveStep('accommodation');
              scrollIntoWorkspace();
            }}
            onEditHostel={() => {
              setStayMode('hostels');
              setActiveStep('accommodation');
              scrollIntoWorkspace();
            }}
          />
        )}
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
          setActiveStep('accommodation');
          scrollIntoWorkspace();
        }}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={(res) => {
          setBookedJourney(res?.booking || null);
        }}
      />
    </section>
  );
}
