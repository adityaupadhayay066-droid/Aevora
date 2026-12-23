import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import EditorialRouteHero from '../components/explorer/EditorialRouteHero';
import JourneySearchSection from '../components/explorer/JourneySearchSection';
import MapDiscoverySection from '../components/explorer/MapDiscoverySection';
import TransportDiscoverySection from '../components/explorer/TransportDiscoverySection';
import JourneyResultsSection from '../components/explorer/JourneyResultsSection';
import JourneyComparisonSection from '../components/explorer/JourneyComparisonSection';
import AIRouteIntelligenceSection from '../components/explorer/AIRouteIntelligenceSection';
import TravelInspirationSection from '../components/explorer/TravelInspirationSection';
import Footer from '../components/layout/Footer';
import LiveTrainTrackerModal from '../components/intelligence/LiveTrainTrackerModal';
import BookingModal from '../components/booking/BookingModal';
import BookingTrackerPanel from '../components/booking/BookingTrackerPanel';
import { useMultiModalSearch } from '../hooks/useMultiModalSearch';
import { useBookingLifecycle } from '../hooks/useBookingLifecycle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useAuth } from '../context/AuthContext';
import { aiApi, travelApi } from '../services/api';
import { aiStudioApi } from '../services/api/aiStudioApi';
import { formatDuration } from '../data/routeExplorerData';

/**
 * AVEORA — Redesigned Luxury Editorial Multimodal Route Explorer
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
  const [recentSearches, setRecentSearches] = useState([]);
  const [activePreset, setActivePreset] = useState('india-hub');
  const [comparedIds, setComparedIds] = useState([]);
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [trackedTrainNum, setTrackedTrainNum] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingClass, setBookingClass] = useState('3A');
  const [trackerOpen, setTrackerOpen] = useState(false);

  const [aiPreference, setAiPreference] = useState('balanced');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiMlSignal, setAiMlSignal] = useState(null);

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

  const recordRecentSearch = useCallback((origin, destination) => {
    const o = String(origin || '').trim();
    const d = String(destination || '').trim();
    if (!o || !d || o.toLowerCase() === d.toLowerCase()) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter(
        (x) =>
          x.origin.toLowerCase() !== o.toLowerCase() ||
          x.destination.toLowerCase() !== d.toLowerCase()
      );
      return [{ origin: o, destination: d }, ...filtered].slice(0, 3);
    });
  }, []);

  const handleSearch = useCallback(
    (override = {}) => {
      const o = override.origin ?? originQuery;
      const d = override.destination ?? destinationQuery;
      recordRecentSearch(o, d);
      searchMultiModalRoutes(override);
      window.setTimeout(() => {
        document.getElementById('map-discovery')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    },
    [originQuery, destinationQuery, recordRecentSearch, searchMultiModalRoutes]
  );

  const toggleCompareRoute = useCallback((routeId) => {
    setComparedIds((prev) => {
      if (prev.includes(routeId)) return prev.filter((id) => id !== routeId);
      if (prev.length >= 4) return [...prev.slice(1), routeId];
      return [...prev, routeId];
    });
  }, []);

  const runAiRecommendations = useCallback(
    async (pref = aiPreference) => {
      if (!originQuery.trim() || !destinationQuery.trim()) {
        setAiError('Search an origin and destination first to generate AI route intelligence.');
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

  return (
    <main className="min-h-screen bg-[#0C1712] text-[#F1EBDD] font-sans selection:bg-[#BDA77E]/30 selection:text-white">
      {/* 1. Editorial Hero Introduction */}
      <EditorialRouteHero
        bookingsCount={bookings.length}
        onOpenBookings={() => setTrackerOpen(true)}
        onExploreClick={() =>
          document.getElementById('journey-search')?.scrollIntoView({ behavior: 'smooth' })
        }
      />

      {/* 2. Integrated Intelligent Journey Search (Warm Ivory) */}
      <JourneySearchSection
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
        isLoading={isLoading}
        searchError={searchError}
        searchMessage={searchMessage}
        corridors={corridors}
        recentSearches={recentSearches}
        onSearch={() => handleSearch()}
        onClear={() => {
          resetFilters();
          setComparedIds([]);
          setAiSummary('');
          setAiMlSignal(null);
        }}
        onSelectCorridor={(fromLabel, toLabel) => {
          setOriginQuery(fromLabel);
          setDestinationQuery(toLabel);
          handleSearch({ origin: fromLabel, destination: toLabel });
        }}
      />

      {/* 3. Map-First Route Discovery (Deep Forest Green) */}
      <MapDiscoverySection
        activeRoute={activeRoute}
        routesCount={routes.length}
        activeLegIndex={activeLegIndex}
        setActiveLegIndex={setActiveLegIndex}
        activeModes={activeModes}
        selectedWaypoint={selectedWaypoint}
        setSelectedWaypoint={setSelectedWaypoint}
        cameraTarget={cameraTarget}
        reducedMotion={reducedMotion}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        activePreset={activePreset}
        onSelectPreset={(id) => {
          setActivePreset(id);
          focusPreset(id);
        }}
        onFocusWaypoint={focusWaypoint}
        onBookActive={(r) => handleOpenBooking(r, r?.availableClasses?.[0] || '3A')}
      />

      {/* 4. Transportation Discovery (Warm Ivory) */}
      <TransportDiscoverySection activeModes={activeModes} onToggleMode={toggleMode} />

      {/* 5. Journey Search Results (Midnight Forest) */}
      <JourneyResultsSection
        routes={routes}
        activeRoute={activeRoute}
        comparedIds={comparedIds}
        sortBy={sortBy}
        setSortBy={setSortBy}
        isLoading={isLoading}
        hasSearched={hasSearched}
        searchError={searchError}
        onRetry={() => handleSearch()}
        onSelectRoute={(id) => {
          selectRoute(id);
          document.getElementById('map-discovery')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onToggleCompare={toggleCompareRoute}
        onOpenLiveTrack={handleOpenLiveTrack}
        onOpenBooking={handleOpenBooking}
      />

      {/* 6. Route Comparison Workspace (Warm Ivory) */}
      <JourneyComparisonSection
        routes={routes}
        comparedIds={comparedIds}
        onSelectRoute={selectRoute}
        onBookRoute={handleOpenBooking}
      />

      {/* 7. Aveora AI Route Intelligence (Deep Forest Green) */}
      <AIRouteIntelligenceSection
        preference={aiPreference}
        setPreference={setAiPreference}
        loading={aiLoading}
        error={aiError}
        summary={aiSummary}
        mlSignal={aiMlSignal}
        onGenerate={runAiRecommendations}
      />

      {/* 8. Travel Inspiration (Warm Ivory) */}
      <TravelInspirationSection />

      {/* 9. Premium Footer */}
      <Footer />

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

      {/* Booking History & Lifecycle Modal */}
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
