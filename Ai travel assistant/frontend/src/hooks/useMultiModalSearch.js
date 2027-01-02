import { useState, useEffect, useMemo, useCallback } from 'react';
import { travelApi, transportApi, aiApi } from '../services/api';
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

  const hasSrcCoords =
    item.source_lat != null || (sourceMeta?.latitude != null && sourceMeta?.longitude != null);
  const hasDstCoords =
    item.dest_lat != null || (destMeta?.latitude != null && destMeta?.longitude != null);
  const sLat = Number(item.source_lat ?? sourceMeta?.latitude ?? 22.5);
  const sLng = Number(item.source_lng ?? sourceMeta?.longitude ?? 78.9);
  const dLat = Number(item.dest_lat ?? destMeta?.latitude ?? sLat);
  const dLng = Number(item.dest_lng ?? destMeta?.longitude ?? sLng);

  const srcCode = item.source_station_code || item.source_code || sourceMeta?.station_code || 'ORG';
  const dstCode = item.destination_station_code || item.destination_code || destMeta?.station_code || 'DST';

  const durationMin = item.duration_hours
    ? Math.round(Number(item.duration_hours) * 60)
    : Number(item.durationMin || 0);

  const fare = Number(item.price || item.fare_inr || item.fare || 0);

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
    mode,
    provider: item.operator || item.airline || item.train_name || item.name || normalizedLegs[0]?.carrier || 'Verified Carrier',
    hasCoordinates: hasSrcCoords && hasDstCoords && !(Math.abs(sLat - dLat) < 0.001 && Math.abs(sLng - dLng) < 0.001),
    name: `${item.depStation || srcCode} → ${item.arrStation || dstCode}`,
    tagline: `${item.name || item.train_name || mode.toUpperCase()} • ${item.route_type || (normalizedLegs.length > 1 ? 'Multi-Modal' : 'Direct')}`,
    badge: item.route_type === 'Connecting' ? 'Multi-Modal Transfer' : `Verified ${mode.toUpperCase()}`,
    tier: item.service_type || (mode === 'air' ? 'Priority Air' : 'Standard'),
    categoryTag: normalizedLegs.length > 1 ? 'Multi-Modal' : 'Direct',
    serviceNumber: item.train_number || item.number || item.flight_number || 'SVC',
    departureTime: item.depTime || normalizedLegs[0]?.from?.departure || '—',
    arrivalTime: item.arrTime || normalizedLegs[normalizedLegs.length - 1]?.to?.arrival || '—',
    transfersCount: Math.max(0, normalizedLegs.length - 1),
    availability: item.availability || item.seat_availability || item.status || (mode === 'rail' ? 'Available for In-App Rail Booking' : 'Schedule Verified'),
    fareSource: item.fare_source || item.data_source || (mode === 'rail' ? 'Verified Rail Schedule' : 'Verified Route Registry'),
    runningDays: item.running_days || 'Daily / Scheduled',
    bookingStatus: item.booking_status || (mode === 'rail' && normalizedLegs.length === 1 ? 'Bookable Now' : 'Schedule Listed'),
    isBookableTrain: mode === 'rail' && normalizedLegs.length === 1 && Boolean(item.train_number || item.number),
    raw: item,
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

/**
 * Normalize a record from `/api/transport/search` into the same canonical route schema.
 */
function normalizeTransportRegistryItem(item, idx, originMeta, destMeta) {
  const tType = String(item.transport_type || 'train').toLowerCase();
  const mode =
    tType === 'flight' ? 'air' : tType === 'bus' || tType === 'cab' ? 'road' : 'rail';
  const operatorName = item.operator?.operator_name || item.service_name || 'Verified Carrier';
  const srcName = item.departure_location || originMeta?.name || 'Origin';
  const dstName = item.arrival_location || destMeta?.name || 'Destination';
  const srcCode = originMeta?.code || srcName.slice(0, 3).toUpperCase();
  const dstCode = destMeta?.code || dstName.slice(0, 3).toUpperCase();
  const sLat = Number(originMeta?.latitude ?? 22.5);
  const sLng = Number(originMeta?.longitude ?? 78.9);
  const dLat = Number(destMeta?.latitude ?? sLat);
  const dLng = Number(destMeta?.longitude ?? sLng);
  const durationMin = Number(item.duration_minutes || 0);
  const fare = Number(item.total_price ?? item.base_fare ?? 0);
  const serviceNum = item.service_number || item.train_number || String(item.id || idx);
  const isEnquiryOnly = item.is_bookable === false;
  const availLabel =
    item.available_seats != null
      ? `${item.available_seats} seats available`
      : item.availability_status || (isEnquiryOnly ? 'Schedule Listed' : 'Available');

  const legs = Array.isArray(item.legs) && item.legs.length > 0
    ? item.legs.map((l, lIdx) => ({
        id: `reg-${item.id || idx}-leg-${lIdx}`,
        index: lIdx,
        mode: l.mode === 'flight' ? 'air' : l.mode === 'bus' || l.mode === 'cab' ? 'road' : 'rail',
        trainNumber: l.service_number || serviceNum,
        carrier: l.service_name || operatorName,
        from: {
          code: srcCode,
          name: l.departure_location || srcName,
          lat: sLat,
          lng: sLng,
          elevation: '—',
          departure: l.departure_time || item.departure_time || '—',
        },
        to: {
          code: dstCode,
          name: l.arrival_location || dstName,
          lat: dLat,
          lng: dLng,
          elevation: '—',
          arrival: l.arrival_time || item.arrival_time || '—',
        },
        distanceKm: Math.round(Number(item.distance_km || 350) / item.legs.length),
        durationMin: Number(l.duration_minutes || Math.round(durationMin / item.legs.length)),
        costInr: Number(l.fare || Math.round(fare / item.legs.length)),
        tier: 'Standard',
        transferBufferMin: 0,
        notes: 'Verified Transport Registry',
      }))
    : [
        {
          id: `reg-${item.id || idx}-leg-0`,
          index: 0,
          mode,
          trainNumber: serviceNum,
          carrier: `${item.service_name || operatorName}`,
          from: {
            code: srcCode,
            name: srcName,
            lat: sLat,
            lng: sLng,
            elevation: '—',
            departure: item.departure_time || '—',
          },
          to: {
            code: dstCode,
            name: dstName,
            lat: dLat,
            lng: dLng,
            elevation: '—',
            arrival: item.arrival_time || '—',
          },
          distanceKm: Number(item.distance_km || 350),
          durationMin,
          costInr: fare,
          tier: tType.toUpperCase(),
          transferBufferMin: 0,
          notes: item.cancellation_policy || 'Verified Transport Registry',
        },
      ];

  return {
    id: `reg-${item.id || idx}-${mode}`,
    mode,
    provider: operatorName,
    hasCoordinates: !(Math.abs(sLat - dLat) < 0.001 && Math.abs(sLng - dLng) < 0.001),
    name: `${srcName} → ${dstName}`,
    tagline: `${item.service_name || operatorName} • ${tType.toUpperCase()}`,
    badge: isEnquiryOnly ? 'Schedule Reference' : `Verified ${tType.toUpperCase()}`,
    tier: item.service_type || tType.toUpperCase(),
    categoryTag: legs.length > 1 ? 'Multi-Modal' : 'Direct',
    serviceNumber: serviceNum,
    departureTime: item.departure_time || '—',
    arrivalTime: item.arrival_time || '—',
    transfersCount: Math.max(0, legs.length - 1),
    availability: availLabel,
    fareSource: item.data_source || 'Verified Transport Registry',
    runningDays: 'Scheduled',
    bookingStatus: isEnquiryOnly ? 'Schedule Listed' : 'Bookable Now',
    isBookableTrain: mode === 'rail' && legs.length === 1 && !isEnquiryOnly && /^\d{4,6}$/.test(String(serviceNum)),
    isTransportService: true,
    transportServiceId: item.id,
    classes: mode === 'air' ? ['Economy', 'Business'] : mode === 'road' ? ['Standard', 'AC'] : ['SL', '3A', '2A', '1A'],
    availableClasses: mode === 'air' ? ['Economy', 'Business'] : mode === 'road' ? ['Standard', 'AC'] : ['SL', '3A', '2A', '1A'],
    origin: {
      code: srcCode,
      city: srcName,
      country: 'India',
      lat: sLat,
      lng: sLng,
      elevation: '—',
    },
    destination: {
      code: dstCode,
      city: dstName,
      country: 'India',
      lat: dLat,
      lng: dLng,
      elevation: '—',
    },
    totalDistanceKm: Number(item.distance_km || 350),
    totalDurationMin: durationMin,
    estimatedCostInr: fare,
    reliabilityScore: 96.0,
    cameraFocus: {
      lat: (sLat + dLat) / 2,
      lng: (sLng + dLng) / 2,
      distance: 6.4,
    },
    legs,
    raw: item,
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
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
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
  const [cameraTarget, setCameraTarget] = useState({ lat: 22.5, lng: 78.9, distance: 7.4 });

  // Network & intelligence state
  const [isLoading, setIsLoading] = useState(false);
  const [dataSource, setDataSource] = useState('live'); // 'live'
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

      if (!isAuthenticated) {
        if (!cancelled) {
          setForecasts(null);
          setIsForecastLoading(false);
        }
        return;
      }

      try {
        const primaryLeg = activeRoute.legs?.[0];
        const [delayRes, fareRes, crowdRes, occRes] = await Promise.allSettled([
          activeRoute.serviceNumber && activeRoute.serviceNumber !== 'SVC'
            ? aiApi.predictDelay({
                train_number: activeRoute.serviceNumber,
                route: `${activeRoute.origin.code}-${activeRoute.destination.code}`,
              })
            : Promise.reject(new Error('No service number')),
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
                expectedArrivalDelayMins: dData.expected_arrival_delay_mins != null ? Math.round(dData.expected_arrival_delay_mins) : null,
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
      setRoutes([]);
      setSelectedRouteId(null);
      setDataSource('live');
      setSearchError('Enter both origin and destination to search live schedules.');
      return;
    }

    setIsLoading(true);
    setSearchMessage('');
    try {
      const modeParam = nextModes.length === 1 ? nextModes[0] : 'all';
      const registryTypeParam =
        modeParam === 'air'
          ? 'flight'
          : modeParam === 'road'
          ? 'bus'
          : modeParam === 'rail'
          ? 'train'
          : 'all';

      const [travelResult, registryResult] = await Promise.allSettled([
        travelApi.searchRoutes({
          source: nextOrigin,
          destination: nextDest,
          departureDate: nextDate,
          transportMode: modeParam,
          passengers: nextPassengers,
        }),
        transportApi.search({
          origin: nextOrigin,
          destination: nextDest,
          departure_date: nextDate,
          transport_type: registryTypeParam,
          passengers: nextPassengers,
        }),
      ]);

      const merged = [];
      const seenKeys = new Set();

      if (travelResult.status === 'fulfilled') {
        const data = travelResult.value?.data;
        const items = data?.allTransports || [
          ...(data?.trains || []),
          ...(data?.flights || []),
          ...(data?.buses || []),
          ...(data?.ferries || []),
        ];
        if (Array.isArray(items)) {
          items.forEach((item, idx) => {
            const norm = normalizeBackendTransport(
              item,
              idx,
              data.sourceStation || data.source,
              data.destStation || data.destination,
              data.distanceKm
            );
            const dedupKey = `${norm.mode}|${String(norm.serviceNumber || norm.provider).toLowerCase()}|${norm.departureTime}`;
            if (!seenKeys.has(dedupKey)) {
              seenKeys.add(dedupKey);
              merged.push(norm);
            }
          });
        }
      }

      if (registryResult.status === 'fulfilled') {
        const regData = registryResult.value;
        const regItems = Array.isArray(regData?.results) ? regData.results : [];
        regItems.forEach((item, idx) => {
          const norm = normalizeTransportRegistryItem(
            item,
            idx,
            regData.originCity,
            regData.destinationCity
          );
          const dedupKey = `${norm.mode}|${String(norm.serviceNumber || norm.provider).toLowerCase()}|${norm.departureTime}`;
          const nameKey = `${norm.mode}|${String(norm.tagline || '').toLowerCase()}`;
          if (!seenKeys.has(dedupKey) && !seenKeys.has(nameKey)) {
            seenKeys.add(dedupKey);
            seenKeys.add(nameKey);
            merged.push(norm);
          }
        });
      }

      if (merged.length > 0) {
        setRoutes(merged);
        setSelectedRouteId(merged[0].id);
        setDataSource('live');
        setSearchMessage(`Synced ${merged.length} verified routes from Aveora transport & rail services.`);
      } else {
        setRoutes([]);
        setSelectedRouteId(null);
        setDataSource('live');
        setSearchMessage(
          `No direct or connecting schedules matched between ${nextOrigin} and ${nextDest} on ${nextDate}.`
        );
      }
    } catch (err) {
      const serverMsg = err?.response?.data?.message;
      setRoutes([]);
      setSelectedRouteId(null);
      setDataSource('live');
      setSearchError(serverMsg || 'Unable to reach route search service.');
    } finally {
      setIsLoading(false);
    }
  }, [originQuery, destinationQuery, departureDate, activeModes, passengers]);

  const fetchLiveTrainTracking = useCallback(
    async (trainNumber) => {
      const targetNum = trainNumber || activeRoute?.serviceNumber;
      if (!targetNum || targetNum === 'SVC') {
        setLiveTrainStatus(null);
        return;
      }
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
          setLiveTrainStatus(null);
        }
      } catch {
        setLiveTrainStatus(null);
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
    setRoutes([]);
    setSelectedRouteId(null);
    setSelectedWaypoint(null);
    setCameraTarget({ lat: 22.5, lng: 78.9, distance: 7.4 });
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
