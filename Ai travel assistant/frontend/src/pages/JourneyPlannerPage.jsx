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

const TRAIN_CLASSES = [
  'All Classes',
  '1A First AC',
  '2A Tier AC',
  '3A Economy AC',
  'Executive Chair (EC)',
  'Chair Car (CC)',
  'Sleeper (SL)',
];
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
 * Aveora 3D AI Travel Command Center (/plan)
 * Editorial journey planning, AI route recommendations, interactive 3D route explorer,
 * travel intelligence forecasts, and sequential booking checkout.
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

  // Booking requirements state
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

  // Modals & Secondary Operations drawer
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
    if (tripType === 'Round Trip' && returnDate && returnDate < departureDate) {
      setSearchError('Return date cannot be earlier than departure date.');
      return;
    }
    searchMultiModalRoutes();
  };

  const compactSelectCls =
    'w-full h-9 px-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.18] focus:border-[#CDB58F] focus:outline-none text-xs text-[#F4F3ED] cursor-pointer';
  const fieldLabelCls =
    'block h-4 leading-4 text-[10px] font-mono uppercase tracking-[0.18em] text-[#9BA99F] mb-1.5 truncate';

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F4F3ED] pt-24 sm:pt-28 pb-20 font-atelier-sans">
      <Container className="space-y-8">
        {/* 1. Compact Editorial Hero + Journey Search Command Bar */}
        <section className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2.5 mb-3">
                <span className="h-px w-6 bg-[#CDB58F]" />
                <span className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#CDB58F]">
                  3D AI Travel Command Center
                </span>
              </div>
              <h1 className="font-atelier font-normal text-3xl sm:text-5xl text-[#F4F3ED] tracking-[-0.015em] leading-[1.08]">
                Your next journey, <span className="italic text-[#CDB58F]">intelligently planned.</span>
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#9BA99F] font-light leading-relaxed">
                Discover smarter routes, compare journeys and explore the world through intelligent travel planning.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenLiveTrack(activeRoute?.serviceNumber)}
                className="px-3.5 py-2 rounded-sm bg-[#111913] hover:bg-[#151F18] border border-[#CDB58F]/[0.25] text-xs font-mono text-[#F4F3ED] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-[#CDB58F]" />
                <span>Live Rail Status</span>
              </button>
              <button
                type="button"
                onClick={() => setIsLedgerExpanded((v) => !v)}
                className="px-3.5 py-2 rounded-sm bg-[#111913] hover:bg-[#151F18] border border-[#CDB58F]/[0.25] text-xs font-mono text-[#F4F3ED] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Ticket className="w-3.5 h-3.5 text-[#47765B]" />
                <span>Bookings ({bookings.length})</span>
              </button>
            </div>
          </div>

          {/* Compact Search Bar */}
          <div className="p-5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] space-y-4">
            {/* Transportation Selector + Sync State */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#CDB58F]/[0.14]">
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
                      className={`px-3.5 py-1.5 rounded-sm text-[11px] font-sans uppercase tracking-[0.14em] inline-flex items-center gap-1.5 border transition-colors shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#CDB58F] border-[#CDB58F] text-[#0B100D] font-semibold'
                          : 'bg-[#0B100D] border-[#CDB58F]/[0.18] text-[#9BA99F] hover:text-[#F4F3ED]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="text-[10.5px] font-mono text-[#9BA99F]">
                {dataSource === 'live' ? 'Live Express/FastAPI Sync' : 'Verified Corridor Index'}
              </span>
            </div>

            <form onSubmit={handleSubmitSearch} noValidate className="space-y-4">
              {/* Primary Journey Row */}
              <div
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  tripType === 'Round Trip'
                    ? 'xl:grid-cols-[minmax(0,1.1fr)_38px_minmax(0,1.1fr)_165px_165px_130px_auto]'
                    : 'xl:grid-cols-[minmax(0,1.2fr)_38px_minmax(0,1.2fr)_175px_135px_auto]'
                } gap-3 items-end`}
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
                  iconColor="#CDB58F"
                />

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label="Swap departure and destination"
                    className="w-10 h-11 rounded-sm bg-[#0B100D] hover:border-[#CDB58F] border border-[#CDB58F]/[0.18] flex items-center justify-center text-[#9BA99F] hover:text-[#F4F3ED] transition-colors cursor-pointer"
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
                  placeholder="e.g. Shimla (SML) or Bhubaneswar"
                  iconColor="#47765B"
                />

                <div>
                  <label htmlFor="cmd-dep-date" className={fieldLabelCls}>
                    Departure Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#CDB58F] pointer-events-none" />
                    <input
                      id="cmd-dep-date"
                      type="date"
                      min={todayISO}
                      value={departureDate}
                      onChange={(e) => handleDateChange(e.target.value)}
                      className="w-full h-11 pl-9 pr-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.18] focus:border-[#CDB58F] focus:outline-none text-xs font-mono text-[#F4F3ED] [color-scheme:dark]"
                    />
                  </div>
                </div>

                {tripType === 'Round Trip' && (
                  <div>
                    <label htmlFor="cmd-ret-date" className={fieldLabelCls}>
                      Return Date
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA99F] pointer-events-none" />
                      <input
                        id="cmd-ret-date"
                        type="date"
                        min={departureDate || todayISO}
                        value={returnDate}
                        onChange={(e) => setReturnDate(e.target.value)}
                        className="w-full h-11 pl-9 pr-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.18] focus:border-[#CDB58F] focus:outline-none text-xs font-mono text-[#F4F3ED] [color-scheme:dark]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <span className={fieldLabelCls}>Passengers</span>
                  <div className="h-11 px-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.18] flex items-center justify-between gap-1">
                    <span className="text-xs font-mono text-[#F4F3ED] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#CDB58F]" />
                      {passengers}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPassengers(Math.max(1, passengers - 1))}
                        disabled={passengers <= 1 || selectedModeTab === 'air'}
                        className="w-6 h-6 rounded-sm hover:bg-[#151F18] flex items-center justify-center text-[#F4F3ED] disabled:opacity-30 cursor-pointer"
                        aria-label="Decrease passengers"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPassengers(Math.min(9, passengers + 1))}
                        disabled={passengers >= 9 || selectedModeTab === 'air'}
                        className="w-6 h-6 rounded-sm hover:bg-[#151F18] flex items-center justify-center text-[#F4F3ED] disabled:opacity-30 cursor-pointer"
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
                    className="flex-1 xl:flex-none h-11 px-5 rounded-sm bg-[#CDB58F] hover:bg-[#d7c29f] text-[#0B100D] font-sans text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{isLoading ? 'Searching...' : 'Search Routes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    aria-label="Reset search filters"
                    title="Reset search"
                    className="h-11 px-3 rounded-sm bg-[#0B100D] hover:bg-[#151F18] border border-[#CDB58F]/[0.18] text-xs text-[#9BA99F] hover:text-[#F4F3ED] inline-flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Compact Mode-Specific Requirements Strip */}
              <div className="pt-3 border-t border-[#CDB58F]/[0.12]">
                {selectedModeTab === 'rail' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="cmd-rail-class" className={fieldLabelCls}>Travel Class</label>
                      <select
                        id="cmd-rail-class"
                        value={travelClass}
                        onChange={(e) => setTravelClass(e.target.value)}
                        className={compactSelectCls}
                      >
                        {TRAIN_CLASSES.map((c) => (
                          <option key={c} value={c} className="bg-[#0B100D]">{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-rail-quota" className={fieldLabelCls}>Booking Quota</label>
                      <select
                        id="cmd-rail-quota"
                        value={quota}
                        onChange={(e) => setQuota(e.target.value)}
                        className={compactSelectCls}
                      >
                        {TRAIN_QUOTAS.map((q) => (
                          <option key={q.value} value={q.value} className="bg-[#0B100D]">{q.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-rail-cat" className={fieldLabelCls}>Passenger Category</label>
                      <select
                        id="cmd-rail-cat"
                        value={passengerCategory}
                        onChange={(e) => setPassengerCategory(e.target.value)}
                        className={compactSelectCls}
                      >
                        {PASSENGER_CATEGORIES.map((c) => (
                          <option key={c} value={c} className="bg-[#0B100D]">{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-rail-berth" className={fieldLabelCls}>Berth Preference</label>
                      <select
                        id="cmd-rail-berth"
                        value={seatPreference}
                        onChange={(e) => setSeatPreference(e.target.value)}
                        className={compactSelectCls}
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
                      <label htmlFor="cmd-air-cabin" className={fieldLabelCls}>Cabin Class</label>
                      <select
                        id="cmd-air-cabin"
                        value={travelClass}
                        onChange={(e) => setTravelClass(e.target.value)}
                        className={compactSelectCls}
                      >
                        {FLIGHT_CABINS.map((c) => (
                          <option key={c} value={c} className="bg-[#0B100D]">{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-air-trip" className={fieldLabelCls}>Trip Type</label>
                      <select
                        id="cmd-air-trip"
                        value={tripType}
                        onChange={(e) => setTripType(e.target.value)}
                        className={compactSelectCls}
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
                        <span className={fieldLabelCls}>{item.label}</span>
                        <div className="h-9 px-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.18] flex items-center justify-between">
                          <span className="text-xs font-mono text-[#F4F3ED]">{flightPax[item.key]}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateFlightPax(item.key, -1)}
                              className="w-6 h-6 rounded-sm hover:bg-[#151F18] flex items-center justify-center cursor-pointer"
                              aria-label={`Decrease ${item.label}`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateFlightPax(item.key, 1)}
                              className="w-6 h-6 rounded-sm hover:bg-[#151F18] flex items-center justify-center cursor-pointer"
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
                      <label htmlFor="cmd-bus-type" className={fieldLabelCls}>Bus Type</label>
                      <select
                        id="cmd-bus-type"
                        value={busType}
                        onChange={(e) => {
                          setBusType(e.target.value);
                          setTravelClass(e.target.value);
                        }}
                        className={compactSelectCls}
                      >
                        {BUS_TYPES.map((b) => (
                          <option key={b} value={b} className="bg-[#0B100D]">{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-bus-seat" className={fieldLabelCls}>Seat Preference</label>
                      <select
                        id="cmd-bus-seat"
                        value={seatPreference}
                        onChange={(e) => setSeatPreference(e.target.value)}
                        className={compactSelectCls}
                      >
                        {BUS_SEATS.map((s) => (
                          <option key={s} value={s} className="bg-[#0B100D]">{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-bus-trip" className={fieldLabelCls}>Journey Type</label>
                      <select
                        id="cmd-bus-trip"
                        value={tripType}
                        onChange={(e) => setTripType(e.target.value)}
                        className={compactSelectCls}
                      >
                        {['One Way', 'Round Trip'].map((t) => (
                          <option key={t} value={t} className="bg-[#0B100D]">{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedModeTab === 'transit' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="cmd-ferry-type" className={fieldLabelCls}>Ferry Type</label>
                      <select
                        id="cmd-ferry-type"
                        value={ferryType}
                        onChange={(e) => {
                          setFerryType(e.target.value);
                          setTravelClass(e.target.value);
                        }}
                        className={compactSelectCls}
                      >
                        {FERRY_TYPES.map((f) => (
                          <option key={f} value={f} className="bg-[#0B100D]">{f}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-ferry-vehicle" className={fieldLabelCls}>Vehicle Option</label>
                      <select
                        id="cmd-ferry-vehicle"
                        value={vehicleOption}
                        onChange={(e) => setVehicleOption(e.target.value)}
                        className={compactSelectCls}
                      >
                        {FERRY_VEHICLES.map((v) => (
                          <option key={v} value={v} className="bg-[#0B100D]">{v}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-ferry-trip" className={fieldLabelCls}>Sailing Type</label>
                      <select
                        id="cmd-ferry-trip"
                        value={tripType}
                        onChange={(e) => setTripType(e.target.value)}
                        className={compactSelectCls}
                      >
                        {['One Way', 'Round Trip'].map((t) => (
                          <option key={t} value={t} className="bg-[#0B100D]">{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedModeTab === 'all' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                    <div>
                      <label htmlFor="cmd-mm-pref" className={fieldLabelCls}>Seat / Berth Preference</label>
                      <select
                        id="cmd-mm-pref"
                        value={seatPreference}
                        onChange={(e) => setSeatPreference(e.target.value)}
                        className={compactSelectCls}
                      >
                        {BERTH_PREFERENCES.map((b) => (
                          <option key={b} value={b} className="bg-[#0B100D]">{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cmd-mm-trip" className={fieldLabelCls}>Trip Type</label>
                      <select
                        id="cmd-mm-trip"
                        value={tripType}
                        onChange={(e) => setTripType(e.target.value)}
                        className={compactSelectCls}
                      >
                        {['One Way', 'Round Trip'].map((t) => (
                          <option key={t} value={t} className="bg-[#0B100D]">{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </form>

            {(searchError || searchMessage) && (
              <div className="pt-2 border-t border-[#CDB58F]/[0.1] text-xs">
                {searchError ? (
                  <span role="alert" className="inline-flex items-center gap-1.5 text-red-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {searchError}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[#9BA99F]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#47765B]" />
                    {searchMessage}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2. Main Editorial Split: Left = AI Recommendations | Right = Interactive 3D Route Explorer */}
        <section
          aria-label="AI Route Recommendations and 3D Globe Visualization"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Left Column: AI Route Recommendations */}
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

          {/* Right Column: Interactive 3D Route Explorer */}
          <div className="lg:col-span-7 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] overflow-hidden">
            {/* Globe Top Header */}
            <div className="px-4 py-3 border-b border-[#CDB58F]/[0.16] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#CDB58F]" />
                <span className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#CDB58F]">
                  Interactive 3D Route Explorer
                </span>
              </div>
              {activeRoute && (
                <button
                  type="button"
                  onClick={() => handleInspectOnGlobe(activeRoute)}
                  className="px-2.5 py-1 rounded-sm bg-[#0B100D] hover:bg-[#151F18] border border-[#CDB58F]/[0.25] text-[10.5px] font-mono text-[#CDB58F] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>Fullscreen 3D Globe</span>
                </button>
              )}
            </div>

            {/* 3D Globe Viewport */}
            <div className="relative h-[320px] sm:h-[400px] lg:h-[450px] w-full bg-[#080C0A]">
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#9BA99F]">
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

              {/* Subtle Top-Left Coordinate Overlay */}
              {activeRoute && (
                <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-sm bg-[#0B100D]/85 border border-[#CDB58F]/[0.2] text-[10.5px] font-mono text-[#F4F3ED] space-y-0.5">
                  <div className="text-[#CDB58F] uppercase tracking-wider">
                    {activeRoute.origin.code} &rarr; {activeRoute.destination.code}
                  </div>
                  <div className="text-[#9BA99F]">
                    Drag to orbit &bull; Scroll to zoom
                  </div>
                </div>
              )}
            </div>

            {/* Compact Telemetry & Segments Panel Connected to the Globe */}
            {activeRoute ? (
              <div className="p-4 sm:p-5 border-t border-[#CDB58F]/[0.16] space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-[#CDB58F]/[0.12]">
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#9BA99F]">
                      Total Distance
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#F4F3ED] tabular-nums">
                      {activeRoute.totalDistanceKm} km
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#9BA99F]">
                      Duration
                    </span>
                    <span className="font-mono text-sm font-semibold text-[#F4F3ED] tabular-nums inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#CDB58F]" />
                      {formatDuration(activeRoute.totalDurationMin)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#9BA99F]">
                      Departure
                    </span>
                    <span className="font-mono text-xs text-[#F4F3ED] truncate block">
                      {activeRoute.origin.city} ({activeRoute.origin.code})
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#9BA99F]">
                      Arrival
                    </span>
                    <span className="font-mono text-xs text-[#CDB58F] truncate block">
                      {activeRoute.destination.city} ({activeRoute.destination.code})
                    </span>
                  </div>
                </div>

                {/* Interactive Transportation Segments & Transfer Hubs */}
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#9BA99F] flex items-center gap-1.5">
                    <Navigation className="w-3 h-3 text-[#CDB58F]" />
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
                          className={`text-left p-3 rounded-sm border transition-colors cursor-pointer ${
                            isLegActive
                              ? 'bg-[#151F18] border-[#CDB58F]'
                              : 'bg-[#0B100D] border-[#CDB58F]/[0.14] hover:border-[#CDB58F]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono mb-1">
                            <span className="text-[#CDB58F] uppercase">
                              Leg 0{idx + 1} &bull; {mm.label}
                            </span>
                            <span className="text-[#9BA99F]">
                              {formatDuration(leg.durationMin)} &bull; {leg.distanceKm} km
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#F4F3ED] truncate">
                            {leg.carrier}
                          </p>
                          <p className="text-[11px] font-mono text-[#9BA99F] truncate mt-0.5">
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
              <div className="p-6 text-center text-xs text-[#9BA99F]">
                Select a recommended corridor on the left to inspect its 3D trajectory and transfer points.
              </div>
            )}
          </div>
        </section>

        {/* 3. AI Travel Intelligence & Selected Journey Fare Configuration */}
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

        {/* 4. Secondary Travel Features (Expandable Panel so main workspace stays clean) */}
        <section
          aria-label="Secondary Travel Operations"
          className="rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] overflow-hidden"
        >
          <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsLedgerExpanded((v) => !v)}
              aria-expanded={isLedgerExpanded}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-[#CDB58F]" />
              <div>
                <span className="text-xs font-medium text-[#F4F3ED] block">
                  Booking History, Cancellation &amp; Refund Status ({bookings.length})
                </span>
                <span className="text-[11px] text-[#9BA99F]">
                  Expand to manage reservations, view live train running status, or cancel trips
                </span>
              </div>
              {isLedgerExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#9BA99F] ml-2" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#9BA99F] ml-2" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOpenLiveTrack(activeRoute?.serviceNumber)}
              className="px-3 py-1.5 rounded-sm bg-[#0B100D] hover:bg-[#151F18] border border-[#CDB58F]/[0.25] text-[11px] font-mono text-[#CDB58F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Track Live Train</span>
            </button>
          </div>

          {isLedgerExpanded && (
            <div className="border-t border-[#CDB58F]/[0.16]">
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
