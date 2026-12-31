import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowRightLeft,
  Calendar,
  Compass,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import Container from '../ui/Container';
import StationAutocompleteInput from '../search/StationAutocompleteInput';
import BookingModal from './BookingModal';
import LiveTrainTrackerModal from '../intelligence/LiveTrainTrackerModal';
import HotelDiscoveryView from './HotelDiscoveryView';
import HostelDiscoveryView from './HostelDiscoveryView';
import TripJourneyStepper from '../destination/TripJourneyStepper';
import GuidedTransportStep from '../destination/GuidedTransportStep';
import TripSummaryStep from '../destination/TripSummaryStep';
import { useMultiModalSearch } from '../../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../../hooks/useBookingLifecycle';
import { useBookingSession } from '../../context/BookingSessionContext';
import { api } from '../../services/api';
import { mapDbDestination } from '../../data/mapDbDestination';
import {
  addLocalDaysISO,
  getDestinationBookingMeta,
  getTodayLocalISO,
} from '../../data/destinationBookingMeta';

function openDatePicker(e) {
  try {
    e.currentTarget.showPicker?.();
  } catch {
    // Ignore restricted environments
  }
}

function cleanCityName(raw) {
  return String(raw || '').replace(/\([^)]*\)/g, '').trim();
}

/**
 * CanonicalBookingEngine — Single Source of Truth for Aveora Trip Booking
 *
 * Used by both:
 *  1. Navbar "Book Trip" (/book -> TravelBookingPage)
 *  2. Destination Search / Detail (/destinations/:id -> DestinationPlanningWorkspace)
 *
 * Canonical 4-Stage Workflow:
 *  01. Destination
 *  02. Transport (optional)
 *  03. Accommodation (optional: Hotels & Hostels)
 *  04. Trip Summary & Confirmation
 */
export default function CanonicalBookingEngine({
  destination: propDestination = null,
  initialFrom = '',
  initialTo = '',
  initialDate = '',
  initialReturnDate = '',
  initialGuests,
  initialStep,
  initialStayMode,
  entrySource = 'navbar',
  workspaceRef = null,
  showDestinationPicker = false,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { session, updateSession, selectDestinationContext } = useBookingSession();
  const todayISO = useMemo(() => getTodayLocalISO(), []);

  // Resolve active destination (prop from /destinations/:id takes precedence, else session)
  const [resolvedDestination, setResolvedDestination] = useState(
    () => propDestination || session.destination || null
  );
  const [availableDestinations, setAvailableDestinations] = useState([]);
  const [pickerError, setPickerError] = useState('');

  useEffect(() => {
    if (propDestination) {
      setResolvedDestination(propDestination);
      selectDestinationContext(propDestination, {
        origin: initialFrom || undefined,
        departureDate: initialDate || undefined,
        returnDate: initialReturnDate || undefined,
        passengers: initialGuests,
        activeStep: initialStep || undefined,
        stayMode: initialStayMode || undefined,
        entrySource,
      });
    }
  }, [propDestination?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (initialStep) {
      updateSession({ activeStep: initialStep });
    }
  }, [initialStep, updateSession]);

  useEffect(() => {
    if (initialStayMode) {
      updateSession({ stayMode: initialStayMode });
    }
  }, [initialStayMode, updateSession]);

  // Load destinations catalog when in standalone /book mode for destination picking
  useEffect(() => {
    if (!showDestinationPicker) return undefined;
    let cancelled = false;
    api
      .get('/destinations')
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data?.destinations)
          ? res.data.destinations
          : Array.isArray(res?.data)
          ? res.data
          : [];
        const mapped = list.map(mapDbDestination).filter(Boolean);
        setAvailableDestinations(mapped);

        // Auto-match if initialTo or session.destinationQuery is present
        const needleRaw = initialTo || session.destinationQuery || '';
        const needle = cleanCityName(needleRaw).toLowerCase();
        if (needle && !propDestination) {
          const matched = mapped.find(
            (d) =>
              d.name.toLowerCase() === needle ||
              d.name.toLowerCase().includes(needle) ||
              needle.includes(d.name.toLowerCase()) ||
              String(d.id || '').toLowerCase() === needle
          );
          if (matched) {
            setResolvedDestination(matched);
            selectDestinationContext(matched, {
              origin: initialFrom || undefined,
              destinationQuery: needleRaw,
              departureDate: initialDate || undefined,
              returnDate: initialReturnDate || undefined,
              passengers: initialGuests,
              activeStep: initialStep || undefined,
              stayMode: initialStayMode || undefined,
              entrySource,
            });
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showDestinationPicker]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeDestination = useMemo(() => {
    if (resolvedDestination) return resolvedDestination;
    const fallbackName = cleanCityName(initialTo || session.destinationQuery || '');
    if (!fallbackName) return null;
    return {
      id: fallbackName.toLowerCase().replace(/\s+/g, '-'),
      name: fallbackName,
      region: 'India',
      image: '/images/hero-starry-lake.jpg',
      startingStation: fallbackName,
    };
  }, [resolvedDestination, initialTo, session.destinationQuery]);

  const meta = useMemo(() => getDestinationBookingMeta(activeDestination), [activeDestination]);

  const activeStep = session.activeStep || 'destination';
  const stayMode = session.stayMode || 'hotels';

  const setActiveStep = (nextStep) => {
    updateSession({ activeStep: nextStep });
  };

  const setStayMode = (nextMode) => {
    updateSession({ stayMode: nextMode });
  };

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
    from: initialFrom || session.origin || meta.defaultOrigin,
    to: initialTo || session.destinationQuery || meta.stationQuery,
    date: initialDate || session.departureDate || addLocalDaysISO(todayISO, 1),
    passengers: Math.max(1, Number(initialGuests ?? session.passengers) || 1),
  });

  const {
    isSubmitting,
    error: bookingError,
    setError: setBookingError,
    createBooking,
  } = useBookingLifecycle();

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum] = useState('12005');
  const lastAutoSearchedKey = useRef('');

  // Keep canonical session synchronized with search hook inputs
  useEffect(() => {
    updateSession({
      origin: originQuery,
      destinationQuery,
      departureDate,
      passengers,
      adults: passengers,
    });
  }, [originQuery, destinationQuery, departureDate, passengers, updateSession]);

  // Sync URL query params cleanly without losing destination context on refresh
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let changed = false;
    const desired = {
      from: originQuery,
      to: activeDestination?.name || destinationQuery,
      date: departureDate,
      returnDate: session.returnDate,
      guests: String(passengers),
      step: activeStep,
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
  }, [
    originQuery,
    activeDestination?.name,
    destinationQuery,
    departureDate,
    session.returnDate,
    passengers,
    activeStep,
    searchParams,
    setSearchParams,
  ]);

  // Auto-search verified routes when destination + origin are ready
  useEffect(() => {
    const effectiveOrigin = (originQuery || meta.defaultOrigin || '').trim();
    const effectiveDest = (destinationQuery || meta.stationQuery || '').trim();
    if (!effectiveOrigin || !effectiveDest) return;
    const key = `${activeDestination?.id || effectiveDest}|${effectiveOrigin}|${effectiveDest}`;
    if (lastAutoSearchedKey.current === key) return;
    lastAutoSearchedKey.current = key;

    searchMultiModalRoutes({
      origin: effectiveOrigin,
      destination: effectiveDest,
      date: departureDate,
      passengers,
    });
  }, [activeDestination?.id, originQuery, destinationQuery, meta.defaultOrigin, meta.stationQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      const nextCls = activeRoute.availableClasses.includes(session.travelClass)
        ? session.travelClass
        : activeRoute.availableClasses[0];
      if (nextCls !== session.travelClass) {
        updateSession({ travelClass: nextCls });
      }
    }
  }, [activeRoute?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const scrollIntoWorkspace = () => {
    if (workspaceRef?.current) {
      workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStepChange = (step) => {
    setActiveStep(step);
    scrollIntoWorkspace();
  };

  const handleBookRoute = (routeToBook) => {
    if (routeToBook) selectRoute(routeToBook.id || routeToBook);
    setBookingError('');
    setBookingModalOpen(true);
  };

  const handleDestinationFormSubmit = (e) => {
    e.preventDefault();
    const cleanFrom = originQuery.trim();
    const cleanTo = destinationQuery.trim();
    if (!cleanTo) {
      setPickerError('Please select or enter a destination city.');
      return;
    }
    if (!cleanFrom) {
      setPickerError('Please enter a departure city or station.');
      return;
    }
    if (cleanCityName(cleanFrom).toLowerCase() === cleanCityName(cleanTo).toLowerCase()) {
      setPickerError('Departure city and destination cannot be identical.');
      return;
    }
    setPickerError('');

    const needle = cleanCityName(cleanTo).toLowerCase();
    const matched = availableDestinations.find(
      (d) =>
        d.name.toLowerCase() === needle ||
        d.name.toLowerCase().includes(needle) ||
        needle.includes(d.name.toLowerCase())
    );
    const nextDest = matched || {
      id: needle.replace(/\s+/g, '-'),
      name: cleanCityName(cleanTo),
      region: 'India',
      image: '/images/hero-starry-lake.jpg',
      startingStation: cleanTo,
    };
    setResolvedDestination(nextDest);
    selectDestinationContext(nextDest, {
      origin: cleanFrom,
      destinationQuery: cleanTo,
      departureDate,
      returnDate: session.returnDate,
      passengers,
      activeStep: 'transport',
      entrySource,
    });

    searchMultiModalRoutes({
      origin: cleanFrom,
      destination: cleanTo,
      date: departureDate,
      passengers,
    });
    scrollIntoWorkspace();
  };

  const displayDestination = activeDestination || {
    id: 'india',
    name: 'Your Destination',
    region: 'India',
    image: '/images/hero-starry-lake.jpg',
  };

  return (
    <section
      ref={workspaceRef}
      id="canonical-booking-engine"
      className="py-10 sm:py-12 border-t border-[rgba(200,173,128,0.18)] bg-[#080E0B]"
    >
      <Container className="space-y-6">
        <TripJourneyStepper
          activeStep={activeStep}
          onSelectStep={handleStepChange}
          stayMode={stayMode}
          onSelectStayMode={setStayMode}
          hasTransportBooking={Boolean(session.bookedJourney)}
          transportSkipped={Boolean(session.transportSkipped)}
          hasStayBooking={Boolean(session.bookedStay)}
        />

        {activeStep === 'destination' && (
          <div className="space-y-6">
            {showDestinationPicker && (
              <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.22)] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[rgba(200,173,128,0.14)]">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C8AD80] block">
                      Step 01 · Destination &amp; Trip Setup
                    </span>
                    <h2 className="font-atelier text-2xl sm:text-3xl text-[#F3F1E9] font-normal">
                      Configure Your Canonical Journey
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-[#809587]">
                    Single Source of Truth · Synced Session
                  </span>
                </div>

                <form
                  onSubmit={handleDestinationFormSubmit}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <StationAutocompleteInput
                      id="canonical-origin"
                      label="Departure City / Station"
                      value={originQuery}
                      onChange={setOriginQuery}
                      includeDestinations
                      placeholder="e.g. New Delhi (NDLS)"
                    />
                  </div>

                  <div className="md:col-span-1 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        const prevO = originQuery;
                        const prevD = destinationQuery;
                        setOriginQuery(prevD);
                        setDestinationQuery(prevO);
                      }}
                      aria-label="Swap departure and destination"
                      className="w-10 h-11 rounded-md bg-[#080E0B] border border-white/[0.14] hover:border-[#C8AD80] flex items-center justify-center text-[#A4ADA4] hover:text-white cursor-pointer"
                    >
                      <ArrowRightLeft className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="md:col-span-3">
                    <StationAutocompleteInput
                      id="canonical-dest"
                      label="Destination City / Sanctuary"
                      value={destinationQuery}
                      onChange={setDestinationQuery}
                      includeDestinations
                      placeholder="e.g. Varanasi, Jaipur, Goa..."
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor="canonical-dep-date"
                      className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] mb-1.5"
                    >
                      Departure
                    </label>
                    <div className="relative flex items-center">
                      <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
                      <input
                        id="canonical-dep-date"
                        type="date"
                        min={todayISO}
                        value={departureDate}
                        onClick={openDatePicker}
                        onChange={(e) => {
                          const next = e.target.value;
                          setDepartureDate(next);
                          if (session.returnDate && next && session.returnDate < next) {
                            updateSession({ returnDate: next });
                          }
                        }}
                        className="aveora-date-input w-full h-11 pl-9 pr-2 rounded-md bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor="canonical-ret-date"
                      className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] mb-1.5"
                    >
                      Return / Check-out
                    </label>
                    <div className="relative flex items-center">
                      <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
                      <input
                        id="canonical-ret-date"
                        type="date"
                        min={departureDate || todayISO}
                        value={session.returnDate}
                        onClick={openDatePicker}
                        onChange={(e) => updateSession({ returnDate: e.target.value })}
                        className="aveora-date-input w-full h-11 pl-9 pr-2 rounded-md bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-1">
                    <label
                      htmlFor="canonical-pax"
                      className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] mb-1.5"
                    >
                      Pax
                    </label>
                    <div className="relative flex items-center">
                      <Users className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 pointer-events-none" />
                      <select
                        id="canonical-pax"
                        value={passengers}
                        onChange={(e) => setPassengers(Number(e.target.value) || 1)}
                        className="w-full h-11 pl-8 pr-1 rounded-md bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                      >
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-2">
                    {pickerError ? (
                      <span className="text-xs text-red-300">{pickerError}</span>
                    ) : (
                      <span className="text-xs text-[#809587]">
                        Select a destination and origin to search verified transport, or jump straight to stays.
                      </span>
                    )}
                    <button
                      type="submit"
                      className="h-10 px-5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Search Transport &amp; Continue</span>
                    </button>
                  </div>
                </form>

                {availableDestinations.length > 0 && (
                  <div className="pt-3 border-t border-[rgba(200,173,128,0.12)] flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#809587] mr-1">
                      Popular Destinations:
                    </span>
                    {availableDestinations.slice(0, 8).map((dest) => {
                      const isCurrent =
                        activeDestination?.name?.toLowerCase() === dest.name.toLowerCase();
                      return (
                        <button
                          key={dest.id}
                          type="button"
                          onClick={() => {
                            setResolvedDestination(dest);
                            const destMeta = getDestinationBookingMeta(dest);
                            setDestinationQuery(destMeta.stationQuery || dest.name);
                            if (!originQuery) setOriginQuery(destMeta.defaultOrigin || 'New Delhi (NDLS)');
                            selectDestinationContext(dest, {
                              origin: originQuery || destMeta.defaultOrigin || 'New Delhi (NDLS)',
                              destinationQuery: destMeta.stationQuery || dest.name,
                              entrySource,
                            });
                          }}
                          className={`px-3 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-semibold'
                              : 'bg-[#080E0B] text-[#A4ADA4] border-white/[0.12] hover:border-[#C8AD80]/60 hover:text-white'
                          }`}
                        >
                          {dest.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => handleStepChange('transport')}
                className="text-left p-5 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] hover:border-[#C8AD80] transition-colors cursor-pointer space-y-2"
              >
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
                  02 · Guided Transport
                </span>
                <h3 className="font-atelier text-2xl text-[#F3F1E9]">
                  Search Trains, Buses &amp; Flights
                </h3>
                <p className="text-xs text-[#A4ADA4]">
                  Compare verified corridors to {displayDestination.name} or skip transport if travelling independently.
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
          </div>
        )}

        {activeStep === 'transport' && (
          <GuidedTransportStep
            destination={displayDestination}
            meta={meta}
            todayISO={todayISO}
            originQuery={originQuery}
            setOriginQuery={setOriginQuery}
            destinationQuery={destinationQuery}
            setDestinationQuery={setDestinationQuery}
            departureDate={departureDate}
            setDepartureDate={setDepartureDate}
            returnDate={session.returnDate}
            setReturnDate={(val) => updateSession({ returnDate: val })}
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
            travelClass={session.travelClass}
            setTravelClass={(cls) => updateSession({ travelClass: cls })}
            seatPreference={session.seatPreference}
            setSeatPreference={(pref) => updateSession({ seatPreference: pref })}
            onBookRoute={handleBookRoute}
            onSkipTransport={() => {
              updateSession({ transportSkipped: true, activeStep: 'accommodation' });
              scrollIntoWorkspace();
            }}
            onContinueToStay={() => {
              handleStepChange('accommodation');
            }}
            bookedJourney={session.bookedJourney}
          />
        )}

        {activeStep === 'accommodation' && stayMode === 'hotels' && (
          <HotelDiscoveryView
            destinationName={displayDestination.name}
            stayHubCity={meta.stayHub || displayDestination.name}
            destinationImage={displayDestination.image}
            checkInDate={departureDate}
            setCheckInDate={setDepartureDate}
            checkOutDate={session.returnDate}
            setCheckOutDate={(val) => updateSession({ returnDate: val })}
            adults={session.adults}
            setAdults={(val) => updateSession({ adults: val, passengers: val })}
            childrenCount={session.childrenCount}
            setChildrenCount={(val) => updateSession({ childrenCount: val })}
            roomsCount={session.roomsCount}
            setRoomsCount={(val) => updateSession({ roomsCount: val })}
            todayISO={todayISO}
            onReservationCreated={(res) => {
              updateSession({
                bookedStay: res?.reservation || res,
                activeStep: 'summary',
              });
              scrollIntoWorkspace();
            }}
            onSwitchToHostels={() => setStayMode('hostels')}
            onProceedToSummary={() => {
              handleStepChange('summary');
            }}
          />
        )}

        {activeStep === 'accommodation' && stayMode === 'hostels' && (
          <HostelDiscoveryView
            destinationName={displayDestination.name}
            stayHubCity={meta.stayHub || displayDestination.name}
            destinationImage={displayDestination.image}
            checkInDate={departureDate}
            setCheckInDate={setDepartureDate}
            checkOutDate={session.returnDate}
            setCheckOutDate={(val) => updateSession({ returnDate: val })}
            guests={passengers}
            setGuests={setPassengers}
            todayISO={todayISO}
            onReservationCreated={(res) => {
              updateSession({
                bookedStay: res?.reservation || res,
                activeStep: 'summary',
              });
              scrollIntoWorkspace();
            }}
            onSwitchToHotels={() => setStayMode('hotels')}
            onProceedToSummary={() => {
              handleStepChange('summary');
            }}
          />
        )}

        {activeStep === 'summary' && (
          <TripSummaryStep
            destination={displayDestination}
            originQuery={originQuery}
            departureDate={departureDate}
            returnDate={session.returnDate}
            passengers={passengers}
            bookedJourney={session.bookedJourney}
            bookedStay={session.bookedStay}
            onEditTransport={() => handleStepChange('transport')}
            onEditHotel={() => {
              setStayMode('hotels');
              handleStepChange('accommodation');
            }}
            onEditHostel={() => {
              setStayMode('hostels');
              handleStepChange('accommodation');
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
        defaultClass={session.travelClass}
        defaultPassengers={passengers}
        defaultSeatPreference={session.seatPreference}
        stayDestinationName={displayDestination.name}
        onContinueToStayBooking={() => {
          handleStepChange('accommodation');
        }}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={(res) => {
          updateSession({
            bookedJourney: res?.booking || null,
            transportSkipped: false,
          });
        }}
      />
    </section>
  );
}
