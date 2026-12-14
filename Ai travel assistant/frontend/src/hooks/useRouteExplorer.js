import { useState, useEffect, useMemo, useCallback } from 'react';
import { travelApi } from '../services/api';
import { CAMERA_PRESETS } from '../data/routeExplorerData';

/**
 * Normalizes backend Express/FastAPI route payloads into the Route Explorer schema.
 */
function normalizeRoute(raw, index = 0) {
  if (!raw) return null;
  // Normalize flat train / transport records from /travel/routes/search
  const hasLegs = Array.isArray(raw.legs) && raw.legs.length > 0;
  const fallbackLegs = !hasLegs
    ? [{
        id: `${raw.id || index}-leg-0`,
        index: 0,
        mode: String(raw.mode || raw.type || 'rail').toLowerCase().includes('flight')
          ? 'air'
          : String(raw.mode || raw.type || '').toLowerCase().includes('bus')
          ? 'road'
          : String(raw.mode || raw.type || '').toLowerCase().includes('ferry')
          ? 'transit'
          : 'rail',
        trainNumber: raw.train_number || raw.number,
        carrier: raw.train_name || raw.name || raw.operator || 'Express Service',
        from: {
          code: raw.from || raw.source_station || raw.depCode || 'ORG',
          name: raw.depStation || raw.from || 'Origin',
          lat: Number(raw.from_lat ?? 28.6139),
          lng: Number(raw.from_lng ?? 77.209),
          departure: raw.departure_time || raw.depTime || '—',
        },
        to: {
          code: raw.to || raw.destination_station || raw.arrCode || 'DST',
          name: raw.arrStation || raw.to || 'Destination',
          lat: Number(raw.to_lat ?? 20.2666),
          lng: Number(raw.to_lng ?? 85.8436),
          arrival: raw.arrival_time || raw.arrTime || '—',
        },
        distanceKm: Number(raw.distance_km || raw.distance || 320),
        durationMin: Number(raw.duration_minutes || raw.duration || 360),
        costInr: Number(raw.price || raw.fare || 1200),
      }]
    : raw.legs;

  const firstLeg = fallbackLegs[0];
  const lastLeg = fallbackLegs[fallbackLegs.length - 1];

  return {
    id: raw.id || `api-route-${raw.train_number || index}`,
    name: raw.name || raw.train_name || `${firstLeg.from?.name || 'Origin'} -> ${lastLeg.to?.name || 'Destination'}`,
    tagline: raw.tagline || raw.service_type || 'Live multi-modal transit itinerary',
    badge: raw.badge || 'Live Telemetry',
    tier: raw.tier || 'Verified',
    origin: raw.origin || {
      code: firstLeg.from?.code || 'ORG',
      city: firstLeg.from?.name || 'Origin',
      country: 'India',
      lat: firstLeg.from?.lat ?? 28.6139,
      lng: firstLeg.from?.lng ?? 77.209,
      elevation: firstLeg.from?.elevation || '—',
    },
    destination: raw.destination || {
      code: lastLeg.to?.code || 'DST',
      city: lastLeg.to?.name || 'Destination',
      country: 'India',
      lat: lastLeg.to?.lat ?? 31.1048,
      lng: lastLeg.to?.lng ?? 77.1734,
      elevation: lastLeg.to?.elevation || '—',
    },
    totalDistanceKm: raw.totalDistanceKm ?? fallbackLegs.reduce((acc, l) => acc + (l.distanceKm || 0), 0),
    totalDurationMin: raw.totalDurationMin ?? fallbackLegs.reduce((acc, l) => acc + (l.durationMin || 0), 0),
    estimatedCostInr: raw.estimatedCostInr ?? fallbackLegs.reduce((acc, l) => acc + (l.costInr || 0), 0),
    reliabilityScore: raw.reliabilityScore ?? 97.0,
    cameraFocus: raw.cameraFocus || {
      lat: ((firstLeg.from?.lat ?? 22) + (lastLeg.to?.lat ?? 22)) / 2,
      lng: ((firstLeg.from?.lng ?? 78) + (lastLeg.to?.lng ?? 78)) / 2,
      distance: 6.2,
    },
    legs: fallbackLegs.map((leg, legIdx) => ({
      ...leg,
      id: leg.id || `${raw.id || index}-leg-${legIdx}`,
      index: legIdx,
      mode: leg.mode || 'rail',
    })),
  };
}

/**
 * Data & state hook for Phase 3 Route Explorer.
 * Fetches live routes from the backend database.
 */
export function useRouteExplorer(initialRouteId = null) {
  const [liveCorridors, setLiveCorridors] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(initialRouteId || null);
  const [activeLegIndex, setActiveLegIndex] = useState(0);
  const [selectedWaypoint, setSelectedWaypoint] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Filters & search state
  const [originQuery, setOriginQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');
  const [activeModes, setActiveModes] = useState(['rail', 'air', 'road', 'transit']);
  const [cameraTarget, setCameraTarget] = useState(CAMERA_PRESETS[0] || { lat: 23.5, lng: 78.9, distance: 12 });

  // Network state
  const [isLoading, setIsLoading] = useState(true);
  const [dataSource, setDataSource] = useState('live');
  const [apiError, setApiError] = useState(null);

  // Sync live corridors on mount
  useEffect(() => {
    let cancelled = false;
    const syncCorridors = async () => {
      setIsLoading(true);
      try {
        const res = await travelApi.getCorridors();
        const rawList = res?.data?.corridors || res?.data?.routes || res?.data;
        if (!cancelled && Array.isArray(rawList)) {
          const normalized = rawList.map(normalizeRoute).filter(Boolean);
          setLiveCorridors(normalized);
          setRoutes(normalized);
          setDataSource('live');
          if (normalized.length > 0) {
            setSelectedRouteId((prev) =>
              prev && normalized.some((r) => r.id === prev) ? prev : normalized[0].id
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setApiError(err?.response?.data?.message || 'Unable to load live corridors.');
          setRoutes([]);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    syncCorridors();
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter routes by origin/destination text and active transport modes
  const filteredRoutes = useMemo(() => {
    const oq = originQuery.trim().toLowerCase();
    const dq = destinationQuery.trim().toLowerCase();

    return routes.filter((route) => {
      const matchesOrigin =
        !oq ||
        route.origin.city.toLowerCase().includes(oq) ||
        route.origin.code.toLowerCase().includes(oq) ||
        route.name.toLowerCase().includes(oq);
      const matchesDest =
        !dq ||
        route.destination.city.toLowerCase().includes(dq) ||
        route.destination.code.toLowerCase().includes(dq) ||
        route.name.toLowerCase().includes(dq);
      const matchesMode =
        activeModes.length === 0 ||
        route.legs.some((leg) => activeModes.includes(leg.mode));
      return matchesOrigin && matchesDest && matchesMode;
    });
  }, [routes, originQuery, destinationQuery, activeModes]);

  const activeRoute = useMemo(() => {
    return (
      filteredRoutes.find((r) => r.id === selectedRouteId) ||
      filteredRoutes[0] ||
      null
    );
  }, [filteredRoutes, selectedRouteId]);

  // Keep activeLegIndex valid when route changes
  useEffect(() => {
    setActiveLegIndex(0);
    setSelectedWaypoint(null);
    setIsPlaying(false);
    if (activeRoute?.cameraFocus) {
      setCameraTarget({ ...activeRoute.cameraFocus, _ts: Date.now() });
    }
  }, [activeRoute?.id]);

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
        lat: waypoint.lat,
        lng: waypoint.lng,
        distance: 5.1,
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

  const searchBackendRoutes = useCallback(async () => {
    if (!originQuery.trim() && !destinationQuery.trim()) return;
    setIsLoading(true);
    setApiError(null);
    try {
      const res = await travelApi.searchRoutes({
        source: originQuery.trim() || 'New Delhi',
        destination: destinationQuery.trim() || 'Shimla',
        transportMode: activeModes.length === 4 ? 'all' : activeModes[0],
      });
      const rawList =
        res?.data?.allTransports ||
        res?.data?.directTrains ||
        res?.data?.trains ||
        res?.data?.routes ||
        res?.data?.data ||
        [];
      const normalized = Array.isArray(rawList) ? rawList.map(normalizeRoute).filter(Boolean) : [];
      if (normalized.length > 0) {
        setRoutes(normalized);
        setSelectedRouteId(normalized[0].id);
        setDataSource('live');
      }
    } catch (err) {
      setApiError(err?.response?.data?.message || 'Unable to search live routes.');
      setDataSource('live');
    } finally {
      setIsLoading(false);
    }
  }, [originQuery, destinationQuery, activeModes]);

  const resetFilters = useCallback(() => {
    setOriginQuery('');
    setDestinationQuery('');
    setActiveModes(['rail', 'air', 'road', 'transit']);
    setRoutes(liveCorridors);
    setSelectedRouteId(liveCorridors[0]?.id || null);
    setSelectedWaypoint(null);
  }, [liveCorridors]);

  return {
    routes: filteredRoutes,
    allRoutes: routes,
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
    activeModes,
    toggleMode,
    cameraTarget,
    selectRoute,
    focusWaypoint,
    focusPreset,
    searchBackendRoutes,
    resetFilters,
    isLoading,
    dataSource,
    apiError,
  };
}
