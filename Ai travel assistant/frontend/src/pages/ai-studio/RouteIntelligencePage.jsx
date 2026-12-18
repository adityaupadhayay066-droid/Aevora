import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Clock,
  Radio,
  ArrowRight,
  ArrowRightLeft,
  Compass,
  SlidersHorizontal,
  Sparkles,
  Train,
  Plane,
  Bus,
  Ship,
  ExternalLink,
} from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { travelApi } from '../../services/api';
import StationAutocompleteInput from '../../components/search/StationAutocompleteInput';
import GlobeCanvas from '../../components/explorer/GlobeCanvas';
import LiveTrainTrackerModal from '../../components/intelligence/LiveTrainTrackerModal';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  StudioEmptyState,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

function getTodayLocalISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTomorrowLocalISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function ModeIcon({ mode }) {
  if (mode === 'air') return <Plane className="w-3.5 h-3.5 text-[#C7AD85]" />;
  if (mode === 'road') return <Bus className="w-3.5 h-3.5 text-[#C7AD85]" />;
  if (mode === 'transit') return <Ship className="w-3.5 h-3.5 text-[#C7AD85]" />;
  return <Train className="w-3.5 h-3.5 text-[#C7AD85]" />;
}

/**
 * Normalize verified backend /api/travel/routes/search transport records for 3D rendering.
 */
function mapVerifiedTransportToGlobeRoute(item, idx, srcMeta, dstMeta) {
  const modeRaw = String(item.mode || item.type || 'rail').toLowerCase();
  const mode = modeRaw.includes('flight') || modeRaw === 'air'
    ? 'air'
    : modeRaw.includes('bus') || modeRaw === 'road'
    ? 'road'
    : modeRaw.includes('ferry') || modeRaw === 'transit'
    ? 'transit'
    : 'rail';

  const sLat = Number(item.source_lat ?? srcMeta?.latitude ?? 22.5);
  const sLng = Number(item.source_lng ?? srcMeta?.longitude ?? 78.9);
  const dLat = Number(item.dest_lat ?? dstMeta?.latitude ?? sLat);
  const dLng = Number(item.dest_lng ?? dstMeta?.longitude ?? sLng);

  const srcCode = item.source_station_code || item.source_code || srcMeta?.station_code || 'SRC';
  const dstCode = item.destination_station_code || item.destination_code || dstMeta?.station_code || 'DST';
  const durationMin = item.duration_hours
    ? Math.round(Number(item.duration_hours) * 60)
    : Number(item.durationMin || 0);
  const priceNum = item.price ?? item.fare_inr ?? item.fare ?? null;

  return {
    id: `tr-${item.id || item.train_number || idx}-${mode}`,
    name: `${item.name || item.train_name || mode.toUpperCase()} (${item.number || item.train_number || 'Verified'})`,
    serviceNumber: item.train_number || item.number || '',
    mode,
    routeType: item.route_type || 'Direct',
    depStation: item.depStation || srcMeta?.station_name || srcCode,
    arrStation: item.arrStation || dstMeta?.station_name || dstCode,
    srcCode,
    dstCode,
    depTime: item.depTime || item.departure_time || '—',
    arrTime: item.arrTime || item.arrival_time || '—',
    durationMin,
    durationText: item.dur || (durationMin ? `${Math.floor(durationMin / 60)}h ${durationMin % 60}m` : '—'),
    price: priceNum !== null && priceNum !== undefined ? Number(priceNum) : null,
    runningDays: item.running_days || '',
    classes: Array.isArray(item.available_classes) ? item.available_classes : [],
    cameraFocus: { lat: (sLat + dLat) / 2, lng: (sLng + dLng) / 2, distance: 6.4 },
    legs: [
      {
        id: `leg-${idx}-0`,
        index: 0,
        mode,
        carrier: item.name || item.train_name || 'Verified Provider',
        from: { code: srcCode, name: item.depStation || srcCode, lat: sLat, lng: sLng },
        to: { code: dstCode, name: item.arrStation || dstCode, lat: dLat, lng: dLng },
      },
    ],
  };
}

/**
 * 04 / Route Intelligence (/ai-studio/route-intelligence)
 * Strictly grounded in POST /api/travel/routes/search, POST /api/travel/optimize,
 * POST /api/ai/recommend-route, and GET /api/travel/trains/live-status/:trainNumber.
 */
export default function RouteIntelligencePage() {
  const reducedMotion = usePrefersReducedMotion();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const todayISO = useMemo(() => getTodayLocalISO(), []);
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState(() => getTomorrowLocalISO());
  const [preference, setPreference] = useState('balanced');
  const [modeFilter, setModeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recommended');

  const [corridors, setCorridors] = useState([]);
  const [results, setResults] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [optimizeSummary, setOptimizeSummary] = useState(null);
  const [aiAdvice, setAiAdvice] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [liveTrainNumber, setLiveTrainNumber] = useState('');
  const [liveStatus, setLiveStatus] = useState(null);
  const [liveLoading, setLiveLoading] = useState(false);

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

  const executeSearch = async (srcVal, dstVal) => {
    const cleanSrc = String(srcVal ?? source).trim();
    const cleanDst = String(dstVal ?? destination).trim();

    if (!cleanSrc) {
      setErrorMsg('Please enter an origin station or city.');
      return;
    }
    if (!cleanDst) {
      setErrorMsg('Please enter a destination station or city.');
      return;
    }
    if (cleanSrc.toLowerCase() === cleanDst.toLowerCase()) {
      setErrorMsg('Origin and destination cannot be the same.');
      return;
    }
    if (!departureDate || departureDate < todayISO) {
      setErrorMsg('Please select today or a future departure date.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');
    setHasSearched(true);
    setOptimizeSummary(null);
    setAiAdvice(null);

    try {
      const [searchRes, optRes, recRes] = await Promise.allSettled([
        aiStudioApi.searchRoutes({
          source: cleanSrc,
          destination: cleanDst,
          departureDate,
          transportMode: 'all',
        }),
        aiStudioApi.optimizeRoute({
          source: cleanSrc,
          destination: cleanDst,
          preference,
        }),
        aiStudioApi.recommendRoute({
          origin: cleanSrc,
          destination: cleanDst,
          date: departureDate,
          preference,
        }),
      ]);

      if (searchRes.status === 'fulfilled') {
        const data = searchRes.value;
        const allItems = data?.allTransports || [
          ...(data?.trains || []),
          ...(data?.flights || []),
          ...(data?.buses || []),
          ...(data?.ferries || []),
        ];
        const mapped = allItems.map((item, idx) =>
          mapVerifiedTransportToGlobeRoute(
            item,
            idx,
            data.sourceStation || data.source,
            data.destStation || data.destination
          )
        );
        setResults(mapped);
        setSelectedRoute(mapped[0] || null);
      } else {
        setResults([]);
        setSelectedRoute(null);
        setErrorMsg(
          searchRes.reason?.response?.data?.message ||
            'Unable to query /api/travel/routes/search. Verify station code/name or backend status.'
        );
      }

      if (optRes.status === 'fulfilled' && optRes.value?.verified) {
        setOptimizeSummary(optRes.value);
      }
      if (recRes.status === 'fulfilled' && recRes.value) {
        const rec = recRes.value;
        const summaryText = rec.recommendation || rec.summary || rec.reason || rec.message;
        if (summaryText) setAiAdvice(String(summaryText));
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Error executing verified route search.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    executeSearch();
  };

  const handleSwap = () => {
    setSource(destination);
    setDestination(source);
    setErrorMsg('');
  };

  const handleTrackTrain = async (trainNo) => {
    if (!trainNo) return;
    setLiveTrainNumber(trainNo);
    setLiveModalOpen(true);
    setLiveLoading(true);
    try {
      const data = await aiStudioApi.getLiveTrainStatus(trainNo, { journeyDate: departureDate });
      setLiveStatus({ ...data, source: 'live' });
    } catch {
      setLiveStatus(null);
    } finally {
      setLiveLoading(false);
    }
  };

  const modeCounts = useMemo(() => {
    const counts = { all: results.length, rail: 0, air: 0, road: 0, transit: 0 };
    results.forEach((r) => {
      if (counts[r.mode] !== undefined) counts[r.mode] += 1;
    });
    return counts;
  }, [results]);

  const filtered = useMemo(() => {
    const base = modeFilter === 'all' ? results : results.filter((r) => r.mode === modeFilter);
    if (sortBy === 'cheapest') {
      return [...base].sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    }
    if (sortBy === 'fastest') {
      return [...base].sort(
        (a, b) => (a.durationMin || Number.MAX_SAFE_INTEGER) - (b.durationMin || Number.MAX_SAFE_INTEGER)
      );
    }
    return base;
  }, [results, modeFilter, sortBy]);

  const bookTripHref = useMemo(() => {
    const params = new URLSearchParams();
    if (source.trim()) params.set('from', source.trim());
    if (destination.trim()) params.set('to', destination.trim());
    if (departureDate) params.set('date', departureDate);
    const qs = params.toString();
    return qs ? `/book?${qs}` : '/book';
  }, [source, destination, departureDate]);

  return (
    <div ref={pageRef} className="space-y-6">
      <StudioSectionHeader
        indexLabel="04 / Route Intelligence"
        title={
          <>
            Corridor <span className="italic text-[#C7AD85]">Cartography</span>
          </>
        }
        subtitle="Authoritative multimodal schedules grounded in /api/travel/routes/search and /api/travel/optimize, paired with 3D spatial arcs."
        actions={
          source.trim() && destination.trim() ? (
            <Link
              to={bookTripHref}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors"
            >
              <span>Open in Book Trip</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          ) : null
        }
      />

      <EstimateDisclaimer text="Verified timetables and fares originate exclusively from /api/travel. No schedules are fabricated when the backend returns zero matches." />

      {/* Search Strip (z-20 prevents autocomplete clipping) */}
      <form
        onSubmit={handleSearch}
        noValidate
        data-atelier-row
        className="relative z-20 p-4 sm:p-5 rounded-2xl bg-[#0B111A]/80 backdrop-blur-md border border-white/[0.12] space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 xl:grid-cols-[minmax(0,1.2fr)_42px_minmax(0,1.2fr)_165px_150px_auto] gap-3 items-end">
          <div className="md:col-span-5 xl:col-span-1 min-w-0">
            <StationAutocompleteInput
              label="Origin Station / City"
              value={source}
              onChange={(val) => {
                setSource(val);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="e.g. New Delhi (NDLS)"
              required
            />
          </div>

          <div className="md:col-span-2 xl:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap origin and destination"
              title="Swap origin and destination"
              className="w-10 h-12 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.14] hover:border-[#C7AD85]/60 flex items-center justify-center text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0" />
            </button>
          </div>

          <div className="md:col-span-5 xl:col-span-1 min-w-0">
            <StationAutocompleteInput
              label="Destination Station / City"
              value={destination}
              onChange={(val) => {
                setDestination(val);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="e.g. Srinagar, Goa, Bhubaneswar..."
              iconColor="#B8BEC7"
              required
            />
          </div>

          <div className="md:col-span-4 xl:col-span-1">
            <label className="atelier-kicker block mb-1.5 ml-1">Departure Date</label>
            <input
              type="date"
              min={todayISO}
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="atelier-input w-full h-12 px-3 text-sm font-mono tabular-nums [color-scheme:dark]"
            />
          </div>

          <div className="md:col-span-4 xl:col-span-1">
            <label className="atelier-kicker block mb-1.5 ml-1">Optimize For</label>
            <select
              value={preference}
              onChange={(e) => setPreference(e.target.value)}
              className="atelier-input w-full h-12 px-3 text-xs font-mono text-white [color-scheme:dark]"
            >
              <option value="balanced">Balanced</option>
              <option value="fastest">Fastest</option>
              <option value="cheapest">Lowest Fare</option>
            </select>
          </div>

          <div className="md:col-span-4 xl:col-span-1">
            <button
              type="submit"
              disabled={isLoading}
              className="atelier-btn-ivory w-full h-12 px-6 disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isLoading ? 'Querying...' : 'Search'}</span>
            </button>
          </div>
        </div>

        {/* Verified Corridors Quick-Select */}
        {corridors.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.08]">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99] mr-1">
              <Compass className="w-3 h-3 text-[#C7AD85]" />
              Verified Corridors:
            </span>
            {corridors.map((c, i) => {
              const fromLabel = c.source_city || c.source_station_name || c.source || c.from;
              const toLabel = c.destination_city || c.destination_station_name || c.destination || c.to;
              if (!fromLabel || !toLabel) return null;
              return (
                <button
                  key={`${fromLabel}-${toLabel}-${i}`}
                  type="button"
                  onClick={() => {
                    setSource(fromLabel);
                    setDestination(toLabel);
                    executeSearch(fromLabel, toLabel);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-[#C7AD85]/15 border border-white/[0.1] hover:border-[#C7AD85]/50 text-[11px] font-mono text-[#D5DBE3] hover:text-white transition-colors cursor-pointer"
                >
                  {fromLabel} &rarr; {toLabel}
                </button>
              );
            })}
          </div>
        )}
      </form>

      <StudioErrorBanner message={errorMsg} />

      {/* 3D Route Canvas + Verified Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl overflow-hidden border border-white/[0.14] bg-[#060A10]/90 shadow-2xl">
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#0B111A]/80">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
              3D Spatial Corridor
            </span>
            <span className="text-[11px] font-mono text-[#D5DBE3] truncate">
              {selectedRoute
                ? `${selectedRoute.srcCode} → ${selectedRoute.dstCode} • ${selectedRoute.durationText}`
                : 'Awaiting route selection'}
            </span>
          </div>
          <div className="h-[320px] sm:h-[380px] lg:h-[430px] relative">
            <GlobeCanvas
              activeRoute={selectedRoute}
              activeLegIndex={0}
              activeModes={['rail', 'air', 'road', 'transit']}
              cameraTarget={selectedRoute?.cameraFocus || { lat: 22.5, lng: 79, distance: 7.4 }}
              reducedMotion={reducedMotion}
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {/* Mode Filter Strip + Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.1] pb-3">
            <div className="flex flex-wrap items-center gap-4">
              {[
                { id: 'all', label: 'All Modes' },
                { id: 'rail', label: 'Rail' },
                { id: 'air', label: 'Aviation' },
                { id: 'road', label: 'Coach' },
                { id: 'transit', label: 'Maritime' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModeFilter(m.id)}
                  data-active={modeFilter === m.id ? 'true' : 'false'}
                  className={`atelier-underline pb-1.5 text-[10.5px] uppercase tracking-[0.2em] cursor-pointer transition-colors ${
                    modeFilter === m.id ? 'text-[#F5F3EF]' : 'text-[#858D99] hover:text-[#F5F3EF]'
                  }`}
                >
                  {m.label}
                  {hasSearched ? ` (${modeCounts[m.id] ?? 0})` : ''}
                </button>
              ))}
            </div>

            {results.length > 1 && (
              <label className="inline-flex items-center gap-2 text-[11px] font-mono text-[#B8BEC7]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#C7AD85]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort routes"
                  className="bg-[#0B111A] border border-white/[0.14] rounded-md px-2.5 py-1 text-[11px] text-white focus:outline-none focus:border-[#C7AD85]"
                >
                  <option value="recommended">Recommended</option>
                  <option value="fastest">Fastest</option>
                  <option value="cheapest">Lowest Fare</option>
                </select>
              </label>
            )}
          </div>

          {optimizeSummary && (
            <div className="px-4 py-3 rounded-xl bg-white/[0.04] backdrop-blur-md border border-[#C7AD85]/45 text-xs text-[#F5F3EF] font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[#C7AD85] uppercase tracking-wider mr-2">[Optimizer]</span>
                {Array.isArray(optimizeSummary.route) ? optimizeSummary.route.join(' → ') : 'Verified corridor'}
              </div>
              <span className="text-[#C7AD85]">
                {optimizeSummary.total_time_hours}h &bull; ₹{optimizeSummary.total_cost_inr}
              </span>
            </div>
          )}

          {aiAdvice && (
            <div className="px-4 py-3 rounded-xl bg-[#0B111A]/80 border border-white/[0.12] text-xs text-[#D5DBE3] flex items-start gap-2.5 leading-relaxed">
              <Sparkles className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
              <span>{aiAdvice}</span>
            </div>
          )}

          {isLoading ? (
            <StudioLoadingSkeleton rows={3} />
          ) : !hasSearched ? (
            <StudioEmptyState
              title="Enter origin and destination"
              description="Query verified IRCTC schedules, flights, coaches, and ferries directly from /api/travel/routes/search."
            />
          ) : filtered.length === 0 ? (
            <StudioEmptyState
              title="No verified routes returned"
              description="Try adjusting station names/codes, travel date, or switch mode filter to All Modes."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const active = selectedRoute?.id === item.id;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedRoute(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRoute(item);
                      }
                    }}
                    className={`p-4 sm:p-5 rounded-xl border backdrop-blur-md transition-all cursor-pointer space-y-2.5 ${
                      active
                        ? 'bg-[#16211A]/90 border-[#C7AD85]/70 shadow-[0_8px_28px_rgba(0,0,0,0.35)]'
                        : 'bg-[#0B111A]/75 border-white/[0.12] hover:border-[#C7AD85]/45'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                        <ModeIcon mode={item.mode} />
                        {item.mode} &bull; {item.routeType}
                      </span>
                      <span className="text-sm font-mono font-semibold tabular-nums text-[#F5F3EF]">
                        {item.price !== null ? `₹${item.price.toLocaleString('en-IN')}` : 'Fare at source'}
                      </span>
                    </div>

                    <h3 className="font-atelier text-xl font-normal text-[#F5F3EF]">
                      {item.name}
                    </h3>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#858D99]">
                      <span className="inline-flex items-center gap-2 text-[#F5F3EF]">
                        <span>{item.depTime}</span>
                        <ArrowRight className="w-3 h-3 text-[#C7AD85]" />
                        <span>{item.arrTime}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-[#B8BEC7]" />
                        {item.durationText}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/[0.08]">
                      <span className="text-[10.5px] font-mono text-[#858D99] truncate">
                        {item.classes?.length ? `Classes: ${item.classes.join(', ')}` : item.runningDays || 'Scheduled'}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.mode === 'rail' && item.serviceNumber && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTrackTrain(item.serviceNumber);
                            }}
                            className="atelier-btn-brass px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Radio className="w-3 h-3" />
                            <span>Live Telemetry</span>
                          </button>
                        )}
                        <Link
                          to={bookTripHref}
                          onClick={(e) => e.stopPropagation()}
                          className="px-3 py-1.5 rounded bg-white/[0.06] hover:bg-[#C7AD85] text-[#F5F3EF] hover:text-[#05080D] border border-white/[0.14] text-[10px] font-mono uppercase tracking-[0.16em] transition-colors"
                        >
                          Book
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <LiveTrainTrackerModal
        isOpen={liveModalOpen}
        onClose={() => setLiveModalOpen(false)}
        liveStatus={liveStatus}
        isLoading={liveLoading}
        defaultTrainNumber={liveTrainNumber}
        onFetchStatus={handleTrackTrain}
      />
    </div>
  );
}
