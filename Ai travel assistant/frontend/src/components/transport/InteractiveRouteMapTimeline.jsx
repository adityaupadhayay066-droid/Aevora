import React, { useEffect, useMemo, useState } from 'react';
import {
  Bus,
  Car,
  Clock,
  Compass,
  MapPin,
  Minus,
  Plane,
  Plus,
  RotateCcw,
  Train,
  ArrowRight,
} from 'lucide-react';
import { feature } from 'topojson-client';
import landAtlas from 'world-atlas/land-110m.json';

function ModeIcon({ mode, className = 'w-3.5 h-3.5' }) {
  const m = String(mode || '').toLowerCase();
  if (m === 'flight' || m === 'air') return <Plane className={className} />;
  if (m === 'bus' || m === 'road') return <Bus className={className} />;
  if (m === 'cab' || m === 'taxi') return <Car className={className} />;
  return <Train className={className} />;
}

function formatDuration(mins) {
  const m = Number(mins) || 0;
  if (!m) return '—';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

function normalizeCityKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, '')
    .split(',')[0]
    .trim();
}

// Precompute land GeoJSON once at module load
const LAND_GEO = feature(landAtlas, landAtlas.objects.land);

function geoPathD(ring, project) {
  if (!ring || ring.length === 0) return '';
  return (
    ring
      .map(([lng, lat], i) => {
        const [x, y] = project(lat, lng);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

function buildLandPaths(project) {
  const paths = [];
  const geom = LAND_GEO;
  const polys =
    geom.type === 'FeatureCollection'
      ? geom.features.flatMap((f) =>
          f.geometry?.type === 'Polygon'
            ? [f.geometry.coordinates]
            : f.geometry?.type === 'MultiPolygon'
            ? f.geometry.coordinates
            : []
        )
      : geom.type === 'Feature'
      ? geom.geometry?.type === 'Polygon'
        ? [geom.geometry.coordinates]
        : geom.geometry?.coordinates || []
      : [];

  polys.forEach((poly) => {
    poly.forEach((ring) => {
      // Quick bounding box filter around South Asia so we don't project distant continents unnecessarily
      const nearIndia = ring.some(([lng, lat]) => lng >= 55 && lng <= 105 && lat >= 0 && lat <= 45);
      if (nearIndia) {
        paths.push(geoPathD(ring, project));
      }
    });
  });
  return paths;
}

export default function InteractiveRouteMapTimeline({
  service,
  originCity,
  destinationCity,
  cities = [],
}) {
  const [zoom, setZoom] = useState(1);
  const [selectedNodeIdx, setSelectedNodeIdx] = useState(0);

  // Lookup map of city coordinates from PostgreSQL /api/transport/cities
  const cityLookup = useMemo(() => {
    const map = new Map();
    [originCity, destinationCity, ...(Array.isArray(cities) ? cities : [])].forEach((c) => {
      if (!c || c.latitude == null || c.longitude == null) return;
      const key = normalizeCityKey(c.city_name);
      if (key && !map.has(key)) {
        map.set(key, {
          name: c.city_name,
          state: c.state || '',
          lat: Number(c.latitude),
          lng: Number(c.longitude),
          airportCode: c.airport_code || null,
          railwayCode: c.railway_station_code || null,
        });
      }
    });
    return map;
  }, [originCity, destinationCity, cities]);

  // Build ordered route nodes (Origin -> Intermediate Stops/Transfers -> Destination)
  const routeNodes = useMemo(() => {
    if (!service) return [];
    const nodes = [];
    const pushNode = (rawName, extra = {}) => {
      const key = normalizeCityKey(rawName);
      const geo = cityLookup.get(key);
      if (!geo) return;
      const prev = nodes[nodes.length - 1];
      if (prev && normalizeCityKey(prev.name) === key) {
        // Merge timing/transfer info into existing node
        nodes[nodes.length - 1] = { ...prev, ...extra };
        return;
      }
      nodes.push({
        ...geo,
        label: rawName || geo.name,
        ...extra,
      });
    };

    const origName = service.route?.origin_city?.city_name || originCity?.city_name || service.departure_location;
    const destName = service.route?.destination_city?.city_name || destinationCity?.city_name || service.arrival_location;

    if (Array.isArray(service.legs) && service.legs.length > 0) {
      service.legs.forEach((leg, idx) => {
        pushNode(leg.from || leg.departure_city || leg.departure_location || origName, {
          role: idx === 0 ? 'origin' : 'transfer',
          mode: leg.mode || leg.transport_type || service.transport_type,
          depTime: leg.departure_time,
          stopName: leg.departure_location || leg.from,
        });
        pushNode(leg.to || leg.arrival_city || leg.arrival_location || destName, {
          role: idx === service.legs.length - 1 ? 'destination' : 'transfer',
          mode: leg.mode || leg.transport_type || service.transport_type,
          arrTime: leg.arrival_time,
          stopName: leg.arrival_location || leg.to,
        });
      });
    } else if (Array.isArray(service.stops) && service.stops.length > 0) {
      service.stops.forEach((st, idx) => {
        pushNode(st.stop_city || st.stop_name, {
          role: idx === 0 ? 'origin' : idx === service.stops.length - 1 ? 'destination' : 'stop',
          mode: service.transport_type,
          arrTime: st.arrival_time,
          depTime: st.departure_time,
          stopName: st.stop_name,
        });
      });
    } else {
      pushNode(origName, {
        role: 'origin',
        mode: service.transport_type,
        depTime: service.departure_time,
        stopName: service.departure_location,
      });
      pushNode(destName, {
        role: 'destination',
        mode: service.transport_type,
        arrTime: service.arrival_time,
        stopName: service.arrival_location,
      });
    }

    return nodes;
  }, [service, originCity, destinationCity, cityLookup]);

  useEffect(() => {
    setSelectedNodeIdx(0);
    setZoom(1);
  }, [service?.id]);

  // Build bounding-box projection for the SVG map (520 x 290)
  const WIDTH = 520;
  const HEIGHT = 290;

  const { project, landPaths, projectedNodes } = useMemo(() => {
    let minLat = 26.5;
    let maxLat = 34.0;
    let minLng = 74.0;
    let maxLng = 80.5;

    if (routeNodes.length > 0) {
      const lats = routeNodes.map((n) => n.lat);
      const lngs = routeNodes.map((n) => n.lng);
      minLat = Math.min(...lats);
      maxLat = Math.max(...lats);
      minLng = Math.min(...lngs);
      maxLng = Math.max(...lngs);
    }

    const latSpan = Math.max(1.8, maxLat - minLat);
    const lngSpan = Math.max(2.4, maxLng - minLng);
    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;

    const padFactor = 1.65 / zoom;
    const viewLatSpan = latSpan * padFactor;
    const viewLngSpan = Math.max(lngSpan * padFactor, viewLatSpan * (WIDTH / HEIGHT));

    const proj = (lat, lng) => {
      const x = ((lng - (centerLng - viewLngSpan / 2)) / viewLngSpan) * WIDTH;
      const y = ((centerLat + viewLatSpan / 2 - lat) / viewLatSpan) * HEIGHT;
      return [x, y];
    };

    const pNodes = routeNodes.map((n) => {
      const [x, y] = proj(n.lat, n.lng);
      return { ...n, x, y };
    });

    return {
      project: proj,
      landPaths: buildLandPaths(proj),
      projectedNodes: pNodes,
    };
  }, [routeNodes, zoom]);

  const activeNode = projectedNodes[selectedNodeIdx] || projectedNodes[0] || null;

  // Build timeline segments
  const timelineSegments = useMemo(() => {
    if (!service) return [];
    if (Array.isArray(service.legs) && service.legs.length > 0) {
      return service.legs.map((leg, idx) => ({
        id: `leg-${idx}`,
        mode: leg.mode || leg.transport_type || service.transport_type,
        title: leg.service_name || leg.carrier || `${leg.mode || service.transport_type} Segment`,
        from: leg.departure_location || leg.from || service.departure_location,
        to: leg.arrival_location || leg.to || service.arrival_location,
        depTime: leg.departure_time || '—',
        arrTime: leg.arrival_time || '—',
        duration: leg.duration_minutes ? formatDuration(leg.duration_minutes) : null,
        cost: leg.fare ? `₹${Math.round(leg.fare).toLocaleString('en-IN')}` : null,
        transferNote: idx < service.legs.length - 1 ? leg.transfer_note || 'Hub transfer' : null,
      }));
    }

    return [
      {
        id: `direct-${service.id}`,
        mode: service.transport_type,
        title: service.operator?.operator_name || service.service_name,
        from: service.departure_location,
        to: service.arrival_location,
        depTime: service.departure_time || '—',
        arrTime: service.arrival_time || '—',
        duration: formatDuration(service.duration_minutes),
        cost: service.total_price ? `₹${Math.round(service.total_price).toLocaleString('en-IN')}` : null,
        stops: Array.isArray(service.stops) ? service.stops : [],
      },
    ];
  }, [service]);

  if (!service) {
    return (
      <div className="rounded-xl bg-[#0B111A] border border-white/[0.12] p-6 text-center space-y-2">
        <Compass className="w-7 h-7 text-[#C7AD85] mx-auto opacity-80" />
        <p className="text-sm text-white font-atelier">Select a journey card to inspect its route map &amp; timeline</p>
        <p className="text-xs text-[#858D99]">
          Real coordinates, airport/rail hubs, and intermediate stops will update here.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#0B111A] border border-[rgba(199,173,133,0.22)] overflow-hidden">
      {/* Map Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#080D14]">
        <div className="min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
            Interactive Corridor Map
          </span>
          <h3 className="text-sm font-medium text-white truncate">
            {service.service_name}
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Zoom in map"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.35).toFixed(2))))}
            className="w-7 h-7 rounded bg-[#101A14] border border-white/[0.14] text-[#C7AD85] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom out map"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.35).toFixed(2))))}
            className="w-7 h-7 rounded bg-[#101A14] border border-white/[0.14] text-[#C7AD85] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset map zoom"
            onClick={() => setZoom(1)}
            className="w-7 h-7 rounded bg-[#101A14] border border-white/[0.14] text-[#9BA3B2] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* SVG Geographic Map */}
      <div className="relative bg-[#060A10] border-b border-white/[0.08]">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-[250px] sm:h-[270px] block select-none"
          role="img"
          aria-label={`Route map for ${service.service_name}`}
        >
          {/* Subtle coordinate grid */}
          <defs>
            <pattern id="aveora-map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(199,173,133,0.06)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={WIDTH} height={HEIGHT} fill="url(#aveora-map-grid)" />

          {/* Real land polygons */}
          {landPaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="rgba(20, 34, 26, 0.72)"
              stroke="rgba(199, 173, 133, 0.2)"
              strokeWidth="0.9"
            />
          ))}

          {/* Route segments */}
          {projectedNodes.map((node, idx) => {
            if (idx === projectedNodes.length - 1) return null;
            const next = projectedNodes[idx + 1];
            const isFlight = String(next.mode || node.mode || service.transport_type).toLowerCase() === 'flight';
            const isRail = String(next.mode || node.mode || service.transport_type).toLowerCase() === 'train';

            const midX = (node.x + next.x) / 2;
            const midY = (node.y + next.y) / 2 - (isFlight ? 34 : 12);
            const pathD = `M ${node.x} ${node.y} Q ${midX} ${midY} ${next.x} ${next.y}`;

            return (
              <path
                key={`seg-${idx}`}
                d={pathD}
                fill="none"
                stroke={isFlight ? '#E8D5B5' : isRail ? '#91B39A' : '#C7AD85'}
                strokeWidth={isFlight ? '2' : '2.2'}
                strokeDasharray={isRail ? '5 4' : isFlight ? '3 3' : undefined}
                strokeLinecap="round"
                opacity="0.9"
              />
            );
          })}

          {/* City & Stop Markers */}
          {projectedNodes.map((node, idx) => {
            const isSelected = idx === selectedNodeIdx;
            const isEndpoint = node.role === 'origin' || node.role === 'destination';
            const isTransfer = node.role === 'transfer';

            return (
              <g
                key={`${node.name}-${idx}`}
                className="cursor-pointer"
                onClick={() => setSelectedNodeIdx(idx)}
              >
                {isSelected && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isEndpoint ? 13 : 10}
                    fill="rgba(199, 173, 133, 0.2)"
                  />
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isEndpoint ? 6.5 : isTransfer ? 5.5 : 4}
                  fill={
                    node.role === 'origin'
                      ? '#C7AD85'
                      : node.role === 'destination'
                      ? '#34D399'
                      : isTransfer
                      ? '#F59E0B'
                      : '#E5E7EB'
                  }
                  stroke="#060A10"
                  strokeWidth="2"
                />
                {(isEndpoint || isTransfer || isSelected || projectedNodes.length <= 4) && (
                  <text
                    x={node.x}
                    y={node.y - 11}
                    textAnchor="middle"
                    fill={isSelected ? '#FFFFFF' : '#D1D5DB'}
                    fontSize="10"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                    fontWeight={isEndpoint || isSelected ? '600' : '400'}
                  >
                    {node.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Legend */}
        <div className="px-3.5 py-2 bg-[#080D14]/90 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#9BA3B2]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#C7AD85]" /> Origin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Destination
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> Transfer / Stop
            </span>
          </div>
          <span>Click any marker for hub info</span>
        </div>
      </div>

      {/* Selected Marker Inspector */}
      {activeNode && (
        <div className="px-4 py-3 bg-[#0E1612] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
              <span className="font-semibold text-white">{activeNode.name}</span>
              {activeNode.state && <span className="text-[#858D99]">· {activeNode.state}</span>}
            </div>
            {activeNode.stopName && (
              <p className="text-[11px] text-[#A4ADA4] pl-5 truncate">{activeNode.stopName}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            {activeNode.airportCode && (
              <span className="px-2 py-0.5 rounded bg-[#080E0B] border border-[#C7AD85]/35 text-[#C7AD85]">
                AIR: {activeNode.airportCode}
              </span>
            )}
            {activeNode.railwayCode && (
              <span className="px-2 py-0.5 rounded bg-[#080E0B] border border-emerald-500/35 text-emerald-300">
                RAIL: {activeNode.railwayCode}
              </span>
            )}
            <span className="text-[#858D99]">
              {activeNode.lat.toFixed(2)}°N, {activeNode.lng.toFixed(2)}°E
            </span>
          </div>
        </div>
      )}

      {/* Journey Timeline */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
            Journey Timeline
          </span>
          <span className="text-[11px] font-mono text-[#9BA3B2]">
            Total {formatDuration(service.duration_minutes)}
          </span>
        </div>

        {/* Sequence Pill Strip */}
        {projectedNodes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-white pb-1">
            {projectedNodes.map((n, idx) => (
              <React.Fragment key={`seq-${idx}`}>
                <button
                  type="button"
                  onClick={() => setSelectedNodeIdx(idx)}
                  className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                    idx === selectedNodeIdx
                      ? 'bg-[#C7AD85] text-[#05080D] border-[#C7AD85] font-semibold'
                      : 'bg-[#060A10] text-[#D1D5DB] border-white/[0.12] hover:border-[#C7AD85]/50'
                  }`}
                >
                  {n.name}
                </button>
                {idx < projectedNodes.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-[#C7AD85] shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Segment Breakdown */}
        <div className="space-y-3 pt-1">
          {timelineSegments.map((seg, idx) => (
            <div key={seg.id} className="relative pl-5 border-l border-[#C7AD85]/35 space-y-1.5">
              <span className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-[#C7AD85] border-2 border-[#0B111A]" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase text-[#C7AD85]">
                  <ModeIcon mode={seg.mode} className="w-3.5 h-3.5" />
                  <span>{seg.mode}</span>
                  <span className="text-[#858D99]">&bull; {seg.title}</span>
                </span>
                {seg.cost && <span className="text-xs font-mono text-white">{seg.cost}</span>}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-white">
                <span className="truncate">
                  <strong className="font-mono">{seg.depTime}</strong> {seg.from}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#858D99] shrink-0" />
                <span className="truncate text-right">
                  <strong className="font-mono">{seg.arrTime}</strong> {seg.to}
                </span>
              </div>

              {seg.duration && (
                <div className="text-[10.5px] font-mono text-[#858D99] flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#C7AD85]" />
                  <span>Segment duration: {seg.duration}</span>
                </div>
              )}

              {Array.isArray(seg.stops) && seg.stops.length > 2 && (
                <div className="pt-1 space-y-1">
                  {seg.stops.slice(1, -1).map((st) => (
                    <div
                      key={st.id || st.stop_order}
                      className="flex items-center justify-between text-[11px] text-[#9BA3B2] bg-[#060A10] px-2.5 py-1 rounded border border-white/[0.06]"
                    >
                      <span className="truncate">
                        {st.stop_city} · {st.stop_name}
                      </span>
                      <span className="font-mono text-[10px] text-[#C7AD85] shrink-0 ml-2">
                        {st.arrival_time || st.departure_time || 'Stop'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {seg.transferNote && idx < timelineSegments.length - 1 && (
                <div className="mt-1.5 px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/25 text-[10.5px] font-mono text-amber-200">
                  Transfer: {seg.transferNote}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
