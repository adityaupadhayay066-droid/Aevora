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
  Sparkles,
  Radio,
  Globe2,
  Clock,
  Layers,
  Info,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Users,
  Plus,
  Minus,
} from 'lucide-react';
import Container from '../components/ui/Container';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import StationAutocompleteInput from '../components/search/StationAutocompleteInput';
import SmartRouteComparison from '../components/search/SmartRouteComparison';
import FareBreakdownCard from '../components/search/FareBreakdownCard';
import AIForecastPanel from '../components/intelligence/AIForecastPanel';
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

const TRAIN_CLASSES = ['All Classes', '1A First AC', '2A Tier AC', '3A Economy AC', 'Executive Chair (EC)', 'Chair Car (CC)', 'Sleeper (SL)'];
const TRAIN_QUOTAS = [
  { value: 'GENERAL', label: 'GENERAL' },
  { value: 'LADIES', label: 'LADIES' },
  { value: 'LOWER_BERTH_SR_CITIZEN', label: 'LOWER BERTH / SR. CITIZEN' },
  { value: 'TATKAL', label: 'TATKAL' },
  { value: 'PREMIUM_TATKAL', label: 'PREMIUM TATKAL' },
  { value: 'DIVYAANG', label: 'DIVYAANG' },
];
const PASSENGER_CATEGORIES = ['Standard Adult', 'Senior Citizen', 'Student', 'Mixed Group'];
const BERTH_PREFERENCES = ['No Preference', 'Window / Lower', 'Aisle / Upper', 'Side Lower'];
const FLIGHT_CABINS = ['Economy', 'Premium Economy', 'Business', 'First Class'];
const TRIP_TYPES = ['One Way', 'Round Trip', 'Multi-City'];
const BUS_TYPES = ['Volvo AC Sleeper', 'AC Seater', 'Luxury Semi-Sleeper', 'Express Non-AC'];
const BUS_SEATS = ['No Preference', 'Window / Lower', 'Aisle / Upper', 'Single Sleeper'];
const FERRY_TYPES = ['High-Speed Catamaran', 'Premium Cruise', 'Standard Deck', 'Private Cabin'];
const FERRY_VEHICLES = ['Foot Passenger', 'Two-Wheeler', 'Car / SUV'];

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Multi-Modal Journey Planner, Smart Comparison, 3D Route Preview,
 * AI Intelligence & 9-Step Booking Workspace (/plan).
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
    searchMultiModalRoutes,
    fetchLiveTrainTracking,
    resetFilters,
    isLoading,
    dataSource,
    searchMessage,
    searchError,
    setSearchError,
    hasSearched,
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

  // Step 1-3 booking requirement state
  const [selectedModeTab, setSelectedModeTab] = useState(initialMode);
  const [tripType, setTripType] = useState('One Way');
  const [returnDate, setReturnDate] = useState('');
  const [travelClass, setTravelClass] = useState(searchParams.get('class') || '3A');
  const [quota, setQuota] = useState(searchParams.get('quota') || 'GENERAL');
  const [passengerCategory, setPassengerCategory] = useState('Standard Adult');
  const [seatPreference, setSeatPreference] = useState('No Preference');
  const [busType, setBusType] = useState(BUS_TYPES[0]);
  const [ferryType, setFerryType] = useState(FERRY_TYPES[0]);
  const [vehicleOption, setVehicleOption] = useState(FERRY_VEHICLES[0]);
  const [flightPax, setFlightPax] = useState(() => ({
    adults: Math.max(1, Number(searchParams.get('adults')) || initialPassengers),
    children: Math.max(0, Number(searchParams.get('children')) || 0),
    infants: Math.max(0, Number(searchParams.get('infants')) || 0),
  }));

  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('12005');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  const activeModeMeta = useMemo(
    () => MODE_TABS.find((t) => t.id === selectedModeTab) || MODE_TABS[0],
    [selectedModeTab]
  );

  // Sync URL-initiated search on mount
  useEffect(() => {
    if (initialFrom && initialTo) {
      searchMultiModalRoutes();
    }
  }, [initialFrom, initialTo]);

  // Keep class aligned to selected route when activeRoute changes
  useEffect(() => {
    if (activeRoute?.availableClasses?.length) {
      setTravelClass((prev) =>
        activeRoute.availableClasses.includes(prev) ? prev : activeRoute.availableClasses[0]
      );
    }
  }, [activeRoute?.id]);

  // Keep total passengers synced for Flights adults/children/infants
  useEffect(() => {
    if (selectedModeTab === 'air') {
      const sum = Math.min(9, Math.max(1, flightPax.adults + flightPax.children + flightPax.infants));
      setPassengers(sum);
    }
  }, [selectedModeTab, flightPax, setPassengers]);

  const handleModeTabSelect = (modeId) => {
    setSelectedModeTab(modeId);
    setSearchError('');
    const nextModes = modeId === 'all' ? ['rail', 'air', 'road', 'transit'] : [modeId];
    setActiveModes(nextModes);

    if (modeId !== 'air' && tripType === 'Multi-City') {
      setTripType('One Way');
    }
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
    if (returnDate && nextDate && returnDate < nextDate) {
      setReturnDate(nextDate);
    }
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
    setTripType('One Way');
    setReturnDate('');
    setQuota('GENERAL');
    setPassengerCategory('Standard Adult');
    setSeatPreference('No Preference');
    setBusType(BUS_TYPES[0]);
    setFerryType(FERRY_TYPES[0]);
    setVehicleOption(FERRY_VEHICLES[0]);
    setFlightPax({ adults: 1, children: 0, infants: 0 });
  };

  const updateFlightPax = (key, delta) => {
    setFlightPax((prev) => {
      const next = { ...prev, [key]: prev[key] + delta };
      if (next.adults < 1 || next.children < 0 || next.infants < 0) return prev;
      if (next.infants > next.adults) return prev;
      if (next.adults + next.children + next.infants > 9) return prev;
      return next;
    });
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
    if (tripType === 'Round Trip' && returnDate && returnDate < departureDate) {
      setSearchError('Return date cannot be earlier than departure date.');
      return;
    }
    searchMultiModalRoutes();
  };

  const selectInputCls =
    'w-full h-11 px-3 rounded-xl bg-[#0B100D]/85 border border-white/15 focus:border-[#C4A77D] focus:outline-none text-xs text-[#F1F3ED] cursor-pointer';

  const labelCls =
    'block text-[10.5px] font-semibold uppercase tracking-wider text-[#91B39A] mb-1.5 ml-0.5';

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F1F3ED] pt-28 pb-24">
      <Container className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17221A] border border-[#C4A77D]/30 text-[11px] font-mono uppercase tracking-wider text-[#C4A77D] mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Multi-Modal Command &amp; Bookings</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F1F3ED] tracking-tight">
              Plan, Compare &amp; <span className="font-editorial italic font-normal text-[#C4A77D]">Reserve</span>
            </h1>
            <p className="text-sm text-[#A6B1A7] font-light mt-1.5 max-w-2xl">
              Configure your transport mode, compare direct and multi-leg corridors in 3D, and complete your reservation.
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
              <span>Full 3D Route Explorer</span>
            </button>
          </div>
        </div>

        {/* STEPS 1 – 3: Search & Booking Requirements Card */}
        <section className="p-5 sm:p-6 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 shadow-xl space-y-6">
          {/* STEP 1 — TRANSPORTATION TYPE */}
          <div className="space-y-2.5 pb-5 border-b border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                Step 1 &bull; Transportation Type
              </span>
              <span className="text-[11px] font-mono text-[#8F9E93]">
                {dataSource === 'live' ? 'Live Express/FastAPI Sync' : 'Verified Multi-Modal Index'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Transportation Type">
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
                    className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#315B40] border-[#C4A77D]/60 text-[#F1F3ED]'
                        : 'bg-white/5 border-white/10 text-[#A6B1A7] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmitSearch} noValidate className="space-y-6">
            {/* STEP 2 — JOURNEY DETAILS */}
            <div className="space-y-3">
              <span className="block text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                Step 2 &bull; Journey Details
              </span>

              <div
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  tripType === 'Round Trip'
                    ? 'lg:grid-cols-[1.15fr_40px_1.15fr_0.9fr_0.9fr]'
                    : 'lg:grid-cols-[1.25fr_40px_1.25fr_1fr]'
                } gap-3 items-end`}
              >
                <StationAutocompleteInput
                  label={
                    selectedModeTab === 'air'
                      ? 'From Airport'
                      : selectedModeTab === 'road'
                      ? 'From Bus Terminal'
                      : selectedModeTab === 'transit'
                      ? 'From Port / Jetty'
                      : 'From Station / Hub'
                  }
                  value={originQuery}
                  onChange={(val) => {
                    setOriginQuery(val);
                    setSearchError('');
                  }}
                  onSelectStation={(stn) => handleLocationSelect('origin', stn)}
                  transportMode={activeModeMeta.autocompleteMode}
                  placeholder="e.g. New Delhi (NDLS)"
                  iconColor="#C4A77D"
                />

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label="Swap departure and destination"
                    className="w-10 h-10 lg:mb-1 rounded-xl bg-white/5 hover:bg-[#315B40]/40 border border-white/10 flex items-center justify-center text-[#A6B1A7] hover:text-white cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0" />
                  </button>
                </div>

                <StationAutocompleteInput
                  label={
                    selectedModeTab === 'air'
                      ? 'To Airport'
                      : selectedModeTab === 'road'
                      ? 'To Bus Terminal'
                      : selectedModeTab === 'transit'
                      ? 'To Port / Jetty'
                      : 'To Station / Hub'
                  }
                  value={destinationQuery}
                  onChange={(val) => {
                    setDestinationQuery(val);
                    setSearchError('');
                  }}
                  onSelectStation={(stn) => handleLocationSelect('dest', stn)}
                  transportMode={activeModeMeta.autocompleteMode}
                  placeholder="e.g. Shimla (SML) or Bhubaneswar (BBS)"
                  iconColor="#91B39A"
                />

                <div>
                  <label htmlFor="plan-dep-date" className={labelCls}>
                    Departure Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A6B1A7] pointer-events-none" />
                    <input
                      id="plan-dep-date"
                      type="date"
                      min={todayISO}
                      value={departureDate}
                      onChange={(e) => handleDateChange(e.target.value)}
                      className="glass-input w-full h-12 pl-10 pr-3 rounded-xl text-sm font-medium [color-scheme:dark]"
                    />
                  </div>
                </div>

                {tripType === 'Round Trip' && (
                  <div>
                    <label htmlFor="plan-ret-date" className={labelCls}>
                      Return Date
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A6B1A7] pointer-events-none" />
                      <input
                        id="plan-ret-date"
                        type="date"
                        min={departureDate || todayISO}
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="glass-input w-full h-12 pl-10 pr-3 rounded-xl text-sm font-medium [color-scheme:dark]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* STEP 3 — TRAVEL REQUIREMENTS (Mode-Specific) */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <span className="block text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                Step 3 &bull; Travel Requirements ({activeModeMeta.label})
              </span>

              {selectedModeTab === 'rail' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label htmlFor="req-train-class" className={labelCls}>Travel Class</label>
                    <select
                      id="req-train-class"
                      value={travelClass}
                      onChange={(e) => setTravelClass(e.target.value)}
                      className={selectInputCls}
                    >
                      {TRAIN_CLASSES.map((c) => (
                        <option key={c} value={c} className="bg-[#0B100D]">{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-train-quota" className={labelCls}>Booking Quota</label>
                    <select
                      id="req-train-quota"
                      value={quota}
                      onChange={(e) => setQuota(e.target.value)}
                      className={selectInputCls}
                    >
                      {TRAIN_QUOTAS.map((q) => (
                        <option key={q.value} value={q.value} className="bg-[#0B100D]">{q.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className={labelCls}>Number of Passengers</span>
                    <div className="h-11 px-3 rounded-xl bg-[#0B100D]/85 border border-white/15 flex items-center justify-between">
                      <span className="text-xs text-[#A6B1A7] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#C4A77D]" /> {passengers}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.max(1, passengers - 1))}
                          disabled={passengers <= 1}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Decrease passengers"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.min(9, passengers + 1))}
                          disabled={passengers >= 9}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Increase passengers"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="req-pax-cat" className={labelCls}>Passenger Categories</label>
                    <select
                      id="req-pax-cat"
                      value={passengerCategory}
                      onChange={(e) => setPassengerCategory(e.target.value)}
                      className={selectInputCls}
                    >
                      {PASSENGER_CATEGORIES.map((c) => (
                        <option key={c} value={c} className="bg-[#0B100D]">{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-berth-pref" className={labelCls}>Berth Preferences</label>
                    <select
                      id="req-berth-pref"
                      value={seatPreference}
                      onChange={(e) => setSeatPreference(e.target.value)}
                      className={selectInputCls}
                    >
                      {BERTH_PREFERENCES.map((b) => (
                        <option key={b} value={b} className="bg-[#0B100D]">{b}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {selectedModeTab === 'air' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label htmlFor="req-flight-cabin" className={labelCls}>Cabin Class</label>
                    <select
                      id="req-flight-cabin"
                      value={travelClass}
                      onChange={(e) => setTravelClass(e.target.value)}
                      className={selectInputCls}
                    >
                      {FLIGHT_CABINS.map((c) => (
                        <option key={c} value={c} className="bg-[#0B100D]">{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-trip-type" className={labelCls}>Trip Type</label>
                    <select
                      id="req-trip-type"
                      value={tripType}
                      onChange={(e) => setTripType(e.target.value)}
                      className={selectInputCls}
                    >
                      {TRIP_TYPES.map((t) => (
                        <option key={t} value={t} className="bg-[#0B100D]">{t}</option>
                      ))}
                    </select>
                  </div>
                  {[
                    { key: 'adults', label: 'Adults (12+)' },
                    { key: 'children', label: 'Children (2–11)' },
                    { key: 'infants', label: 'Infants (<2)' },
                  ].map((item) => (
                    <div key={item.key}>
                      <span className={labelCls}>{item.label}</span>
                      <div className="h-11 px-3 rounded-xl bg-[#0B100D]/85 border border-white/15 flex items-center justify-between">
                        <span className="text-xs font-mono text-[#F1F3ED]">{flightPax[item.key]}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateFlightPax(item.key, -1)}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                            aria-label={`Decrease ${item.label}`}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateFlightPax(item.key, 1)}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                            aria-label={`Increase ${item.label}`}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedModeTab === 'road' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="req-bus-type" className={labelCls}>Bus Type</label>
                    <select
                      id="req-bus-type"
                      value={busType}
                      onChange={(e) => {
                        setBusType(e.target.value);
                        setTravelClass(e.target.value);
                      }}
                      className={selectInputCls}
                    >
                      {BUS_TYPES.map((b) => (
                        <option key={b} value={b} className="bg-[#0B100D]">{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-bus-seat" className={labelCls}>Seat Preference</label>
                    <select
                      id="req-bus-seat"
                      value={seatPreference}
                      onChange={(e) => setSeatPreference(e.target.value)}
                      className={selectInputCls}
                    >
                      {BUS_SEATS.map((s) => (
                        <option key={s} value={s} className="bg-[#0B100D]">{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className={labelCls}>Number of Passengers</span>
                    <div className="h-11 px-3 rounded-xl bg-[#0B100D]/85 border border-white/15 flex items-center justify-between">
                      <span className="text-xs text-[#A6B1A7] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#C4A77D]" /> {passengers}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.max(1, passengers - 1))}
                          disabled={passengers <= 1}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Decrease passengers"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.min(9, passengers + 1))}
                          disabled={passengers >= 9}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Increase passengers"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {selectedModeTab === 'transit' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="req-ferry-type" className={labelCls}>Ferry Type</label>
                    <select
                      id="req-ferry-type"
                      value={ferryType}
                      onChange={(e) => {
                        setFerryType(e.target.value);
                        setTravelClass(e.target.value);
                      }}
                      className={selectInputCls}
                    >
                      {FERRY_TYPES.map((f) => (
                        <option key={f} value={f} className="bg-[#0B100D]">{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-ferry-vehicle" className={labelCls}>Vehicle Option</label>
                    <select
                      id="req-ferry-vehicle"
                      value={vehicleOption}
                      onChange={(e) => setVehicleOption(e.target.value)}
                      className={selectInputCls}
                    >
                      {FERRY_VEHICLES.map((v) => (
                        <option key={v} value={v} className="bg-[#0B100D]">{v}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className={labelCls}>Passenger Count</span>
                    <div className="h-11 px-3 rounded-xl bg-[#0B100D]/85 border border-white/15 flex items-center justify-between">
                      <span className="text-xs text-[#A6B1A7] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#C4A77D]" /> {passengers}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.max(1, passengers - 1))}
                          disabled={passengers <= 1}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Decrease passengers"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.min(9, passengers + 1))}
                          disabled={passengers >= 9}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Increase passengers"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {selectedModeTab === 'all' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="req-mm-pref" className={labelCls}>Seat / Berth Preference</label>
                    <select
                      id="req-mm-pref"
                      value={seatPreference}
                      onChange={(e) => setSeatPreference(e.target.value)}
                      className={selectInputCls}
                    >
                      {BERTH_PREFERENCES.map((b) => (
                        <option key={b} value={b} className="bg-[#0B100D]">{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="req-mm-trip" className={labelCls}>Journey Type</label>
                    <select
                      id="req-mm-trip"
                      value={tripType}
                      onChange={(e) => setTripType(e.target.value)}
                      className={selectInputCls}
                    >
                      {['One Way', 'Round Trip'].map((t) => (
                        <option key={t} value={t} className="bg-[#0B100D]">{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className={labelCls}>Passengers</span>
                    <div className="h-11 px-3 rounded-xl bg-[#0B100D]/85 border border-white/15 flex items-center justify-between">
                      <span className="text-xs text-[#A6B1A7] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#C4A77D]" /> {passengers}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.max(1, passengers - 1))}
                          disabled={passengers <= 1}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Decrease passengers"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPassengers(Math.min(9, passengers + 1))}
                          disabled={passengers >= 9}
                          className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          aria-label="Increase passengers"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Search & Reset Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs">
                {searchError && (
                  <span role="alert" className="inline-flex items-center gap-1.5 text-red-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {searchError}
                  </span>
                )}
                {!searchError && searchMessage && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[#91B39A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {searchMessage}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="h-11 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#A6B1A7] hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-forest h-11 px-6 rounded-xl text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Search className="w-4 h-4 text-[#C4A77D]" />
                  <span>{isLoading ? 'Searching Routes...' : 'Search Routes'}</span>
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* STEP 4 — SEARCH RESULTS & STEP 5 — COMPARE ROUTES */}
        <section aria-label="Search Results and Route Comparison" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#91B39A]">
              Step 4 &bull; Search Results {hasSearched ? '(Filtered)' : '(Featured Corridors)'}
            </span>
          </div>

          <SmartRouteComparison
            routes={routes}
            activeRoute={activeRoute}
            sortBy={sortBy}
            onChangeSort={setSortBy}
            onSelectRoute={selectRoute}
            onInspectOnGlobe={handleInspectOnGlobe}
            passengers={passengers}
            onBookRoute={() => {
              setBookingError('');
              setBookingModalOpen(true);
            }}
          />
        </section>

        {/* STEP 6 — SELECT JOURNEY (3D Preview + Leg Breakdown) & STEP 7 — BOOKING CONFIGURATION */}
        {activeRoute && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 p-5 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                    Step 6 &bull; Selected Journey &amp; 3D Route Preview
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#F1F3ED]">
                    {activeRoute.name}
                  </h3>
                  <p className="text-xs text-[#A6B1A7]">
                    {activeRoute.legs.length === 1
                      ? 'Direct non-stop journey'
                      : `Connecting journey across ${activeRoute.legs.length} legs (${activeRoute.legs.length - 1} transfer${activeRoute.legs.length - 1 > 1 ? 's' : ''})`}
                    {' • '}
                    {formatDuration(activeRoute.totalDurationMin)} &bull; {activeRoute.totalDistanceKm} km
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleInspectOnGlobe(activeRoute)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-[#C4A77D] flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>Full 3D Explorer</span>
                </button>
              </div>

              {/* Synced Interactive 3D Globe Preview */}
              <div className="relative h-[260px] sm:h-[300px] w-full rounded-xl overflow-hidden border border-[#C4A77D]/20 bg-[#080C0A]">
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#8F9E93]">
                      Initializing 3D Route Globe...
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
                <div className="pointer-events-none absolute bottom-2.5 left-3 px-2.5 py-1 rounded-md bg-[#0B100D]/80 border border-white/10 text-[10px] font-mono text-[#C4A77D]">
                  Leg {activeLegIndex + 1} Highlighted &bull; Click any leg below to focus
                </div>
              </div>

              {/* Leg & Transfer Breakdown */}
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
                          ? 'bg-[#17221A] border-[#C4A77D]/60'
                          : 'bg-[#0B100D]/75 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${mm.badgeClass}`}>
                          Leg {idx + 1} &bull; {mm.label}
                        </span>
                        <span className="text-[11px] font-mono text-[#91B39A] flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDuration(leg.durationMin)} &bull; {leg.distanceKm} km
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
                          Transfer / Interchange Buffer at {leg.to.code}: {leg.transferBufferMin} min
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

            {/* STEP 7 — BOOKING CONFIGURATION & FARE LEDGER (Shown only after route selected) */}
            <div className="lg:col-span-5 space-y-5">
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

        {/* AI Forecast Intelligence Strip */}
        <AIForecastPanel
          forecasts={forecasts}
          isLoading={isForecastLoading}
        />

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

      {/* STEPS 8 & 9 — Passenger Details & Review/Confirm Booking Modal */}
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
      />
    </div>
  );
}
