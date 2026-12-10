import React, { useState, useRef } from 'react';
import { Search, Clock, Radio, ArrowRight } from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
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

  const sLat = Number(srcMeta?.latitude ?? 22.5);
  const sLng = Number(srcMeta?.longitude ?? 78.9);
  const dLat = Number(dstMeta?.latitude ?? srcMeta?.latitude ?? 22.5);
  const dLng = Number(dstMeta?.longitude ?? srcMeta?.longitude ?? 78.9);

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
 * 04 / Route Intelligence (/ai-studio/route-intelligence)
 * Strictly grounded in POST /api/travel/routes/search, POST /api/travel/optimize,
 * and GET /api/travel/trains/live-status/:trainNumber.
 */
export default function RouteIntelligencePage() {
  const reducedMotion = usePrefersReducedMotion();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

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
    <div ref={pageRef} className="space-y-7">
      <StudioSectionHeader
        indexLabel="04 / Route Intelligence"
        title={
          <>
            Corridor <span className="italic text-[#C7AD85]">Cartography</span>
          </>
        }
        subtitle="Authoritative multimodal schedules grounded strictly in POST /api/travel/routes/search and POST /api/travel/optimize, paired with 3D spatial arcs."
      />

      <EstimateDisclaimer text="Verified timetables and telescopic fares originate exclusively from /api/travel. No schedules are fabricated when the backend returns zero matches or is offline." />

      {/* Search Strip */}
      <form
        onSubmit={handleSearch}
        data-atelier-row
        className="p-5 rounded-lg bg-[#0B111A] border atelier-hairline grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-3 items-end"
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
          iconColor="#B8BEC7"
          required
        />
        <div>
          <label className="atelier-kicker block mb-1.5 ml-1">Departure Date</label>
          <input
            type="date"
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            className="atelier-input w-full h-12 px-3 text-sm font-mono tabular-nums [color-scheme:dark]"
          />
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="atelier-btn-ivory h-12 px-6 disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{isLoading ? 'Querying...' : 'Search'}</span>
        </button>
      </form>

      <StudioErrorBanner message={errorMsg} />

      {/* 3D Route Canvas + Verified Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 h-[340px] lg:h-[460px] rounded-lg overflow-hidden border border-[#C7AD85]/25 bg-[#060A10]">
          <GlobeCanvas
            activeRoute={selectedRoute}
            activeLegIndex={0}
            activeModes={['rail', 'air', 'road', 'transit']}
            cameraTarget={selectedRoute?.cameraFocus || { lat: 22.5, lng: 79, distance: 7.4 }}
            reducedMotion={reducedMotion}
          />
        </div>

        <div className="lg:col-span-7 space-y-4">
          {/* Mode Filter Strip */}
          <div className="flex flex-wrap items-center gap-4 border-b atelier-hairline pb-3">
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
              </button>
            ))}
          </div>

          {optimizeSummary && (
            <div className="px-4 py-3 rounded-lg bg-[#0F1724] border border-[#C7AD85]/60 text-xs text-[#F5F3EF] font-mono tabular-nums">
              <span className="text-[#C7AD85] uppercase tracking-wider mr-2">[Optimizer]</span>
              {Array.isArray(optimizeSummary.route) ? optimizeSummary.route.join(' → ') : 'Verified corridor'}{' '}
              ({optimizeSummary.total_time_hours}h • ₹{optimizeSummary.total_cost_inr})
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
              description="Try adjusting station names/codes, travel date, or mode selection."
            />
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {filtered.map((item) => {
                const active = selectedRoute?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedRoute(item)}
                    className={`p-4 rounded-lg border transition-colors cursor-pointer space-y-2.5 ${
                      active
                        ? 'bg-[#16211A] border-[#C7AD85]/60'
                        : 'bg-[#0B111A] border-[#C7AD85]/16 hover:border-[#C7AD85]/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                        {item.mode} • {item.routeType}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#B8BEC7]">
                        {item.price !== null ? `₹${item.price}` : 'Fare at source'}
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

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t atelier-hairline">
                      <span className="text-[10.5px] font-mono text-[#858D99] truncate">
                        {item.classes?.length ? `Classes: ${item.classes.join(', ')}` : item.runningDays}
                      </span>
                      {item.mode === 'rail' && item.serviceNumber && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTrackTrain(item.serviceNumber);
                          }}
                          className="atelier-btn-brass px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Radio className="w-3 h-3" />
                          <span>Live Telemetry</span>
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
