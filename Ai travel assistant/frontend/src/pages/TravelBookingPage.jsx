import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  Bed,
  BookmarkCheck,
  Bus,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Plane,
  Ship,
  Sparkles,
  Train,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import Container from '../components/ui/Container';
import StationAutocompleteInput from '../components/search/StationAutocompleteInput';
import BookingModal from '../components/booking/BookingModal';
import HotelDiscoveryView from '../components/booking/HotelDiscoveryView';
import TransportSearchExperience from '../components/transport/TransportSearchExperience';
import { useAuth } from '../context/AuthContext';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { api, resolveMediaUrl, travelApi } from '../services/api';
import { aiStudioApi } from '../services/api/aiStudioApi';
import { addLocalDaysISO, getTodayLocalISO } from '../data/destinationBookingMeta';

const WORKFLOW_STEPS = [
  { id: 1, label: '01 Destination & Transport' },
  { id: 2, label: '02 Hotel Recommendations' },
  { id: 3, label: '03 AI Itinerary (Optional)' },
];

const AI_PREFERENCE_OPTIONS = [
  'Heritage',
  'Nature & Mountains',
  'Food & Culinary',
  'Cultural Experiences',
  'Adventure',
  'Relaxation',
];

function formatDurationMinutes(mins) {
  const m = Number(mins) || 0;
  if (m <= 0) return 'Schedule varies';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

function normalizeBackendRoute(item, idx, sourceMeta, destMeta) {
  const modeRaw = String(item.mode || item.type || 'rail').toLowerCase();
  const mode = modeRaw.includes('flight') || modeRaw === 'air'
    ? 'air'
    : modeRaw.includes('bus') || modeRaw === 'road'
    ? 'road'
    : modeRaw.includes('ferry') || modeRaw === 'transit'
    ? 'transit'
    : 'rail';

  const srcCode = item.source_station_code || item.source_code || sourceMeta?.station_code || 'ORG';
  const dstCode = item.destination_station_code || item.destination_code || destMeta?.station_code || 'DST';
  const depName = item.depStation || sourceMeta?.station_name || srcCode;
  const arrName = item.arrStation || destMeta?.station_name || dstCode;
  const durationMin = item.duration_hours
    ? Math.round(Number(item.duration_hours) * 60)
    : Number(item.durationMin || 0);
  const fare = Number(item.price || item.fare_inr || item.fare || 0);
  const serviceNum = item.train_number || item.number || item.flight_number || '';
  const isBookableTrain = mode === 'rail' && Boolean(serviceNum) && item.route_type !== 'Connecting';

  return {
    id: `route-${item.id || serviceNum || idx}-${mode}`,
    mode,
    name: `${depName} → ${arrName}`,
    carrier: item.name || item.train_name || `${mode.toUpperCase()} Service`,
    serviceNumber: serviceNum,
    depStation: depName,
    arrStation: arrName,
    depCode: srcCode,
    arrCode: dstCode,
    depTime: item.depTime || item.departure_time || 'Scheduled',
    arrTime: item.arrTime || item.arrival_time || 'Scheduled',
    durationMin,
    estimatedCostInr: fare,
    runningDays: item.running_days || 'Daily',
    availableClasses: Array.isArray(item.available_classes) && item.available_classes.length
      ? item.available_classes
      : mode === 'rail'
      ? ['SL', '3A', '2A', '1A']
      : ['Standard'],
    isBookableTrain,
    availabilityLabel: item.availability || (isBookableTrain ? 'Available for In-App Rail Booking' : 'External Provider Booking'),
    legs: Array.isArray(item.legs) && item.legs.length > 0
      ? item.legs
      : [
          {
            id: `leg-${idx}-0`,
            mode,
            trainNumber: serviceNum,
            carrier: item.name || item.train_name || `${mode.toUpperCase()} Service`,
            from: { code: srcCode, name: depName, departure: item.depTime || '—' },
            to: { code: dstCode, name: arrName, arrival: item.arrTime || '—' },
            durationMin,
            costInr: fare,
          },
        ],
    raw: item,
  };
}

function ModeIcon({ mode }) {
  if (mode === 'air') return <Plane className="w-4 h-4 text-[#C7AD85]" />;
  if (mode === 'road') return <Bus className="w-4 h-4 text-[#C7AD85]" />;
  if (mode === 'transit') return <Ship className="w-4 h-4 text-[#C7AD85]" />;
  return <Train className="w-4 h-4 text-[#C7AD85]" />;
}

export default function TravelBookingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const todayISO = useMemo(() => getTodayLocalISO(), []);

  const [step, setStep] = useState(() => (Number(searchParams.get('step')) === 2 ? 2 : 1));
  const [origin, setOrigin] = useState(() => searchParams.get('from') || '');
  const [destination, setDestination] = useState(
    () => searchParams.get('to') || searchParams.get('destination') || ''
  );
  const [departureDate, setDepartureDate] = useState(
    () => searchParams.get('date') || addLocalDaysISO(todayISO, 1)
  );
  const [returnDate, setReturnDate] = useState(
    () => searchParams.get('returnDate') || addLocalDaysISO(todayISO, 3)
  );
  const [guests, setGuests] = useState(() =>
    Math.max(1, Number(searchParams.get('guests') || searchParams.get('passengers')) || 2)
  );
  const [childrenCount, setChildrenCount] = useState(0);
  const [roomsCount, setRoomsCount] = useState(1);

  useEffect(() => {
    if (Number(searchParams.get('step')) === 2) {
      setStep(2);
    }
  }, [searchParams]);
  const [budget, setBudget] = useState(0);
  const [hotelCategory, setHotelCategory] = useState('all');

  // Destination & Transport state
  const [destInfo, setDestInfo] = useState(null);
  const [transportRoutes, setTransportRoutes] = useState([]);
  const [transportLoading, setTransportLoading] = useState(false);
  const [transportError, setTransportError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [bookedJourney, setBookedJourney] = useState(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  // Booking lifecycle
  const { isSubmitting, error: bookingError, createBooking } = useBookingLifecycle();

  // Optional AI Itinerary (Gemini) state
  const [aiPreferences, setAiPreferences] = useState(['Heritage', 'Food & Culinary']);
  const [aiItinerary, setAiItinerary] = useState(null);
  const [aiModel, setAiModel] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSkipped, setAiSkipped] = useState(false);
  const [tripSavedMsg, setTripSavedMsg] = useState('');
  const [budgetSuggestions, setBudgetSuggestions] = useState([]);
  const [budgetMeta, setBudgetMeta] = useState({ sampleCount: 0, source: '', modelUsed: '' });
  const [showBudgetSuggestions, setShowBudgetSuggestions] = useState(false);
  const budgetPanelRef = useRef(null);

  useEffect(() => {
    if (!showBudgetSuggestions) return undefined;
    const handlePointerDown = (e) => {
      if (budgetPanelRef.current && !budgetPanelRef.current.contains(e.target)) {
        setShowBudgetSuggestions(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowBudgetSuggestions(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showBudgetSuggestions]);

  const tripDurationDays = useMemo(() => {
    if (!departureDate || !returnDate) return 3;
    const d1 = new Date(departureDate);
    const d2 = new Date(returnDate);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return 3;
    return Math.min(10, Math.max(1, Math.round((d2 - d1) / 86400000) || 1));
  }, [departureDate, returnDate]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await travelApi.getBudgetSuggestions({
          source: origin,
          destination,
          days: tripDurationDays,
          guests,
          departureDate,
        });
        if (cancelled) return;
        const list = Array.isArray(res?.data?.suggestions) ? res.data.suggestions : [];
        setBudgetSuggestions(list);
        setBudgetMeta({
          sampleCount: Number(res?.data?.sampleCount || 0),
          source: res?.data?.source || '',
          modelUsed: res?.data?.modelUsed || '',
        });
      } catch {
        if (!cancelled) setBudgetSuggestions([]);
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [origin, destination, tripDurationDays, guests, departureDate]);

  const fetchDestinationAndRoutes = useCallback(
    async ({ fromCity, toCity, depDate, paxCount, openDestinationRoute = false, queryParamsString = '' }) => {
      const cleanTo = String(toCity || '').trim().replace(/\s*\([A-Z0-9]{2,6}\)\s*$/, '').trim();
      const cleanFrom = String(fromCity || '').trim();
      if (!cleanTo) return;

      setHasSearched(true);
      setTransportLoading(true);
      setTransportError('');
      setTransportRoutes([]);

      // 1. Fetch destination record from backend database
      try {
        const destRes = await api.get('/destinations');
        const list = Array.isArray(destRes?.data?.destinations)
          ? destRes.data.destinations
          : Array.isArray(destRes?.data)
          ? destRes.data
          : [];
        const needle = cleanTo.toLowerCase();
        const matched = list.find(
          (d) =>
            String(d.name || '').toLowerCase() === needle ||
            String(d.name || '').toLowerCase().includes(needle) ||
            needle.includes(String(d.name || '').toLowerCase()) ||
            String(d.state || '').toLowerCase().includes(needle)
        );
        if (openDestinationRoute && matched) {
          setTransportLoading(false);
          navigate(
            `/destinations/${matched.slug || matched.id}${queryParamsString ? `?${queryParamsString}` : ''}`
          );
          return;
        }
        setDestInfo(matched || null);
      } catch {
        setDestInfo(null);
      }

      // 2. Search live transportation from backend if departure city is provided
      if (!cleanFrom) {
        setTransportLoading(false);
        setTransportError('Enter a departure city to search live rail, flight, or bus schedules.');
        return;
      }

      try {
        const res = await travelApi.searchRoutes({
          source: cleanFrom,
          destination: cleanTo,
          departureDate: depDate,
          transportMode: 'all',
          passengers: paxCount,
        });
        const data = res?.data;
        const rawItems = data?.allTransports || [
          ...(data?.trains || []),
          ...(data?.flights || []),
          ...(data?.buses || []),
          ...(data?.ferries || []),
        ];
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          const normalized = rawItems.map((item, idx) =>
            normalizeBackendRoute(
              item,
              idx,
              data.sourceStation || data.source,
              data.destStation || data.destination
            )
          );
          setTransportRoutes(normalized);
        } else {
          setTransportRoutes([]);
          setTransportError(
            `No direct or connecting schedules were returned by the backend for ${cleanFrom} → ${cleanTo} on ${depDate}.`
          );
        }
      } catch (err) {
        setTransportRoutes([]);
        setTransportError(
          err?.response?.data?.message ||
            `Could not find live schedules between ${cleanFrom} and ${cleanTo}.`
        );
      } finally {
        setTransportLoading(false);
      }
    },
    []
  );

  // Auto-run search if URL has destination on initial load
  useEffect(() => {
    const initialTo = searchParams.get('to') || searchParams.get('destination');
    const initialFrom = searchParams.get('from') || '';
    if (initialTo) {
      fetchDestinationAndRoutes({
        fromCity: initialFrom,
        toCity: initialTo,
        depDate: departureDate,
        paxCount: guests,
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleanTo = destination.trim();
    const cleanFrom = origin.trim();
    if (!cleanTo) {
      setTransportError('Please enter a destination city name.');
      return;
    }
    if (cleanFrom && cleanFrom.toLowerCase() === cleanTo.toLowerCase()) {
      setTransportError('Departure city and destination cannot be identical.');
      return;
    }
    if (returnDate && returnDate < departureDate) {
      setTransportError('Return date must be on or after the departure date.');
      return;
    }
    setStep(1);
    setSelectedRoute(null);
    const nextParamsObj = {
      ...(cleanFrom ? { from: cleanFrom } : {}),
      to: cleanTo,
      date: departureDate,
      ...(returnDate ? { returnDate } : {}),
      guests: String(guests),
    };
    setSearchParams(nextParamsObj);
    fetchDestinationAndRoutes({
      fromCity: cleanFrom,
      toCity: cleanTo,
      depDate: departureDate,
      paxCount: guests,
      openDestinationRoute: true,
      queryParamsString: new URLSearchParams(nextParamsObj).toString(),
    });
  };

  const handleSelectAndContinueToHotels = (route) => {
    setSelectedRoute(route);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBookRailRoute = (route) => {
    setSelectedRoute(route);
    setBookingModalOpen(true);
  };

  const handleGenerateGeminiItinerary = async () => {
    if (!destination.trim()) return;
    setAiLoading(true);
    setAiError('');
    setAiSkipped(false);
    try {
      const res = await aiStudioApi.generateGeminiItinerary({
        destination: destInfo?.name || destination.trim(),
        origin: origin.trim(),
        startDate: departureDate,
        endDate: returnDate,
        durationDays: tripDurationDays,
        budget,
        travelers: guests,
        preferences: aiPreferences,
      });
      setAiItinerary(res?.itinerary || null);
      setAiModel(res?.model || 'gemini');
    } catch (err) {
      setAiError(
        err?.response?.data?.message ||
          'Unable to generate AI itinerary. Ensure you are signed in and try again.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveTrip = async () => {
    if (!isAuthenticated || !destination.trim()) return;
    setTripSavedMsg('');
    try {
      const res = await aiStudioApi.saveTrip({
        source: origin.trim() || 'India',
        destination: destInfo?.name || destination.trim(),
        travel_date: departureDate,
        budget: Number(budget) || 0,
        travel_mode: selectedRoute?.mode || 'Multi-Modal',
        predicted_price:
          (selectedRoute?.estimatedCostInr || 0) +
          (aiItinerary?.estimatedTotalActivityCostInr || 0),
        predicted_time: tripDurationDays,
      });
      setTripSavedMsg(res?.message || 'Trip saved to your My Trips dashboard.');
    } catch (err) {
      setAiError(err?.response?.data?.message || 'Could not save trip.');
    }
  };

  const resolvedDestImage = destInfo?.image_url
    ? destInfo.image_url.startsWith('/images/')
      ? destInfo.image_url
      : resolveMediaUrl(destInfo.image_url)
    : '/images/hero-starry-lake.jpg';

  const cleanDestLabel = destInfo?.name || destination.trim() || 'Your Destination';

  return (
    <div className="min-h-screen bg-[#05080D] text-[#F5F2EA] pt-24 sm:pt-28 pb-20 font-sans">
      <Container className="space-y-8">
        {/* Header & Workflow Stepper */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-3">
              <span className="h-px w-6 bg-[#C7AD85]" />
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85]">
                Integrated Travel Booking
              </span>
            </div>
            <h1 className="font-atelier font-normal text-3xl sm:text-5xl text-white leading-[1.08]">
              Search, Book &amp; <span className="italic text-[#C7AD85]">Curate Your Stay.</span>
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {WORKFLOW_STEPS.map((s) => {
              const active = step === s.id;
              const completed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id === 1 || hasSearched || destination.trim()) {
                      setStep(s.id);
                    }
                  }}
                  className={`px-3.5 py-2 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C7AD85] text-[#05080D] border-[#C7AD85] font-semibold'
                      : completed
                      ? 'bg-[#111A14] text-[#91B39A] border-[#4E8B63]/45'
                      : 'bg-[#0B111A] text-[#A4A6AA] border-white/[0.12] hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="p-5 sm:p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <StationAutocompleteInput
              label="Departure City"
              value={origin}
              onChange={setOrigin}
              surface="command"
              includeDestinations
              placeholder="e.g. New Delhi, Mumbai..."
              iconColor="#C7AD85"
            />
          </div>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setOrigin(destination);
                setDestination(origin);
              }}
              aria-label="Swap departure and destination"
              className="w-10 h-11 rounded-md bg-[#060A10] border border-white/[0.14] hover:border-[#C7AD85] flex items-center justify-center text-[#B8BEC7] hover:text-white cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="md:col-span-3">
            <StationAutocompleteInput
              label="Destination City"
              value={destination}
              onChange={setDestination}
              surface="command"
              includeDestinations
              placeholder="e.g. Jaipur, Varanasi, Goa..."
              iconColor="#C7AD85"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#B8BEC7] mb-1.5">
              Check-in / Departure
            </label>
            <input
              type="date"
              min={todayISO}
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="aveora-date-input w-full h-11 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#B8BEC7] mb-1.5">
              Return / Check-out
            </label>
            <input
              type="date"
              min={departureDate || todayISO}
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="aveora-date-input w-full h-11 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-white"
            />
          </div>

          <div className="md:col-span-1">
            <button
              type="submit"
              disabled={transportLoading}
              className="w-full h-11 rounded-md bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] cursor-pointer disabled:opacity-60"
            >
              {transportLoading ? '...' : 'Search'}
            </button>
          </div>

          <div ref={budgetPanelRef} className="md:col-span-12 pt-2 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#B8BEC7]">
              <label className="inline-flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Guests:</span>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value) || 1)}
                  className="bg-[#060A10] border border-white/[0.14] rounded px-2 py-1 text-xs text-white"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <div className="inline-flex items-center gap-2">
                <Wallet className="w-3.5 h-3.5 text-[#C7AD85]" />
                <label htmlFor="trip-budget-input" className="cursor-pointer">
                  Trip Budget (₹):
                </label>
                <div className="inline-flex items-center gap-1.5">
                  <input
                    id="trip-budget-input"
                    type="number"
                    min={0}
                    step={500}
                    placeholder="0"
                    value={budget}
                    onFocus={() => setShowBudgetSuggestions(true)}
                    onClick={() => setShowBudgetSuggestions(true)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setBudget('');
                        return;
                      }
                      const num = Number(raw);
                      if (!Number.isNaN(num) && num >= 0) {
                        setBudget(num);
                      }
                    }}
                    onBlur={() => {
                      if (budget === '' || budget === null || budget === undefined) {
                        setBudget(0);
                      }
                    }}
                    className="w-28 bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none rounded px-2.5 py-1 text-xs font-mono text-white"
                  />
                  {budgetSuggestions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowBudgetSuggestions((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                        showBudgetSuggestions
                          ? 'bg-[#C7AD85]/15 border-[#C7AD85] text-[#C7AD85]'
                          : 'bg-[#060A10] border-white/[0.14] hover:border-[#C7AD85]/60 text-[#C7AD85]/90'
                      }`}
                      title="Toggle ML Price Prediction"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>ML</span>
                    </button>
                  )}
                </div>
              </div>
              <label className="inline-flex items-center gap-2">
                <Bed className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Stay Preference:</span>
                <select
                  value={hotelCategory}
                  onChange={(e) => setHotelCategory(e.target.value)}
                  className="bg-[#060A10] border border-white/[0.14] rounded px-2 py-1 text-xs text-white"
                >
                  <option value="all">All Stays</option>
                  <option value="luxury">3–5 Star Hotels</option>
                  <option value="homestay">Homestays &amp; Resorts</option>
                  <option value="budget">Budget</option>
                  <option value="hostel">Hostels &amp; Dorms</option>
                </select>
              </label>
            </div>

            {showBudgetSuggestions && budgetSuggestions.length > 0 && (
              <div className="rounded-lg bg-[#060A10] border border-[#C7AD85]/35 p-3.5 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ML Price Prediction</span>
                    </span>
                    <span className="text-[11px] text-[#8E959F]">
                      &bull; {tripDurationDays}-day estimate
                      {budgetMeta.sampleCount > 0 ? ` (${budgetMeta.sampleCount} past records)` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {budgetMeta.modelUsed && (
                      <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[10px] font-mono text-[#9CA3AF]">
                        {budgetMeta.modelUsed}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowBudgetSuggestions(false)}
                      className="p-1 rounded text-[#8E959F] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                      aria-label="Close ML price predictions"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {budgetSuggestions.map((s) => {
                    const active = Number(budget) === Number(s.amount);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setBudget(s.amount);
                          if (s.guests) setGuests(s.guests);
                          setShowBudgetSuggestions(false);
                        }}
                        className={`text-left rounded-md px-3.5 py-2.5 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#C7AD85]/15 border-[#C7AD85] text-white'
                            : 'bg-[#0B111A] border-white/[0.1] hover:border-[#C7AD85]/60 text-[#E5E7EB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-white">{s.label}</span>
                          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#C7AD85]">
                            {s.guests} {s.guests === 1 ? 'Guest' : 'Guests'}
                          </span>
                        </div>
                        <div className="mt-1 text-base font-mono font-semibold text-[#C7AD85]">
                          ₹{Number(s.amount).toLocaleString('en-IN')}
                        </div>
                        {s.note && (
                          <div className="mt-0.5 text-[11px] text-[#8E959F] truncate" title={s.note}>
                            {s.note}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </form>

        {/* STEP 1: DESTINATION & TRANSPORTATION */}
        {step === 1 && (
          <div className="space-y-8">
            {destInfo && (
              <section className="rounded-xl bg-[#0B111A] border border-white/[0.12] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-4 relative min-h-[220px] bg-[#060A10]">
                  <img
                    src={resolvedDestImage}
                    alt={destInfo.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="lg:col-span-8 p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                      <MapPin className="w-3.5 h-3.5" />
                      {destInfo.state}, {destInfo.country}
                    </span>
                    {destInfo.best_time_to_visit && (
                      <span className="text-[11px] font-mono text-[#B8BEC7]">
                        Best Time: {destInfo.best_time_to_visit}
                      </span>
                    )}
                  </div>
                  <h2 className="font-atelier text-3xl text-white">{destInfo.name}</h2>
                  <p className="text-sm text-[#B8BEC7] font-light leading-relaxed">
                    {destInfo.description}
                  </p>
                  {Array.isArray(destInfo.attractions) && destInfo.attractions.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {destInfo.attractions.slice(0, 5).map((attr) => (
                        <span
                          key={attr}
                          className="px-2.5 py-1 rounded bg-[#060A10] border border-white/[0.1] text-xs text-[#F5F2EA]"
                        >
                          {attr}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-atelier text-2xl sm:text-3xl text-white">
                    Available Transportation
                  </h2>
                  <p className="text-xs text-[#A4A6AA]">
                    Live rail, flight, and transit schedules from the Aveora backend.
                  </p>
                </div>
                {destination.trim() && (
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2 rounded-full border border-[#C7AD85]/50 text-[11px] font-mono uppercase tracking-[0.16em] text-[#C7AD85] hover:bg-[#C7AD85]/10 cursor-pointer"
                  >
                    Skip Transport to Hotels &rarr;
                  </button>
                )}
              </div>

              <TransportSearchExperience
                defaultOrigin={source || 'Delhi'}
                defaultDestination={destination || 'Manali'}
                defaultDate={departureDate}
                defaultPassengers={passengers}
              />

              {transportLoading ? (
                <div className="p-10 rounded-xl bg-[#0B111A] border border-white/[0.1] flex items-center justify-center gap-3 text-sm text-[#B8BEC7]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#C7AD85]" />
                  <span>Searching live transportation schedules...</span>
                </div>
              ) : (
                <>
                  {transportError && (
                    <div className="p-4 rounded-xl bg-[#140B0D] border border-[#C81E32]/40 text-xs text-[#FCA5A5] flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="space-y-2">
                        <p>{transportError}</p>
                        {destination.trim() && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <a
                              href="https://www.irctc.co.in/nget/train-search"
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0B111A] border border-white/15 text-[#F5F2EA] hover:border-[#C7AD85]"
                            >
                              <span>Book Rail on IRCTC</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <a
                              href={`https://www.skyscanner.co.in/transport/flights-to/?q=${encodeURIComponent(destination.trim())}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0B111A] border border-white/15 text-[#F5F2EA] hover:border-[#C7AD85]"
                            >
                              <span>Search Flights Externally</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <a
                              href="https://www.redbus.in/"
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0B111A] border border-white/15 text-[#F5F2EA] hover:border-[#C7AD85]"
                            >
                              <span>Search Buses on RedBus</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {transportRoutes.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {transportRoutes.map((rt) => (
                        <article
                          key={rt.id}
                          className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] hover:border-[#C7AD85]/55 flex flex-col justify-between gap-4 transition-colors"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2 text-xs font-mono uppercase text-[#C7AD85]">
                                <ModeIcon mode={rt.mode} />
                                <span>
                                  {rt.carrier} {rt.serviceNumber ? `(#${rt.serviceNumber})` : ''}
                                </span>
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#060A10] border border-white/10 text-[#91B39A]">
                                {rt.availabilityLabel}
                              </span>
                            </div>

                            <h3 className="font-atelier text-2xl text-white">{rt.name}</h3>

                            <div className="grid grid-cols-3 gap-2 text-xs font-mono text-[#B8BEC7] pt-1">
                              <div>
                                <span className="block text-[9.5px] text-[#858D99]">DEPARTURE</span>
                                <span className="text-white">{rt.depTime}</span>
                              </div>
                              <div>
                                <span className="block text-[9.5px] text-[#858D99]">DURATION</span>
                                <span className="text-white">{formatDurationMinutes(rt.durationMin)}</span>
                              </div>
                              <div>
                                <span className="block text-[9.5px] text-[#858D99]">ARRIVAL</span>
                                <span className="text-white">{rt.arrTime}</span>
                              </div>
                            </div>

                            <p className="text-[11px] font-mono text-[#858D99]">
                              Schedule: {rt.runningDays} &bull;{' '}
                              {rt.estimatedCostInr > 0
                                ? `Est. ₹${rt.estimatedCostInr.toLocaleString('en-IN')}`
                                : 'Fare at provider'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.08]">
                            {rt.isBookableTrain ? (
                              <button
                                type="button"
                                onClick={() => handleBookRailRoute(rt)}
                                className="flex-1 py-2.5 px-4 rounded-lg bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.16em] cursor-pointer"
                              >
                                Book Rail &amp; Continue
                              </button>
                            ) : (
                              <a
                                href={
                                  rt.mode === 'air'
                                    ? 'https://www.skyscanner.co.in/'
                                    : rt.mode === 'road'
                                    ? 'https://www.redbus.in/'
                                    : 'https://www.irctc.co.in/'
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="flex-1 py-2.5 px-4 rounded-lg bg-[#191E24] border border-[#C7AD85]/45 text-[#F5F2EA] text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-1.5"
                              >
                                <span>Book Externally</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() => handleSelectAndContinueToHotels(rt)}
                              className="py-2.5 px-4 rounded-lg bg-[#060A10] hover:border-[#C7AD85] border border-white/[0.14] text-[#C7AD85] text-[10.5px] font-mono uppercase tracking-[0.14em] cursor-pointer"
                            >
                              Select &rarr; Hotels
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}

        {/* STEP 2: HOTEL RECOMMENDATIONS */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#0B111A] border border-white/[0.12]">
              <div className="text-xs text-[#B8BEC7] space-y-0.5">
                <p className="text-white font-medium">
                  Stays in {cleanDestLabel} ({departureDate} &rarr; {returnDate}) &bull; {guests} Guest(s)
                </p>
                {bookedJourney && (
                  <p className="text-[#91B39A] font-mono">
                    Transport Confirmed: {bookedJourney.booking_reference}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-3.5 py-2 rounded-lg border border-white/[0.14] text-xs text-[#B8BEC7] hover:text-white cursor-pointer"
                >
                  &larr; Change Transport
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-4 py-2 rounded-lg bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Continue to AI Itinerary</span>
                </button>
              </div>
            </div>

            <HotelDiscoveryView
              destinationName={cleanDestLabel}
              stayHubCity={cleanDestLabel}
              destinationImage={destInfo?.imageUrl || ''}
              checkInDate={departureDate}
              setCheckInDate={setDepartureDate}
              checkOutDate={returnDate}
              setCheckOutDate={setReturnDate}
              adults={guests}
              setAdults={setGuests}
              childrenCount={childrenCount}
              setChildrenCount={setChildrenCount}
              roomsCount={roomsCount}
              setRoomsCount={setRoomsCount}
              todayISO={todayISO}
              onProceedToSummary={() => setStep(3)}
              onSwitchToHostels={() =>
                navigate(
                  `/destinations/${encodeURIComponent(cleanDestLabel.toLowerCase().replace(/\s+/g, '-'))}?tab=hostels`
                )
              }
            />
          </div>
        )}

        {/* STEP 3: OPTIONAL AI TRIP PLANNER (GEMINI) */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Optional Gemini AI Trip Planner
                  </span>
                  <h2 className="font-atelier text-3xl text-white">
                    Curated Itinerary for <span className="italic text-[#C7AD85]">{cleanDestLabel}</span>
                  </h2>
                  <p className="text-xs text-[#A4A6AA]">
                    {tripDurationDays} day(s) &bull; {guests} guest(s) &bull; Budget ₹{Number(budget).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiSkipped(true)}
                    className="px-4 py-2 rounded-lg border border-white/[0.14] text-xs text-[#B8BEC7] hover:text-white cursor-pointer"
                  >
                    Skip AI Itinerary
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateGeminiItinerary}
                    disabled={aiLoading}
                    className="px-5 py-2.5 rounded-lg bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{aiLoading ? 'Generating...' : 'Generate AI Itinerary'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {AI_PREFERENCE_OPTIONS.map((pref) => {
                  const active = aiPreferences.includes(pref);
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() =>
                        setAiPreferences((prev) =>
                          prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
                        )
                      }
                      className={`px-3 py-1 rounded-full text-[11px] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#C7AD85] text-[#05080D] border-[#C7AD85] font-semibold'
                          : 'bg-[#060A10] text-[#A4A6AA] border-white/[0.12] hover:text-white'
                      }`}
                    >
                      {pref}
                    </button>
                  );
                })}
              </div>

              {!isAuthenticated && (
                <p className="text-xs text-[#C7AD85]">
                  <Link to="/login" className="underline">
                    Sign in
                  </Link>{' '}
                  to generate and save personalized Gemini AI itineraries.
                </p>
              )}

              {aiError && (
                <div className="p-3 rounded bg-[#140B0D] border border-[#C81E32]/40 text-xs text-[#FCA5A5]">
                  {aiError}
                </div>
              )}

              {aiSkipped && !aiItinerary && (
                <div className="p-5 rounded-lg bg-[#060A10] border border-white/[0.1] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#91B39A]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>AI itinerary skipped. Your transport and stay selections are ready.</span>
                  </div>
                  <Link
                    to="/dashboard/trips"
                    className="text-xs font-mono text-[#C7AD85] hover:underline"
                  >
                    View My Trips &rarr;
                  </Link>
                </div>
              )}
            </div>

            {aiItinerary && (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-[#0B111A] border border-white/[0.12]">
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85]">Best Season</span>
                    <p className="text-sm text-white mt-1">{aiItinerary.bestSeason}</p>
                    <p className="text-xs text-[#A4A6AA] mt-1">{aiItinerary.weatherConsiderations}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B111A] border border-white/[0.12]">
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85]">
                      Est. Activity Expenses
                    </span>
                    <p className="font-atelier text-3xl text-white mt-1">
                      ₹{Number(aiItinerary.estimatedTotalActivityCostInr || 0).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] font-mono text-[#858D99] mt-1">Model: {aiModel}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B111A] border border-white/[0.12] flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[#C7AD85]">Save Dossier</span>
                      <p className="text-xs text-[#A4A6AA] mt-1">
                        Archive this {tripDurationDays}-day plan in your Aveora account.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveTrip}
                      className="mt-3 py-2 px-4 rounded-lg bg-[#191E24] border border-[#C7AD85]/45 text-xs text-[#F5F2EA] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>Save Trip</span>
                    </button>
                    {tripSavedMsg && <p className="text-[11px] text-[#91B39A] mt-2">{tripSavedMsg}</p>}
                  </div>
                </div>

                {/* Day-wise Itinerary */}
                <div className="space-y-4">
                  {aiItinerary.days.map((day) => (
                    <div
                      key={day.day}
                      className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-3"
                    >
                      <h3 className="font-atelier text-2xl text-white">
                        Day {day.day}: <span className="text-[#C7AD85]">{day.title}</span>
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {day.activities.map((act, i) => (
                          <div
                            key={`${day.day}-${i}`}
                            className="p-3.5 rounded-lg bg-[#060A10] border border-white/[0.08] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#C7AD85]">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {act.timeSlot}
                              </span>
                              <span>
                                {act.category} &bull; ₹{Number(act.estimatedCostInr || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-white">{act.title}</p>
                            <p className="text-xs text-[#A4A6AA] leading-relaxed">{act.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Food, Culture & Tips */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-2">
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85] inline-flex items-center gap-1.5">
                      <Utensils className="w-3.5 h-3.5" /> Local Food Experiences
                    </span>
                    <ul className="space-y-1.5 text-xs text-[#B8BEC7]">
                      {aiItinerary.localFoodExperiences.map((item) => (
                        <li key={item}>&bull; {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-2">
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85] inline-flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5" /> Cultural Experiences
                    </span>
                    <ul className="space-y-1.5 text-xs text-[#B8BEC7]">
                      {aiItinerary.culturalExperiences.map((item) => (
                        <li key={item}>&bull; {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-2">
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85] inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Travel Tips
                    </span>
                    <ul className="space-y-1.5 text-xs text-[#B8BEC7]">
                      {aiItinerary.travelTips.map((item) => (
                        <li key={item}>&bull; {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Container>

      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        route={selectedRoute}
        journeyDate={departureDate}
        defaultPassengers={guests}
        stayDestinationName={cleanDestLabel}
        onContinueToStayBooking={() => {
          setBookingModalOpen(false);
          setStep(2);
        }}
        isSubmitting={isSubmitting}
        error={bookingError}
        onSubmitBooking={createBooking}
        onBookingCompleted={(bk) => {
          setBookedJourney(bk);
          setBookingModalOpen(false);
          setStep(2);
        }}
      />
    </div>
  );
}
