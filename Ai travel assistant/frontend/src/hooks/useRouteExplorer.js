import { useState, useEffect, useMemo, useCallback } from 'react';
import { travelApi } from '../services/api';
import { SAMPLE_ROUTES, CAMERA_PRESETS } from '../data/routeExplorerData';

/**
 * Normalizes backend Express/FastAPI route payloads into the Route Explorer schema.
 */
function normalizeRoute(raw, index = 0) {
  if (!raw || !Array.isArray(raw.legs) || raw.legs.length === 0) return null;
  const firstLeg = raw.legs[0];
  const lastLeg = raw.legs[raw.legs.length - 1];

  return {
    id: raw.id || `api-route-${index}`,
    name: raw.name || `${firstLeg.from?.name || 'Origin'} → ${lastLeg.to?.name || 'Destination'}`,
    tagline: raw.tagline || 'Live multi-modal transit itinerary',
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
    totalDistanceKm: raw.totalDistanceKm ?? raw.legs.reduce((acc, l) => acc + (l.distanceKm || 0), 0),
    totalDurationMin: raw.totalDurationMin ?? raw.legs.reduce((acc, l) => acc + (l.durationMin || 0), 0),
    estimatedCostInr: raw.estimatedCostInr ?? raw.legs.reduce((acc, l) => acc + (l.costInr || 0), 0),
    reliabilityScore: raw.reliabilityScore ?? 97.0,
    cameraFocus: raw.cameraFocus || {
      lat: ((firstLeg.from?.lat ?? 22) + (lastLeg.to?.lat ?? 22)) / 2,
      lng: ((firstLeg.from?.lng ?? 78) + (lastLeg.to?.lng ?? 78)) / 2,
      distance: 6.2,
    },
    legs: raw.legs.map((leg, legIdx) => ({
      ...leg,
      id: leg.id || `${raw.id || index}-leg-${legIdx}`,
      index: legIdx,
      mode: leg.mode || 'rail',
    })),
  };
}

/**
 * Data & state hook for Phase 3 Route Explorer.
 * Fetches live routes when a search is triggered or on mount, with automatic
 * fallback to SAMPLE_ROUTES when the backend is offline or unreachable.
 */
export function useRouteExplorer(initialRouteId = null) {
  const [routes, setRoutes] = useState(SAMPLE_ROUTES);
  const [selectedRouteId, setSelectedRouteId] = useState(
    initialRouteId && SAMPLE_ROUTES.some((r) => r.id === initialRouteId)
      ? initialRouteId
      : SAMPLE_ROUTES[0].id
  );
  const [activeLegIndex, setActiveLegIndex] = useState(0);
  const [selectedWaypoint, setSelectedWaypoint] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Filters & search state
  const [originQuery, setOriginQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');
  const [activeModes, setActiveModes] = useState(['rail', 'air', 'road', 'transit']);
  const [cameraTarget, setCameraTarget] = useState(SAMPLE_ROUTES[0].cameraFocus);

  // Network state
  const [isLoading, setIsLoading] = useState(false);
  const [dataSource, setDataSource] = useState('curated'); // 'live' | 'curated'
  const [apiError, setApiError] = useState(null);

  // Attempt lightweight corridor sync on mount (non-blocking)
  useEffect(() => {
    let cancelled = false;
    const syncCorridors = async () => {
      try {
        const res = await travelApi.getCorridors();
        const rawList = res?.data?.corridors || res?.data?.routes || res?.data;
        if (!cancelled && Array.isArray(rawList) && rawList.length > 0) {
          const normalized = rawList.map(normalizeRoute).filter(Boolean);
          if (normalized.length > 0) {
            setRoutes(normalized);
            setDataSource('live');
          }
        }
      } catch {
        // Offline / dev mode: gracefully keep SAMPLE_ROUTES without surfacing an error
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
      const rawList = res?.data?.routes || res?.data?.data || [];
      const normalized = Array.isArray(rawList) ? rawList.map(normalizeRoute).filter(Boolean) : [];
      if (normalized.length > 0) {
        setRoutes(normalized);
        setSelectedRouteId(normalized[0].id);
        setDataSource('live');
      }
    } catch {
      // Fall back silently to local filtering on curated routes
      setDataSource('curated');
    } finally {
      setIsLoading(false);
    }
  }, [originQuery, destinationQuery, activeModes]);

  const resetFilters = useCallback(() => {
    setOriginQuery('');
    setDestinationQuery('');
    setActiveModes(['rail', 'air', 'road', 'transit']);
    setRoutes(SAMPLE_ROUTES);
    setSelectedRouteId(SAMPLE_ROUTES[0].id);
    setSelectedWaypoint(null);
  }, []);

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
