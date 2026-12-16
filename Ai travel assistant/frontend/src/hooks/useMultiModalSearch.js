import { useState, useEffect, useMemo, useCallback } from 'react';
import { travelApi, aiApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CAMERA_PRESETS } from '../data/routeExplorerData';
import { computeCorridorCamera } from '../components/explorer/geoUtils';
import {
  EXTENDED_MULTIMODAL_ROUTES,
  STATION_DIRECTORY,
  buildHeuristicForecasts,
  buildFallbackTrainStatus,
} from '../data/multiModalCatalog';

/**
 * Safely map backend searchRoutes result items (trains, flights, buses, ferries, connecting)
 * into unified RouteExplorer / Comparison route schemas.
 */
function normalizeBackendTransport(item, idx, sourceMeta, destMeta, topLevelDistanceKm = null) {
  const modeRaw = String(item.mode || item.type || 'rail').toLowerCase();
  const mode =
    modeRaw.includes('flight') || modeRaw === 'air'
      ? 'air'
      : modeRaw.includes('bus') || modeRaw === 'road'
      ? 'road'
      : modeRaw.includes('ferry') || modeRaw === 'transit'
      ? 'transit'
      : 'rail';

  const sLat = Number(sourceMeta?.latitude ?? 22.5);
  const sLng = Number(sourceMeta?.longitude ?? 78.9);
  const dLat = Number(destMeta?.latitude ?? sourceMeta?.latitude ?? 22.5);
  const dLng = Number(destMeta?.longitude ?? sourceMeta?.longitude ?? 78.9);

  const srcCode = item.source_station_code || item.source_code || sourceMeta?.station_code || 'ORG';
  const dstCode = item.destination_station_code || item.destination_code || destMeta?.station_code || 'DST';

  const durationMin = item.duration_hours
    ? Math.round(Number(item.duration_hours) * 60)
    : Number(item.durationMin || 240);

  const fare = Number(item.price || item.fare_inr || item.fare || 1450);

  const normalizedLegs =
    Array.isArray(item.legs) && item.legs.length > 0
      ? item.legs.map((l, lIdx) => {
          const lModeRaw = String(l.mode || l.type || mode).toLowerCase();
          const lMode =
            lModeRaw.includes('flight') || lModeRaw === 'air'
              ? 'air'
              : lModeRaw.includes('bus') || lModeRaw.includes('cab') || lModeRaw.includes('taxi') || lModeRaw === 'road'
              ? 'road'
              : lModeRaw.includes('ferry') || lModeRaw.includes('metro') || lModeRaw === 'transit'
              ? 'transit'
              : 'rail';
          return {
            id: `${item.id || idx}-leg-${lIdx}`,
            index: lIdx,
            mode: lMode,
            trainNumber: l.train_number || l.service_number || item.train_number,
            carrier: l.service_name || l.train_name || l.carrier || `${lMode.toUpperCase()} Service`,
            from: {
              code: l.from_station || l.from || srcCode,
              name: l.from_station_name || l.from_station || srcCode,
              lat: Number(l.from_lat ?? sLat),
              lng: Number(l.from_lng ?? sLng),
              elevation: '—',
              departure: l.departure_time || l.departure_time_clock || l.depTime || '—',
            },
            to: {
              code: l.to_station || l.to || dstCode,
              name: l.to_station_name || l.to_station || dstCode,
              lat: Number(l.to_lat ?? dLat),
              lng: Number(l.to_lng ?? dLng),
              elevation: '—',
              arrival: l.arrival_time || l.arrival_time_clock || l.arrTime || '—',
            },
            distanceKm: Math.round(Number(l.distance_km || item.distanceKm || topLevelDistanceKm || 350) / item.legs.length),
            durationMin: Number(l.duration_minutes || Math.round(durationMin / item.legs.length)),
            costInr: Number(l.fare || Math.round(fare / item.legs.length)),
            tier: l.class || item.available_classes?.[0] || 'Standard',
            transferBufferMin: lIdx < item.legs.length - 1 ? Number(l.transfer_buffer_min || 35) : 0,
            notes: l.notes || `Verified ${lMode} segment`,
          };
        })
      : [
          {
            id: `${item.id || idx}-leg-0`,
            index: 0,
            mode,
            trainNumber: item.train_number || item.number,
            carrier: `${item.name || item.train_name || 'Express'} (${item.number || item.train_number || mode.toUpperCase()})`,
            from: {
              code: srcCode,
              name: item.depStation || sourceMeta?.station_name || srcCode,
              lat: sLat,
              lng: sLng,
              elevation: '—',
              departure: item.depTime || '—',
            },
            to: {
              code: dstCode,
              name: item.arrStation || destMeta?.station_name || dstCode,
              lat: dLat,
              lng: dLng,
              elevation: '—',
              arrival: item.arrTime || '—',
            },
            distanceKm: Math.round(Number(item.distanceKm || topLevelDistanceKm || 480)),
            durationMin,
            costInr: fare,
            tier: item.available_classes?.[0] || 'Standard',
            transferBufferMin: 0,
            notes: item.running_days ? `Runs: ${item.running_days}` : 'Verified scheduled corridor',
          },
        ];

  const defaultClassesByMode =
    mode === 'air'
      ? ['Economy', 'Premium Economy', 'Business']
      : mode === 'road'
      ? ['AC Seater', 'Volvo AC', 'Semi-Sleeper']
      : mode === 'transit'
      ? ['Standard Deck', 'Premium', 'Deluxe']
      : ['SL', '3A', '2A', '1A'];

  const totalLegCost = normalizedLegs.reduce((sum, l) => sum + Number(l.costInr || 0), 0);
  const totalLegDuration = normalizedLegs.reduce(
    (sum, l) => sum + Number(l.durationMin || 0) + Number(l.transferBufferMin || 0),
    0
  );

  return {
    id: `live-${item.id || item.train_number || idx}-${mode}`,
    name: `${item.depStation || srcCode} → ${item.arrStation || dstCode}`,
    tagline: `${item.name || item.train_name || mode.toUpperCase()} • ${item.route_type || (normalizedLegs.length > 1 ? 'Multi-Modal' : 'Direct')}`,
    badge: item.route_type === 'Connecting' ? 'Multi-Modal Transfer' : `Verified ${mode.toUpperCase()}`,
    tier: item.service_type || (mode === 'air' ? 'Priority Air' : 'Standard'),
    categoryTag: normalizedLegs.length > 1 ? 'Multi-Modal' : 'Direct',
    serviceNumber: item.train_number || item.number || item.flight_number || 'SVC',
    isBookableTrain: mode === 'rail' && normalizedLegs.length === 1 && Boolean(item.train_number || item.number),
    classes: item.available_classes?.length ? item.available_classes : defaultClassesByMode,
    availableClasses: item.available_classes?.length ? item.available_classes : defaultClassesByMode,
    origin: {
      code: srcCode,
      city: item.depStation || sourceMeta?.city || srcCode,
      country: 'India',
      lat: sLat,
      lng: sLng,
      elevation: '—',
    },
    destination: {
      code: dstCode,
      city: item.arrStation || destMeta?.city || dstCode,
      country: 'India',
      lat: dLat,
      lng: dLng,
      elevation: '—',
    },
    totalDistanceKm: normalizedLegs.reduce((s, l) => s + (l.distanceKm || 0), 0),
    totalDurationMin: totalLegDuration > 0 ? totalLegDuration : durationMin,
    estimatedCostInr: totalLegCost > 0 ? totalLegCost : fare,
    reliabilityScore: 96.4,
    cameraFocus: {
      lat: (sLat + dLat) / 2,
      lng: (sLng + dLng) / 2,
      distance: 6.4,
    },
    legs: normalizedLegs,
  };
}

function getLocalTomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseLocationTokens(raw) {
  const full = String(raw || '').trim().toLowerCase();
  const codeMatch = full.match(/\(([a-z0-9]{2,6})\)/i);
  const code = codeMatch ? codeMatch[1].toLowerCase() : '';
  const city = full.replace(/\([^)]*\)/g, '').trim();
  return { full, city, code };
}

function matchesLocationEndpoint(endpoint, routeName, queryRaw) {
  const { full, city, code } = parseLocationTokens(queryRaw);
  if (!full) return true;
  const epCity = String(endpoint?.city || '').toLowerCase();
  const epCode = String(endpoint?.code || '').toLowerCase();
  const rName = String(routeName || '').toLowerCase();
  return (
    epCity.includes(full) ||
    epCode === full ||
    (city && (epCity.includes(city) || rName.includes(city))) ||
    (code && epCode === code)
  );
}

/**
 * Unified hook powering Multi-Modal Search, Route Comparison, AI Forecast Intelligence,
 * Live Train Tracking, and Phase 3 3D Route Explorer.
 */
export function useMultiModalSearch(initialParams = {}) {
  const { isAuthenticated } = useAuth();
  const initialModeParam = initialParams.mode || 'all';
  const hasExplicitEndpoints = Boolean(initialParams.from && initialParams.to);
  const [routes, setRoutes] = useState(() =>
    hasExplicitEndpoints ? [] : EXTENDED_MULTIMODAL_ROUTES
  );
  const [selectedRouteId, setSelectedRouteId] = useState(
    initialParams.corridor && EXTENDED_MULTIMODAL_ROUTES.some((r) => r.id === initialParams.corridor)
      ? initialParams.corridor
      : hasExplicitEndpoints
      ? null
      : EXTENDED_MULTIMODAL_ROUTES[0].id
  );
  const [activeLegIndex, setActiveLegIndex] = useState(0);
  const [selectedWaypoint, setSelectedWaypoint] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Search inputs
  const [originQuery, setOriginQuery] = useState(initialParams.from || '');
  const [destinationQuery, setDestinationQuery] = useState(initialParams.to || '');
  const [departureDate, setDepartureDate] = useState(
    initialParams.date || getLocalTomorrowISO()
  );
  const [passengers, setPassengers] = useState(Math.min(9, Math.max(1, Number(initialParams.passengers) || 1)));
  const [activeModes, setActiveModes] = useState(() =>
    initialModeParam && initialModeParam !== 'all'
      ? [initialModeParam]
      : ['rail', 'air', 'road', 'transit']
  );
  const [sortBy, setSortBy] = useState('recommended'); // 'recommended' | 'fastest' | 'cheapest' | 'fewest_transfers'
  const [cameraTarget, setCameraTarget] = useState(() =>
    computeCorridorCamera(EXTENDED_MULTIMODAL_ROUTES[0])
  );

  // Network & intelligence state
  const [isLoading, setIsLoading] = useState(false);
  const [dataSource, setDataSource] = useState(hasExplicitEndpoints ? 'live' : 'curated'); // 'live' | 'curated'
  const [searchMessage, setSearchMessage] = useState('');
  const [searchError, setSearchError] = useState('');
  const [hasSearched, setHasSearched] = useState(hasExplicitEndpoints);
  const [forecasts, setForecasts] = useState(null);
  const [isForecastLoading, setIsForecastLoading] = useState(false);
  const [liveTrainStatus, setLiveTrainStatus] = useState(null);
  const [isLiveStatusLoading, setIsLiveStatusLoading] = useState(false);

  // Sync hook state when URL / caller initialParams change across client-side navigation
  useEffect(() => {
    if (initialParams.from !== undefined) setOriginQuery(initialParams.from || '');
    if (initialParams.to !== undefined) setDestinationQuery(initialParams.to || '');
    if (initialParams.date) setDepartureDate(initialParams.date);
    if (initialParams.passengers !== undefined) {
      setPassengers(Math.min(9, Math.max(1, Number(initialParams.passengers) || 1)));
    }
    if (initialParams.mode && initialParams.mode !== 'all') {
      setActiveModes([initialParams.mode]);
    }
    if (initialParams.corridor && EXTENDED_MULTIMODAL_ROUTES.some((r) => r.id === initialParams.corridor)) {
      setSelectedRouteId(initialParams.corridor);
    }
  }, [
    initialParams.from,
    initialParams.to,
    initialParams.date,
    initialParams.passengers,
    initialParams.mode,
    initialParams.corridor,
  ]);

  // Filter, deduplicate & sort routes cleanly
  const filteredRoutes = useMemo(() => {
    const seenIds = new Set();
    const list = routes.filter((route) => {
      if (!route?.id || seenIds.has(route.id)) return false;
      seenIds.add(route.id);
      const matchesMode =
        activeModes.length === 0 ||
        route.legs.some((leg) => activeModes.includes(leg.mode));
      if (dataSource === 'live') {
        return matchesMode;
      }
      const matchesOrigin = matchesLocationEndpoint(route.origin, route.name, originQuery);
      const matchesDest = matchesLocationEndpoint(route.destination, route.name, destinationQuery);
      return matchesOrigin && matchesDest && matchesMode;
    });

    const sorted = [...list];
    if (sortBy === 'fastest') {
      sorted.sort((a, b) => a.totalDurationMin - b.totalDurationMin);
    } else if (sortBy === 'cheapest') {
      sorted.sort((a, b) => a.estimatedCostInr - b.estimatedCostInr);
    } else if (sortBy === 'fewest_transfers') {
      sorted.sort((a, b) => a.legs.length - b.legs.length);
    }
    return sorted;
  }, [routes, originQuery, destinationQuery, activeModes, sortBy]);

  const activeRoute = useMemo(() => {
    return (
      filteredRoutes.find((r) => r.id === selectedRouteId) ||
      filteredRoutes[0] ||
      null
    );
  }, [filteredRoutes, selectedRouteId]);

  const alternativeRoutes = useMemo(() => {
    if (!activeRoute) return [];
    return filteredRoutes.filter((r) => r.id !== activeRoute.id).slice(0, 3);
  }, [filteredRoutes, activeRoute]);

  // Reset leg scrubber and update angled corridor camera when activeRoute changes
  useEffect(() => {
    setActiveLegIndex(0);
    setSelectedWaypoint(null);
    setIsPlaying(false);
    setLiveTrainStatus(null);
    if (activeRoute) {
      setCameraTarget(computeCorridorCamera(activeRoute));
    }
  }, [activeRoute?.id]);

  // Fetch AI Forecasts (Delay, Crowd, Occupancy, Fare) for the activeRoute
  useEffect(() => {
    if (!activeRoute) {
      setForecasts(null);
      return undefined;
    }

    let cancelled = false;
    const loadForecasts = async () => {
      setIsForecastLoading(true);
      const heuristic = buildHeuristicForecasts(activeRoute, { travelDate: departureDate });

      if (!isAuthenticated) {
        if (!cancelled) {
          setForecasts(heuristic);
          setIsForecastLoading(false);
        }
        return;
      }

      try {
        const primaryLeg = activeRoute.legs?.[0];
        const [delayRes, fareRes, crowdRes, occRes] = await Promise.allSettled([
          aiApi.predictDelay({
            train_number: activeRoute.serviceNumber || '12005',
            route: `${activeRoute.origin.code}-${activeRoute.destination.code}`,
          }),
          aiApi.predictFare({
            source: activeRoute.origin.code,
            destination: activeRoute.destination.code,
            class_code: activeRoute.availableClasses?.[0] || '3A',
            current_fare: activeRoute.estimatedCostInr,
          }),
          aiApi.predictCrowd({
            station_code: activeRoute.origin.code,
            hour_of_day: 9,
          }),
          aiApi.predictOccupancy({
            train_number: activeRoute.serviceNumber || '12005',
            class_code: activeRoute.availableClasses?.[0] || '3A',
          }),
        ]);

        if (cancelled) return;

        const dData = delayRes.status === 'fulfilled' ? delayRes.value.data : null;
        const fData = fareRes.status === 'fulfilled' ? fareRes.value.data : null;
        const cData = crowdRes.status === 'fulfilled' ? crowdRes.value.data : null;
        const oData = occRes.status === 'fulfilled' ? occRes.value.data : null;

        const hasLive = Boolean(dData || fData || cData || oData);

        setForecasts({
          ...heuristic,
          source: hasLive ? 'live-ai' : 'heuristic',
          delay: dData
            ? {
                riskLevel: (dData.delay_probability ?? 20) > 35 ? 'High' : (dData.delay_probability ?? 20) > 20 ? 'Moderate' : 'Low',
                probability: Math.round(dData.delay_probability ?? heuristic.delay.probability),
                expectedArrivalDelayMins: Math.round(dData.expected_arrival_delay_mins ?? heuristic.delay.expectedArrivalDelayMins),
                expectedDepartureDelayMins: Math.round(dData.expected_departure_delay_mins ?? heuristic.delay.expectedDepartureDelayMins),
                confidence: dData.confidence != null
                  ? (Number(dData.confidence) <= 1 ? Math.round(Number(dData.confidence) * 100) : Math.round(Number(dData.confidence)))
                  : heuristic.delay.confidence,
                explanation: primaryLeg?.notes || heuristic.delay.explanation,
              }
            : heuristic.delay,
          crowd: cData
            ? {
                level: cData.crowd_level || heuristic.crowd.level,
                expectedPercent: Math.round(cData.expected_crowd_percent ?? heuristic.crowd.expectedPercent),
                platformCongestionPercent: Math.round(cData.platform_congestion_percent ?? heuristic.crowd.platformCongestionPercent),
                peakTimeAlert: Boolean(cData.peak_time_alert),
              }
            : heuristic.crowd,
          occupancy: oData
            ? {
                percent: Math.round(oData.coach_occupancy_percent ?? oData.predicted_occupancy ?? heuristic.occupancy.percent),
                availabilityProbability: Math.round(oData.availability_probability ?? heuristic.occupancy.availabilityProbability),
                seatDemand: oData.seat_demand || heuristic.occupancy.seatDemand,
                status: oData.expected_waiting_list || oData.status || heuristic.occupancy.status,
              }
            : heuristic.occupancy,
          fare: fData
            ? {
                currentFare: activeRoute.estimatedCostInr,
                forecasted7d: Math.round(fData.forecasted_fare_7d ?? heuristic.fare.forecasted7d),
                deltaPercent: Math.round(
                  (((fData.forecasted_fare_7d ?? heuristic.fare.forecasted7d) - activeRoute.estimatedCostInr) /
                    Math.max(1, activeRoute.estimatedCostInr)) *
                    100
                ),
                demandLevel: fData.demand_level || heuristic.fare.demandLevel,
                recommendation: fData.recommendation || heuristic.fare.recommendation,
              }
            : heuristic.fare,
        });
      } catch {
        if (!cancelled) setForecasts(heuristic);
      } finally {
        if (!cancelled) setIsForecastLoading(false);
      }
    };

    loadForecasts();
    return () => {
      cancelled = true;
    };
  }, [activeRoute?.id, departureDate, isAuthenticated]);

  // Auto-advance journey scrubber when playing
  useEffect(() => {
    if (!isPlaying || !activeRoute || activeRoute.legs.length === 0) return undefined;
    const timer = setInterval(() => {
      setActiveLegIndex((prev) => {
        const next = prev + 1;
        if (next >= activeRoute.legs.length) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
    }, 3200);
    return () => clearInterval(timer);
  }, [isPlaying, activeRoute]);

  const toggleMode = useCallback((modeId) => {
    setActiveModes((prev) => {
      if (prev.includes(modeId)) {
        return prev.length === 1 ? prev : prev.filter((m) => m !== modeId);
      }
      return [...prev, modeId];
    });
  }, []);

  const selectRoute = useCallback((routeId) => {
    setSelectedRouteId(routeId);
    setSelectedWaypoint(null);
  }, []);

  const focusWaypoint = useCallback((waypoint) => {
    setSelectedWaypoint(waypoint);
    if (waypoint && typeof waypoint.lat === 'number' && typeof waypoint.lng === 'number') {
      setCameraTarget({
        lat: Math.max(-75, waypoint.lat - 2.4),
        lng: waypoint.lng + 2.6,
        distance: 4.35,
        _ts: Date.now(),
      });
    }
  }, []);

  const focusPreset = useCallback((presetId) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setCameraTarget({
        lat: preset.lat,
        lng: preset.lng,
        distance: preset.distance,
        _ts: Date.now(),
      });
    }
  }, []);

  const searchMultiModalRoutes = useCallback(async (overrideParams = {}) => {
    const nextOrigin = (overrideParams.origin ?? originQuery).trim();
    const nextDest = (overrideParams.destination ?? destinationQuery).trim();
    const nextDate = overrideParams.date ?? departureDate;
    const nextModes = overrideParams.modes ?? activeModes;
    const nextPassengers = overrideParams.passengers ?? passengers;

    setSearchError('');
    setHasSearched(true);

    if (nextOrigin && nextDest && nextOrigin.toLowerCase() === nextDest.toLowerCase()) {
      setSearchError('Departure and destination locations cannot be identical.');
      return;
    }

    if (!nextOrigin || !nextDest) {
      if (nextDest) {
        const matchedToDest = EXTENDED_MULTIMODAL_ROUTES.filter((r) =>
          matchesLocationEndpoint(r.destination, r.name, nextDest)
        );
        if (matchedToDest.length > 0) {
          setRoutes(matchedToDest);
          setSelectedRouteId(matchedToDest[0].id);
          setDataSource('curated');
          setSearchMessage(
            `Showing ${matchedToDest.length} suggested route(s) to ${nextDest}. Enter a departure city for exact live schedules.`
          );
          return;
        }
      }
      setRoutes(EXTENDED_MULTIMODAL_ROUTES);
      setSelectedRouteId(EXTENDED_MULTIMODAL_ROUTES[0]?.id || null);
      setDataSource('curated');
      setSearchMessage(
        nextDest
          ? `Showing available corridors. Enter a departure city to check live schedules to ${nextDest}.`
          : 'Showing verified corridors across available hubs.'
      );
      return;
    }

    setIsLoading(true);
    setSearchMessage('');
    try {
      const res = await travelApi.searchRoutes({
        source: nextOrigin,
        destination: nextDest,
        departureDate: nextDate,
        transportMode: nextModes.length === 4 ? 'all' : nextModes[0],
        passengers: nextPassengers,
      });

      const data = res?.data;
      const items = data?.allTransports || [
        ...(data?.trains || []),
        ...(data?.flights || []),
        ...(data?.buses || []),
        ...(data?.ferries || []),
      ];

      if (Array.isArray(items) && items.length > 0) {
        const normalized = items.map((item, idx) =>
          normalizeBackendTransport(
            item,
            idx,
            data.sourceStation || data.source,
            data.destStation || data.destination,
            data.distanceKm
          )
        );
        setRoutes(normalized);
        setSelectedRouteId(normalized[0].id);
        setDataSource('live');
        setSearchMessage(`Synced ${normalized.length} verified routes from Aveora backend.`);
      } else {
        const matchedCurated = EXTENDED_MULTIMODAL_ROUTES.filter(
          (r) =>
            matchesLocationEndpoint(r.origin, r.name, nextOrigin) &&
            matchesLocationEndpoint(r.destination, r.name, nextDest)
        );
        setRoutes(matchedCurated);
        setSelectedRouteId(matchedCurated[0]?.id || null);
        setDataSource(matchedCurated.length > 0 ? 'curated' : 'live');
        setSearchMessage(
          matchedCurated.length > 0
            ? `Showing ${matchedCurated.length} curated corridor(s) matching ${nextOrigin} → ${nextDest}.`
            : `No direct or connecting schedules matched between ${nextOrigin} and ${nextDest} on ${nextDate}.`
        );
      }
    } catch (err) {
      const status = err?.response?.status;
      const serverMsg = err?.response?.data?.message;
      const matchedCurated = EXTENDED_MULTIMODAL_ROUTES.filter(
        (r) =>
          matchesLocationEndpoint(r.origin, r.name, nextOrigin) &&
          matchesLocationEndpoint(r.destination, r.name, nextDest)
      );
      if (matchedCurated.length > 0) {
        setRoutes(matchedCurated);
        setSelectedRouteId(matchedCurated[0].id);
        setDataSource('curated');
        setSearchMessage(`Showing curated corridor for ${nextOrigin} → ${nextDest}.`);
      } else if (status >= 400 && status < 500) {
        setRoutes([]);
        setSelectedRouteId(null);
        setDataSource('live');
        setSearchError(serverMsg || `No verified transit station resolved for "${nextOrigin}" or "${nextDest}".`);
      } else {
        setRoutes([]);
        setSelectedRouteId(null);
        setDataSource('curated');
        setSearchError(serverMsg || 'Unable to reach route search service.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [originQuery, destinationQuery, departureDate, activeModes, passengers]);

  const fetchLiveTrainTracking = useCallback(
    async (trainNumber) => {
      const targetNum = trainNumber || activeRoute?.serviceNumber || '12005';
      setIsLiveStatusLoading(true);
      try {
        const res = await travelApi.getLiveTrainStatus(targetNum, {
          journeyDate: departureDate,
        });
        if (res?.data && Array.isArray(res.data.timeline)) {
          const d = res.data;
          const ls = d.live_status || {};
          const adaptedTimeline = d.timeline.map((s) => ({
            ...s,
            status: s.status || (s.is_current ? 'At Station' : s.is_completed ? 'Departed' : 'Scheduled'),
            expected_arrival: s.expected_arrival || s.actual_arr || s.scheduled_arr || s.arrival_time || s.departure_time,
          }));
          const activeDays = Array.isArray(d.weekly_running_days)
            ? d.weekly_running_days.filter((wd) => wd.runs).map((wd) => wd.day)
            : d.runs_on;
          setLiveTrainStatus({
            ...d,
            current_station: d.current_station || ls.current_station_name || ls.current_station_code,
            running_status: d.running_status || ls.delay_text || ls.status,
            runs_on: activeDays,
            timeline: adaptedTimeline,
            source: 'live',
          });
        } else {
          setLiveTrainStatus(buildFallbackTrainStatus(targetNum, activeRoute));
        }
      } catch {
        setLiveTrainStatus(buildFallbackTrainStatus(targetNum, activeRoute));
      } finally {
        setIsLiveStatusLoading(false);
      }
    },
    [activeRoute, departureDate]
  );

  const lookupStations = useCallback(async (query) => {
    const q = String(query || '').trim();
    if (!q) return STATION_DIRECTORY.slice(0, 6);

    try {
      const res = await travelApi.searchStations(q);
      if (Array.isArray(res?.data) && res.data.length > 0) {
        return res.data;
      }
    } catch {
      // Fall back to local directory
    }

    const lower = q.toLowerCase();
    return STATION_DIRECTORY.filter(
      (s) =>
        s.station_code.toLowerCase().includes(lower) ||
        s.station_name.toLowerCase().includes(lower) ||
        s.city.toLowerCase().includes(lower) ||
        s.state.toLowerCase().includes(lower)
    ).slice(0, 8);
  }, []);

  const resetFilters = useCallback(() => {
    setOriginQuery('');
    setDestinationQuery('');
    setDepartureDate(getLocalTomorrowISO());
    setPassengers(1);
    setActiveModes(['rail', 'air', 'road', 'transit']);
    setSortBy('recommended');
    setRoutes(EXTENDED_MULTIMODAL_ROUTES);
    setSelectedRouteId(EXTENDED_MULTIMODAL_ROUTES[0].id);
    setSelectedWaypoint(null);
    setSearchMessage('');
    setSearchError('');
    setHasSearched(false);
  }, []);

  return {
    routes: filteredRoutes,
    allRoutes: routes,
    activeRoute,
    alternativeRoutes,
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
    setActiveModes,
    toggleMode,
    sortBy,
    setSortBy,
    cameraTarget,
    selectRoute,
    focusWaypoint,
    focusPreset,
    searchMultiModalRoutes,
    fetchLiveTrainTracking,
    lookupStations,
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
    setLiveTrainStatus,
  };
}
