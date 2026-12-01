import React, { useState } from 'react';
import {
  Search, Train, Plane, Bus, Ship, Clock, Navigation, Radio, ArrowRight
} from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import StationAutocompleteInput from '../../components/search/StationAutocompleteInput';
import GlobeCanvas from '../../components/explorer/GlobeCanvas';
import LiveTrainTrackerModal from '../../components/intelligence/LiveTrainTrackerModal';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  StudioSectionHeader,
  StudioErrorBanner,
  StudioEmptyState,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Normalize verified backend /api/travel/routes/search transport records for 3D rendering.
 * Never fabricates schedules when the backend returns empty or unreachable.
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

  const sLat = Number(srcMeta?.latitude ?? 28.6139);
  const sLng = Number(srcMeta?.longitude ?? 77.209);
  const dLat = Number(dstMeta?.latitude ?? 20.2666);
  const dLng = Number(dstMeta?.longitude ?? 85.8436);

  const srcCode = item.source_station_code || item.source_code || srcMeta?.station_code || 'SRC';
  const dstCode = item.destination_station_code || item.destination_code || dstMeta?.station_code || 'DST';
  const durationMin = item.duration_hours ? Math.round(Number(item.duration_hours) * 60) : 0;

  return {
    id: `tr-${item.id || item.train_number || idx}-${mode}`,
    name: `${item.name || item.train_name || mode.toUpperCase()} (${item.number || item.train_number || 'Verified'})`,
    serviceNumber: item.train_number || item.number || '',
    mode,
    routeType: item.route_type || 'Direct',
    depTime: item.depTime || '—',
    arrTime: item.arrTime || '—',
    durationText: item.dur || (durationMin ? `${Math.floor(durationMin / 60)}h ${durationMin % 60}m` : '—'),
    price: item.price ?? item.fare_inr ?? null,
    runningDays: item.running_days || '',
    classes: item.available_classes || [],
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
 * AI Route Intelligence (/ai-studio/route-intelligence)
 * Strictly grounded in POST /api/travel/routes/search, POST /api/travel/optimize,
 * and GET /api/travel/trains/live-status/:trainNumber.
 */
export default function RouteIntelligencePage() {
  const reducedMotion = usePrefersReducedMotion();

  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [modeFilter, setModeFilter] = useState('all');

  const [results, setResults] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [optimizeSummary, setOptimizeSummary] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Live train modal state
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [liveTrainNumber, setLiveTrainNumber] = useState('');
  const [liveStatus, setLiveStatus] = useState(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!source.trim() || !destination.trim()) return;

    setIsLoading(true);
    setErrorMsg('');
    setHasSearched(true);
    setOptimizeSummary(null);

    try {
      const [searchRes, optRes] = await Promise.allSettled([
        aiStudioApi.searchRoutes({
          source: source.trim(),
          destination: destination.trim(),
          departureDate,
          transportMode: modeFilter,
        }),
        aiStudioApi.optimizeRoute({
          source: source.trim(),
          destination: destination.trim(),
          preference: 'balanced',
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
    } catch (err) {
      setErrorMsg(err?.message || 'Error executing verified route search.');
    } finally {
      setIsLoading(false);
    }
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

  const filtered =
    modeFilter === 'all' ? results : results.filter((r) => r.mode === modeFilter);

  return (
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Verified Grounded Routing"
        title="AI Route Intelligence"
        subtitle="Real schedule search grounded strictly in POST /api/travel/routes/search and POST /api/travel/optimize, paired with 3D spatial visualization."
      />

      <EstimateDisclaimer text="Verified routing schedules and telescopic fares come strictly from /api/travel. No schedules are fabricated when the backend returns zero matches or is offline." />

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="p-5 rounded-2xl bg-[#111A14] border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1fr_auto] gap-3 items-end"
      >
        <StationAutocompleteInput
          label="Origin Station / City"
          value={source}
          onChange={setSource}
          placeholder="e.g. New Delhi (NDLS)"
          required
        />
        <StationAutocompleteInput
          label="Destination Station / City"
          value={destination}
          onChange={setDestination}
          placeholder="e.g. Bhubaneswar (BBS)"
          iconColor="#91B39A"
          required
        />
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#91B39A] mb-1.5 ml-1">
            Date
          </label>
          <input
            type="date"
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            className="glass-input w-full h-12 px-3 text-sm [color-scheme:dark]"
          />
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="h-12 px-5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search className="w-4 h-4 text-[#C4A77D]" />
          <span>{isLoading ? 'Querying...' : 'Search Verified'}</span>
        </button>
      </form>

      <StudioErrorBanner message={errorMsg} />

      {/* 3D Route Canvas + Results Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 3D Globe Visualization */}
        <div className="lg:col-span-5 h-[340px] lg:h-[460px] rounded-2xl overflow-hidden border border-[#C4A77D]/25 bg-[#0B100D]">
          <GlobeCanvas
            activeRoute={selectedRoute}
            activeLegIndex={0}
            activeModes={['rail', 'air', 'road', 'transit']}
            cameraTarget={selectedRoute?.cameraFocus || { lat: 22.5, lng: 79, distance: 7.4 }}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* Verified Results List */}
        <div className="lg:col-span-7 space-y-4">
          {/* Mode filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Modes' },
              { id: 'rail', label: 'Trains', icon: Train },
              { id: 'air', label: 'Flights', icon: Plane },
              { id: 'road', label: 'Buses', icon: Bus },
              { id: 'transit', label: 'Ferries', icon: Ship },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setModeFilter(m.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                  modeFilter === m.id
                    ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                    : 'bg-[#17221A] border-white/10 text-[#A6B1A7]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {optimizeSummary && (
            <div className="p-3.5 rounded-xl bg-[#142219] border border-[#315B40]/60 text-xs text-[#D4DDD6]">
              <span className="font-mono text-[#C4A77D] mr-2">[FastAPI Optimizer]</span>
              {Array.isArray(optimizeSummary.route) ? optimizeSummary.route.join(' → ') : 'Verified corridor'}{' '}
              ({optimizeSummary.total_time_hours}h • ₹{optimizeSummary.total_cost_inr})
            </div>
          )}

          {isLoading ? (
            <StudioLoadingSkeleton rows={3} />
          ) : !hasSearched ? (
            <StudioEmptyState
              title="Enter origin and destination to query verified routes"
              description="Results are fetched live from /api/travel/routes/search across IRCTC schedules, flights, buses, and ferries."
            />
          ) : filtered.length === 0 ? (
            <StudioEmptyState
              title="No verified routes returned"
              description="Try adjusting the station names/codes, travel date, or transport mode filter."
            />
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {filtered.map((item) => {
                const active = selectedRoute?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedRoute(item)}
                    className={`p-4 rounded-2xl border transition-colors cursor-pointer space-y-2 ${
                      active
                        ? 'bg-[#17221A] border-[#C4A77D]/60'
                        : 'bg-[#111A14] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10.5px] font-mono uppercase text-[#C4A77D]">
                        {item.mode} • {item.routeType}
                      </span>
                      <span className="text-xs font-mono text-[#91B39A]">
                        {item.price !== null ? `₹${item.price}` : 'Fare at source'}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[#F1F3ED]">{item.name}</h3>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A6B1A7]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{item.depTime}</span>
                        <ArrowRight className="w-3 h-3 text-[#C4A77D]" />
                        <span>{item.arrTime}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#91B39A]" />
                        {item.durationText}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
                      <span className="text-[10.5px] text-[#A6B1A7] truncate">
                        {item.classes?.length ? `Classes: ${item.classes.join(', ')}` : item.runningDays}
                      </span>
                      {item.mode === 'rail' && item.serviceNumber && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTrackTrain(item.serviceNumber);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#315B40]/40 hover:bg-[#315B40] border border-[#C4A77D]/35 text-[11px] font-mono text-[#F1F3ED] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Radio className="w-3 h-3 text-[#C4A77D]" />
                          <span>Live Status</span>
                        </button>
                      )}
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
