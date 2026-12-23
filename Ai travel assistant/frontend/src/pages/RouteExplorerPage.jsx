import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpDown,
  Bus,
  Check,
  Clock,
  Compass,
  LayoutGrid,
  Loader2,
  MapPin,
  Plane,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Ship,
  Sparkles,
  Ticket,
  Train,
  Users,
} from 'lucide-react';
import Container from '../components/ui/Container';
import StationAutocompleteInput from '../components/search/StationAutocompleteInput';
import GlobeCanvas from '../components/explorer/GlobeCanvas';
import LiveTrainTrackerModal from '../components/intelligence/LiveTrainTrackerModal';
import BookingModal from '../components/booking/BookingModal';
import BookingTrackerPanel from '../components/booking/BookingTrackerPanel';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useAuth } from '../context/AuthContext';
import { aiApi, travelApi } from '../services/api';
import { aiStudioApi } from '../services/api/aiStudioApi';
import { CAMERA_PRESETS, formatDuration } from '../data/routeExplorerData';

const TRANSPORT_DISCOVERY_CARDS = [
  {
    id: 'rail',
    name: 'Rail Corridors',
    description: 'Verified express, Rajdhani, Shatabdi & Vande Bharat intercity rail.',
    icon: Train,
  },
  {
    id: 'air',
    name: 'Air Links',
    description: 'Regional and trunk domestic flights for rapid long-haul crossings.',
    icon: Plane,
  },
  {
    id: 'road',
    name: 'Road & Coach',
    description: 'Mountain coaches, Volvo sleepers & highway connectors into hill hubs.',
    icon: Bus,
  },
  {
    id: 'transit',
    name: 'Local & Ferry',
    description: 'Island catamarans, metro links & last-mile harbor transfers.',
    icon: Ship,
  },
];

const AI_PREFERENCES = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'cheapest', label: 'Lowest Cost' },
  { id: 'fastest', label: 'Shortest Time' },
  { id: 'comfort', label: 'Fewest Transfers' },
];

const MODE_ICON_MAP = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Redesigned Aveora Route Explorer:
 * Editorial Travel Discovery & Multimodal Cartography Platform.
 */
export default function RouteExplorerPage() {
  const [searchParams] = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();
  const { isAuthenticated } = useAuth();

  const initialCorridor = searchParams.get('corridor');
  const initialFrom = searchParams.get('from') || '';
  const initialTo = searchParams.get('to') || '';
  const initialDate = searchParams.get('date') || undefined;
  const initialPassengers = searchParams.get('passengers') || 1;

  const {
    routes,
    activeRoute,
    activeLegIndex,
    setActiveLegIndex,
    selectedWaypoint,
    setSelectedWaypoint,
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
    searchMessage,
    searchError,
    hasSearched,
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

  const [corridors, setCorridors] = useState([]);
  const [activePreset, setActivePreset] = useState('india-hub');
  const [comparedIds, setComparedIds] = useState([]);
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingClass, setBookingClass] = useState('3A');
  const [trackerOpen, setTrackerOpen] = useState(false);

  // Inline AI Travel Recommendations state
  const [aiPreference, setAiPreference] = useState('balanced');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiMlSignal, setAiMlSignal] = useState(null);

  const todayISO = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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

  const toggleCompareRoute = useCallback((routeId) => {
    setComparedIds((prev) => {
      if (prev.includes(routeId)) return prev.filter((id) => id !== routeId);
      if (prev.length >= 4) return [...prev.slice(1), routeId];
      return [...prev, routeId];
    });
  }, []);

  const comparedRoutes = useMemo(() => {
    const picked = routes.filter((r) => comparedIds.includes(r.id));
    if (picked.length > 0) return picked.slice(0, 4);
    return routes.slice(0, 3);
  }, [routes, comparedIds]);

  const bestComparison = useMemo(() => {
    if (comparedRoutes.length === 0) return {};
    return {
      minFare: Math.min(...comparedRoutes.map((r) => Number(r.estimatedCostInr || Infinity))),
      minDuration: Math.min(...comparedRoutes.map((r) => Number(r.totalDurationMin || Infinity))),
      minTransfers: Math.min(
        ...comparedRoutes.map((r) => Number(r.transfersCount ?? Math.max(0, r.legs.length - 1)))
      ),
    };
  }, [comparedRoutes]);

  const runAiRecommendations = useCallback(
    async (pref = aiPreference) => {
      if (!originQuery.trim() || !destinationQuery.trim()) {
        setAiError('Search an origin and destination above to generate AI route recommendations.');
        return;
      }

      setAiLoading(true);
      setAiError('');
      setAiSummary('');
      setAiMlSignal(null);

      const digest = routes.slice(0, 6).map((r) => ({
        provider: r.provider,
        mode: r.mode,
        duration: formatDuration(r.totalDurationMin),
        fareInr: r.estimatedCostInr,
        transfers: r.transfersCount ?? Math.max(0, r.legs.length - 1),
        dep: r.departureTime,
        arr: r.arrivalTime,
      }));

      const prompt = [
        `Compare travel options from ${originQuery} to ${destinationQuery} on ${departureDate} for preference "${pref}".`,
        digest.length > 0
          ? `Verified provider options: ${JSON.stringify(digest)}.`
          : 'No direct verified schedules were returned for this query.',
        'Provide: 1) Recommended transport option and why; 2) Cost vs travel-time trade-offs; 3) Practical transfer or multimodal combination tips. Do NOT invent ticket prices or live seat availability.',
      ].join('\n');

      try {
        const calls = [aiStudioApi.sendChatMessage(prompt)];
        if (isAuthenticated) {
          calls.push(
            aiApi.recommendRoute({
              source: originQuery,
              destination: destinationQuery,
              preference: pref,
            })
          );
        }

        const [chatRes, mlRes] = await Promise.allSettled(calls);
        if (chatRes.status === 'fulfilled') {
          setAiSummary(chatRes.value?.response || chatRes.value?.reply || '');
        }
        if (mlRes && mlRes.status === 'fulfilled') {
          setAiMlSignal(mlRes.value?.data || null);
        }
        if (chatRes.status === 'rejected' && (!mlRes || mlRes.status === 'rejected')) {
          setAiError('Unable to reach Aveora AI services right now.');
        }
      } catch {
        setAiError('Unable to generate AI recommendations.');
      } finally {
        setAiLoading(false);
      }
    },
    [originQuery, destinationQuery, departureDate, routes, aiPreference, isAuthenticated]
  );

  const handleOpenLiveTrack = (trainNum) => {
    const num = trainNum || activeRoute?.serviceNumber || '';
    setTrackedTrainNum(num);
    setLiveModalOpen(true);
    if (num && num !== 'SVC') {
      fetchLiveTrainTracking(num);
    }
  };

  const handleOpenBooking = (route, travelClass = '3A') => {
    if (route?.id && activeRoute?.id !== route.id) {
      selectRoute(route.id);
    }
    setBookingError('');
    setBookingClass(travelClass);
    setBookingModalOpen(true);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    searchMultiModalRoutes();
    window.setTimeout(() => {
      document.getElementById('journey-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  return (
    <main className="min-h-screen bg-[#070B0E] text-[#F1F3ED] pt-24 sm:pt-28 pb-24 font-sans selection:bg-[#C7AD85]/30 selection:text-white">
      {/* 1. EDITORIAL HERO + INTEGRATED SEARCH + IMMERSIVE 3D GLOBE */}
      <section className="border-b border-white/[0.08] pb-14 lg:pb-20">
        <Container>
          {/* Subtle Top Utility Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-8 mb-8 border-b border-white/[0.08]">
            <div className="inline-flex items-center gap-2.5 text-[10.5px] uppercase tracking-[0.28em] text-[#C7AD85]">
              <Compass className="w-3.5 h-3.5" />
              <span>Aveora Route Atlas</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => document.getElementById('comparison-workspace')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-3.5 py-1.5 rounded-[2px] border border-white/15 hover:border-[#C7AD85]/60 text-[10.5px] uppercase tracking-[0.16em] text-[#D5DBE3] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Compare ({comparedRoutes.length})</span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById('ai-recommendations')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-3.5 py-1.5 rounded-[2px] border border-white/15 hover:border-[#C7AD85]/60 text-[10.5px] uppercase tracking-[0.16em] text-[#D5DBE3] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>AI Insights</span>
              </button>

              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                className="px-3.5 py-1.5 rounded-[2px] bg-[#111A14] border border-[#C7AD85]/35 hover:border-[#C7AD85] text-[10.5px] uppercase tracking-[0.16em] text-[#F1F3ED] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Ticket className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>My Bookings ({bookings.length})</span>
              </button>
            </div>
          </div>

          {/* Asymmetric 2-Column Editorial Hero */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left: Editorial Headline + Integrated Journey Search */}
            <div className="lg:col-span-6 space-y-8">
              <div className="space-y-4">
                <h1 className="font-atelier font-normal text-4xl sm:text-5xl xl:text-[62px] text-white tracking-[-0.015em] leading-[1.06]">
                  Discover your <span className="italic text-[#C7AD85]">next journey.</span>
                </h1>
                <p className="text-sm sm:text-base text-[#B8BEC7] font-light max-w-xl leading-relaxed">
                  Explore destinations, compare journeys and experience smarter travel with Aveora.
                </p>
              </div>

              {/* Integrated Search Surface */}
              <form
                onSubmit={handleSearchSubmit}
                className="p-5 sm:p-6 rounded-[4px] bg-[#0B120E] border border-white/[0.12] space-y-4"
              >
                <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5">
                      Origin
                    </label>
                    <StationAutocompleteInput
                      value={originQuery}
                      onChange={setOriginQuery}
                      placeholder="New Delhi (NDLS)"
                      iconColor="#91B39A"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5">
                      Destination
                    </label>
                    <StationAutocompleteInput
                      value={destinationQuery}
                      onChange={setDestinationQuery}
                      placeholder="Srinagar, Udaipur, Mumbai..."
                      iconColor="#C7AD85"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setOriginQuery(destinationQuery);
                      setDestinationQuery(originQuery);
                    }}
                    title="Swap origin and destination"
                    aria-label="Swap origin and destination"
                    className="hidden sm:flex absolute left-1/2 top-[38px] -translate-x-1/2 z-20 w-8 h-8 rounded-full bg-[#0E1712] border border-[#C7AD85]/45 hover:border-[#C7AD85] items-center justify-center text-[#C7AD85] hover:text-white shadow-md transition-colors cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5">
                      Travel Date
                    </label>
                    <input
                      type="date"
                      min={todayISO}
                      value={departureDate || ''}
                      onChange={(e) => setDepartureDate(e.target.value)}
                      className="w-full h-11 px-3 rounded-[2px] bg-[#070B0E] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-white [color-scheme:dark]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5">
                      Passengers
                    </label>
                    <div className="relative">
                      <Users className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={passengers}
                        onChange={(e) => setPassengers(Number(e.target.value) || 1)}
                        className="w-full h-11 pl-9 pr-3 rounded-[2px] bg-[#070B0E] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-white cursor-pointer"
                      >
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n} className="bg-[#0B120E]">
                            {n} {n === 1 ? 'Traveler' : 'Travelers'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 min-w-[200px] h-11 px-6 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] disabled:opacity-50 text-[#070B0E] text-[11px] font-semibold uppercase tracking-[0.22em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    <span>{isLoading ? 'Searching Schedules...' : 'Explore Journeys'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetFilters();
                      setComparedIds([]);
                      setAiSummary('');
                      setAiMlSignal(null);
                    }}
                    className="h-11 px-4 rounded-[2px] border border-white/[0.14] hover:border-[#C7AD85]/60 text-[10.5px] uppercase tracking-[0.18em] text-[#B8BEC7] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                {searchError && (
                  <p className="text-xs font-mono text-red-300">{searchError}</p>
                )}
                {searchMessage && !searchError && (
                  <p className="text-xs font-mono text-[#91B39A]">{searchMessage}</p>
                )}

                {corridors.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[#8E9B90]">
                      Popular Corridors:
                    </span>
                    {corridors.map((c, idx) => {
                      const fromLabel = c.source_city || c.source_station_name || c.source || c.from;
                      const toLabel = c.destination_city || c.destination_station_name || c.destination || c.to;
                      if (!fromLabel || !toLabel) return null;
                      return (
                        <button
                          key={`${fromLabel}-${toLabel}-${idx}`}
                          type="button"
                          onClick={() => {
                            setOriginQuery(fromLabel);
                            setDestinationQuery(toLabel);
                            searchMultiModalRoutes({ origin: fromLabel, destination: toLabel });
                          }}
                          className="px-2.5 py-1 rounded-[2px] bg-[#070B0E] hover:bg-[#142219] border border-white/[0.1] hover:border-[#C7AD85]/50 text-[11px] font-mono text-[#D5DBE3] transition-colors cursor-pointer"
                        >
                          {fromLabel} &rarr; {toLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </form>
            </div>

            {/* Right: Balanced Interactive 3D Earth Centerpiece */}
            <div className="lg:col-span-6">
              <div className="relative rounded-[4px] border border-[#C7AD85]/20 bg-[#080C0A] overflow-hidden">
                <div className="h-[360px] sm:h-[460px] lg:h-[560px] w-full">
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

                {/* Subtle Bottom Globe Controls */}
                <div className="px-4 py-3 bg-[#080C0A]/90 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAMERA_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setActivePreset(preset.id);
                          focusPreset(preset.id);
                        }}
                        className={`px-2.5 py-1 rounded-[2px] text-[10px] font-mono uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                          activePreset === preset.id
                            ? 'bg-[#142219] border-[#C7AD85]/60 text-[#C7AD85]'
                            : 'border-white/10 text-[#8E9B90] hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="text-[10.5px] font-mono text-[#8E9B90]">
                    {selectedWaypoint ? (
                      <span className="text-[#C7AD85]">
                        Selected: {selectedWaypoint.name} ({selectedWaypoint.code})
                      </span>
                    ) : activeRoute ? (
                      <span className="text-[#91B39A]">
                        Showing: {activeRoute.origin?.code} &rarr; {activeRoute.destination?.code}
                      </span>
                    ) : (
                      <span>Drag to orbit &bull; Scroll to zoom</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. TRANSPORT DISCOVERY CARDS */}
      <section className="py-14 sm:py-16 border-b border-white/[0.08] bg-[#090F0C]">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] block mb-2">
                Multimodal Disciplines
              </span>
              <h2 className="font-atelier text-3xl sm:text-4xl text-white font-normal">
                Choose How You <span className="italic text-[#C7AD85]">Traverse.</span>
              </h2>
            </div>
            <p className="text-xs font-mono text-[#8E9B90]">
              Select one or multiple transport modes ({activeModes.length} active)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TRANSPORT_DISCOVERY_CARDS.map((card) => {
              const Icon = card.icon;
              const isSelected = activeModes.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => toggleMode(card.id)}
                  aria-pressed={isSelected}
                  className={`text-left p-5 rounded-[4px] border transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] ${
                    isSelected
                      ? 'bg-[#101A14] border-[#C7AD85]/70'
                      : 'bg-[#070B0E] border-white/[0.1] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={`w-10 h-10 rounded-[2px] border flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#C7AD85]/15 border-[#C7AD85]/50 text-[#C7AD85]'
                          : 'bg-[#0B120E] border-white/10 text-[#8E9B90]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[10px] font-mono uppercase tracking-[0.16em] ${
                        isSelected ? 'text-[#C7AD85]' : 'text-[#8E9B90]'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Off'}
                    </span>
                  </div>
                  <h3 className="font-atelier text-xl text-white mb-1.5">{card.name}</h3>
                  <p className="text-xs text-[#A4ADA4] font-light leading-relaxed">
                    {card.description}
                  </p>
                </button>
              );
            })}
          </div>
        </Container>
      </section>

      {/* 3. HORIZONTAL JOURNEY RESULTS */}
      <section id="journey-results" className="py-16 sm:py-20 border-b border-white/[0.08]">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] block mb-2">
                Verified Schedules
              </span>
              <h2 className="font-atelier text-3xl sm:text-4xl text-white font-normal">
                Available <span className="italic text-[#C7AD85]">Journeys.</span>
              </h2>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#C7AD85]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort journey results"
                className="h-9 px-3 rounded-[2px] bg-[#0B120E] border border-white/[0.14] text-[#F1F3ED] focus:border-[#C7AD85] focus:outline-none cursor-pointer"
              >
                <option value="recommended">Recommended</option>
                <option value="cheapest">Lowest Price</option>
                <option value="fastest">Shortest Duration</option>
                <option value="fewest_transfers">Fewest Transfers</option>
              </select>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-[4px] bg-[#0B120E] border border-white/[0.08] animate-pulse"
                />
              ))}
            </div>
          ) : routes.length === 0 ? (
            <div className="p-10 rounded-[4px] bg-[#0B120E] border border-white/[0.1] text-center space-y-3">
              <MapPin className="w-6 h-6 text-[#C7AD85] mx-auto opacity-80" />
              <h3 className="font-atelier text-2xl text-white">
                {hasSearched ? 'No Schedules Found' : 'Ready to Explore Routes'}
              </h3>
              <p className="text-xs sm:text-sm text-[#A4ADA4] max-w-lg mx-auto">
                {hasSearched
                  ? 'No direct or connecting services matched your current filters. Try another date, enable more transport modes, or test a popular corridor above.'
                  : 'Enter your origin and destination in the hero search above to view verified schedules on the 3D globe.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {routes.map((route) => {
                const isSelected = activeRoute?.id === route.id;
                const isCompared = comparedIds.includes(route.id);
                const transfers = route.transfersCount ?? Math.max(0, route.legs.length - 1);
                const ModeIcon = MODE_ICON_MAP[route.mode] || Train;

                return (
                  <article
                    key={route.id}
                    className={`p-5 sm:p-6 rounded-[4px] border transition-colors ${
                      isSelected
                        ? 'bg-[#101A14] border-[#C7AD85]/70'
                        : 'bg-[#0B120E] border-white/[0.1] hover:border-white/25'
                    }`}
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                      {/* Provider & Mode */}
                      <div className="lg:col-span-4 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[2px] bg-[#070B0E] border border-[#C7AD85]/35 text-[10px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                            <ModeIcon className="w-3 h-3" />
                            <span>{route.badge}</span>
                          </span>
                          <span className="text-[10.5px] font-mono text-[#91B39A]">
                            {route.availability || 'Available'}
                          </span>
                        </div>
                        <h3 className="font-atelier text-2xl text-white font-normal">
                          {route.provider || route.name}
                        </h3>
                        <p className="text-xs font-mono text-[#8E9B90]">
                          {route.serviceNumber !== 'SVC' ? `#${route.serviceNumber} • ` : ''}
                          {route.bookingStatus || 'Scheduled'}
                        </p>
                      </div>

                      {/* Schedule Timeline */}
                      <div className="lg:col-span-4 flex items-center justify-between gap-3 border-y lg:border-y-0 lg:border-x border-white/[0.08] py-3 lg:py-0 lg:px-6">
                        <div>
                          <span className="text-lg font-mono text-white block">
                            {route.departureTime || '—'}
                          </span>
                          <span className="text-xs text-[#8E9B90]">{route.origin?.code}</span>
                        </div>

                        <div className="flex-1 text-center px-2">
                          <span className="text-[11px] font-mono text-[#C7AD85] block">
                            {formatDuration(route.totalDurationMin)}
                          </span>
                          <div className="h-px bg-white/15 my-1.5 relative">
                            <span className="absolute left-1/2 -translate-x-1/2 -top-1 w-2 h-2 rounded-full bg-[#C7AD85]" />
                          </div>
                          <span className="text-[10px] font-mono text-[#8E9B90]">
                            {transfers === 0 ? 'Direct' : `${transfers} Transfer(s)`} &bull; {route.totalDistanceKm} km
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-lg font-mono text-white block">
                            {route.arrivalTime || '—'}
                          </span>
                          <span className="text-xs text-[#8E9B90]">{route.destination?.code}</span>
                        </div>
                      </div>

                      {/* Fare & Actions */}
                      <div className="lg:col-span-4 flex flex-wrap items-center justify-between lg:justify-end gap-3">
                        <div className="lg:text-right mr-2">
                          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8E9B90] block">
                            Verified Fare
                          </span>
                          <span className="font-atelier text-2xl text-[#C7AD85]">
                            ₹{Number(route.estimatedCostInr || 0).toLocaleString('en-IN')}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => selectRoute(route.id)}
                          className={`px-3.5 py-2 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#142219] border-[#C7AD85] text-[#C7AD85]'
                              : 'border-white/15 text-[#D5DBE3] hover:border-[#C7AD85]/60'
                          }`}
                        >
                          {isSelected ? 'On Globe' : 'View Globe'}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleCompareRoute(route.id)}
                          className={`px-3 py-2 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.12em] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isCompared
                              ? 'bg-[#C7AD85]/15 border-[#C7AD85] text-[#C7AD85]'
                              : 'border-white/15 text-[#8E9B90] hover:text-white'
                          }`}
                        >
                          {isCompared && <Check className="w-3 h-3" />}
                          <span>{isCompared ? 'Compared' : 'Compare'}</span>
                        </button>

                        {route.isBookableTrain && (
                          <button
                            type="button"
                            onClick={() => handleOpenLiveTrack(route.serviceNumber)}
                            className="px-3 py-2 rounded-[2px] border border-white/15 hover:border-[#C7AD85]/60 text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#91B39A] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Radio className="w-3 h-3" />
                            <span>Live</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenBooking(route, route.availableClasses?.[0] || '3A')}
                          className="px-4 py-2 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] text-[#070B0E] text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Book</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Container>
      </section>

      {/* 4. DEDICATED ROUTE COMPARISON WORKSPACE */}
      <section id="comparison-workspace" className="py-16 sm:py-20 border-b border-white/[0.08] bg-[#090F0C]">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] block mb-2">
                Side-By-Side Matrix
              </span>
              <h2 className="font-atelier text-3xl sm:text-4xl text-white font-normal">
                Compare <span className="italic text-[#C7AD85]">Selected Journeys.</span>
              </h2>
            </div>
            <p className="text-xs font-mono text-[#8E9B90]">
              Click &ldquo;Compare&rdquo; on any journey card above (showing {comparedRoutes.length} of up to 4)
            </p>
          </div>

          {comparedRoutes.length === 0 ? (
            <div className="p-8 rounded-[4px] bg-[#070B0E] border border-white/[0.1] text-center text-xs text-[#8E9B90]">
              Search for journeys above to compare verified fares, durations, transfers, and schedules side-by-side.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[4px] border border-white/[0.12] bg-[#070B0E]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.1]">
                    <th className="py-4 px-4 text-[10px] font-mono uppercase tracking-[0.18em] text-[#8E9B90] w-44">
                      Attribute
                    </th>
                    {comparedRoutes.map((r) => (
                      <th key={r.id} className="py-4 px-5 min-w-[210px] align-top">
                        <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C7AD85] block mb-1">
                          {r.badge}
                        </span>
                        <span className="font-atelier text-xl font-normal text-white block">
                          {r.provider}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] font-mono">
                  <tr>
                    <td className="py-3.5 px-4 text-[#8E9B90] uppercase text-[10.5px]">Fare</td>
                    {comparedRoutes.map((r) => {
                      const best = Number(r.estimatedCostInr) === bestComparison.minFare;
                      return (
                        <td key={r.id} className="py-3.5 px-5">
                          <span className={best ? 'text-[#C7AD85] font-semibold text-sm' : 'text-white'}>
                            ₹{Number(r.estimatedCostInr || 0).toLocaleString('en-IN')}
                          </span>
                          {best && <span className="ml-2 text-[9.5px] text-[#C7AD85]">LOWEST</span>}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 text-[#8E9B90] uppercase text-[10.5px]">Duration</td>
                    {comparedRoutes.map((r) => {
                      const best = Number(r.totalDurationMin) === bestComparison.minDuration;
                      return (
                        <td key={r.id} className="py-3.5 px-5">
                          <span className={best ? 'text-[#91B39A] font-semibold' : 'text-white'}>
                            {formatDuration(r.totalDurationMin)}
                          </span>
                          {best && <span className="ml-2 text-[9.5px] text-[#91B39A]">FASTEST</span>}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 text-[#8E9B90] uppercase text-[10.5px]">Transfers</td>
                    {comparedRoutes.map((r) => {
                      const t = r.transfersCount ?? Math.max(0, r.legs.length - 1);
                      return (
                        <td key={r.id} className="py-3.5 px-5 text-white">
                          {t === 0 ? 'Direct (0)' : `${t} transfer(s)`}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 text-[#8E9B90] uppercase text-[10.5px]">Schedule</td>
                    {comparedRoutes.map((r) => (
                      <td key={r.id} className="py-3.5 px-5 text-[#D5DBE3]">
                        {r.departureTime || '—'} &rarr; {r.arrivalTime || '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 text-[#8E9B90] uppercase text-[10.5px]">Action</td>
                    {comparedRoutes.map((r) => (
                      <td key={r.id} className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => handleOpenBooking(r, r.availableClasses?.[0] || '3A')}
                          className="px-3.5 py-1.5 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] text-[#070B0E] text-[10px] font-semibold uppercase tracking-[0.14em] cursor-pointer"
                        >
                          Book Option
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Container>
      </section>

      {/* 5. EDITORIAL AI TRAVEL RECOMMENDATIONS */}
      <section id="ai-recommendations" className="py-16 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div>
                <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] block mb-2">
                  Aveora Intelligence
                </span>
                <h2 className="font-atelier text-3xl sm:text-4xl text-white font-normal">
                  AI Route <span className="italic text-[#C7AD85]">Advisor.</span>
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-[#A4ADA4] font-light leading-relaxed">
                  Let Aveora AI explain route trade-offs, transfer timing, and practical multimodal combinations for your trip.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {AI_PREFERENCES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAiPreference(p.id)}
                    className={`px-3 py-1.5 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                      aiPreference === p.id
                        ? 'bg-[#C7AD85] border-[#C7AD85] text-[#070B0E] font-semibold'
                        : 'bg-[#0B120E] border-white/15 text-[#8E9B90] hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => runAiRecommendations(aiPreference)}
                disabled={aiLoading}
                className="px-6 py-3 rounded-[2px] bg-[#142219] hover:bg-[#1a2b21] border border-[#C7AD85]/50 text-[#F1F3ED] text-[11px] font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin text-[#C7AD85]" /> : <Sparkles className="w-4 h-4 text-[#C7AD85]" />}
                <span>{aiLoading ? 'Analyzing Corridor...' : 'Generate AI Recommendation'}</span>
              </button>

              <div className="p-3.5 rounded-[2px] bg-[#0B120E] border border-[#C7AD85]/20 flex items-start gap-2.5 text-[11px] text-[#A4ADA4]">
                <AlertTriangle className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
                <span>
                  AI recommendations are advisory insights only. Verified fares and live availability are shown strictly in the Available Journeys section above.
                </span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="p-6 sm:p-8 rounded-[4px] bg-[#0B120E] border border-white/[0.12] min-h-[240px] space-y-4">
                {aiError && (
                  <p className="text-xs font-mono text-red-300">{aiError}</p>
                )}

                {aiMlSignal?.recommended_mode && (
                  <div className="pb-4 border-b border-white/[0.08]">
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] block">
                      FastAPI ML Recommendation
                    </span>
                    <p className="font-atelier text-2xl text-white mt-1">
                      Suggested Mode: {aiMlSignal.recommended_mode}
                    </p>
                    {aiMlSignal.reason && (
                      <p className="text-xs text-[#A4ADA4] mt-1">{aiMlSignal.reason}</p>
                    )}
                  </div>
                )}

                {aiLoading ? (
                  <div className="py-10 flex items-center justify-center gap-2.5 text-xs text-[#8E9B90]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#C7AD85]" />
                    <span>Comparing travel time, cost &amp; transfer trade-offs...</span>
                  </div>
                ) : aiSummary ? (
                  <div className="text-xs sm:text-sm text-[#E5EAE6] leading-relaxed whitespace-pre-wrap">
                    {aiSummary}
                  </div>
                ) : (
                  <div className="py-8 text-center space-y-2">
                    <Clock className="w-6 h-6 text-[#C7AD85] mx-auto opacity-75" />
                    <p className="font-atelier text-xl text-white">No AI Brief Generated Yet</p>
                    <p className="text-xs text-[#8E9B90] max-w-md mx-auto">
                      Search a route and click &ldquo;Generate AI Recommendation&rdquo; to receive tailored trade-off analysis and transfer guidance.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Modals & Booking Lifecycle */}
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
    </main>
  );
}
