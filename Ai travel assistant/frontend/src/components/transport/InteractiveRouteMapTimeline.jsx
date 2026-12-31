import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getSafeExternalUrl } from '../../utils/safeUrl';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight,
  Bus,
  Car,
  Clock,
  Compass,
  ExternalLink,
  MapPin,
  Minus,
  Plane,
  Plus,
  RotateCcw,
  Train,
} from 'lucide-react';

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

function buildArcPoints(lat1, lng1, lat2, lng2, steps = 24) {
  const pts = [];
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const curveOffset = Math.min(1.6, Math.hypot(dLat, dLng) * 0.16);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const arch = Math.sin(t * Math.PI) * curveOffset;
    pts.push([lat1 + dLat * t + arch, lng1 + dLng * t]);
  }
  return pts;
}

export default function InteractiveRouteMapTimeline({
  service,
  originCity,
  destinationCity,
  cities = [],
  departureDate = '',
  passengers = 1,
  onBookRailRoute,
  onSelectAndContinueToHotels,
}) {
  const mapHostRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);
  const [selectedNodeIdx, setSelectedNodeIdx] = useState(0);

  // Lookup map of real PostgreSQL city coordinates & hub codes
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

  // Ordered geographic nodes (Origin -> Intermediate Stops/Transfers -> Destination)
  const routeNodes = useMemo(() => {
    if (!service) return [];
    const nodes = [];
    const pushNode = (rawName, extra = {}) => {
      const key = normalizeCityKey(rawName);
      const geo = cityLookup.get(key);
      if (!geo) return;
      const prev = nodes[nodes.length - 1];
      if (prev && normalizeCityKey(prev.name) === key) {
        nodes[nodes.length - 1] = { ...prev, ...extra };
        return;
      }
      nodes.push({
        ...geo,
        label: rawName || geo.name,
        ...extra,
      });
    };

    const origName =
      service.route?.origin_city?.city_name || originCity?.city_name || service.departure_location;
    const destName =
      service.route?.destination_city?.city_name ||
      destinationCity?.city_name ||
      service.arrival_location;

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
          role:
            idx === 0
              ? 'origin'
              : idx === service.stops.length - 1
              ? 'destination'
              : 'stop',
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
  }, [service?.id]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapHostRef.current || mapInstanceRef.current) return;

    const map = L.map(mapHostRef.current, {
      center: [30.4, 77.2],
      zoom: 6,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: true,
    });

    // Native dark-mode English basemap (no API key required)
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 16 }
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 16 }
    ).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update markers & polylines when selected journey changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (routeNodes.length === 0) return;

    // Draw route segments
    for (let i = 0; i < routeNodes.length - 1; i++) {
      const a = routeNodes[i];
      const b = routeNodes[i + 1];
      const segMode = String(b.mode || a.mode || service?.transport_type || '').toLowerCase();
      const isFlight = segMode === 'flight' || segMode === 'air';
      const isRail = segMode === 'train' || segMode === 'rail';

      const latlngs = isFlight
        ? buildArcPoints(a.lat, a.lng, b.lat, b.lng)
        : [
            [a.lat, a.lng],
            [b.lat, b.lng],
          ];

      L.polyline(latlngs, {
        color: isFlight ? '#E8D5B5' : isRail ? '#7FB695' : '#C7AD85',
        weight: isFlight ? 2.5 : 3,
        opacity: 0.9,
        dashArray: isFlight ? '6 6' : isRail ? '8 5' : undefined,
      }).addTo(group);
    }

    // Draw city/stop markers
    const bounds = [];
    routeNodes.forEach((node, idx) => {
      bounds.push([node.lat, node.lng]);
      const isEndpoint = node.role === 'origin' || node.role === 'destination';
      const isTransfer = node.role === 'transfer';

      const fillColor =
        node.role === 'origin'
          ? '#C7AD85'
          : node.role === 'destination'
          ? '#34D399'
          : isTransfer
          ? '#F59E0B'
          : '#E5E7EB';

      const marker = L.circleMarker([node.lat, node.lng], {
        radius: isEndpoint ? 7 : isTransfer ? 6 : 4.5,
        color: '#060A10',
        weight: 2,
        fillColor,
        fillOpacity: 1,
      }).addTo(group);

      const hubCodes = [
        node.airportCode ? `Airport: ${node.airportCode}` : null,
        node.railwayCode ? `Rail: ${node.railwayCode}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      marker.bindPopup(
        `<div style="font-family: sans-serif; color: #111827; min-width: 140px;">
          <strong style="font-size: 13px;">${node.name}</strong>
          ${node.state ? `<div style="font-size: 11px; color: #4B5563;">${node.state}</div>` : ''}
          ${node.stopName ? `<div style="font-size: 11px; margin-top: 3px;">${node.stopName}</div>` : ''}
          ${hubCodes ? `<div style="font-size: 10px; color: #065F46; margin-top: 3px;">${hubCodes}</div>` : ''}
        </div>`
      );

      marker.on('click', () => {
        setSelectedNodeIdx(idx);
      });
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 9 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 8);
    }
  }, [routeNodes, service?.transport_type]);

  const handleResetView = () => {
    const map = mapInstanceRef.current;
    if (!map || routeNodes.length === 0) return;
    const bounds = routeNodes.map((n) => [n.lat, n.lng]);
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 9 });
    } else {
      map.setView(bounds[0], 8);
    }
  };

  const activeNode = routeNodes[selectedNodeIdx] || routeNodes[0] || null;

  // Chronological timeline segments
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
        transferNote: idx < service.legs.length - 1 ? leg.transfer_note || 'Hub connection' : null,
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
      <div className="rounded-lg bg-[#0B1017] border border-white/[0.08] p-8 text-center space-y-2">
        <Compass className="w-6 h-6 text-[#9BA3B2] mx-auto" />
        <p className="text-sm text-white">Select a journey to view its route map and timeline</p>
        <p className="text-xs text-[#858D99]">
          Real geographic route geometry and transfer stops appear here.
        </p>
      </div>
    );
  }

  const transferCount =
    Array.isArray(service.legs) && service.legs.length > 1 ? service.legs.length - 1 : 0;

  return (
    <div className="rounded-lg bg-[#0B1017] border border-white/[0.08] overflow-hidden divide-y divide-white/[0.08]">
      {/* Selected Journey Summary Header */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#9BA3B2]">
              <ModeIcon mode={service.transport_type} className="w-3.5 h-3.5 text-[#C7AD85]" />
              <span>{service.operator?.operator_name || service.transport_type}</span>
              <span>&middot;</span>
              <span>{transferCount === 0 ? 'Direct' : `${transferCount} Transfer`}</span>
            </div>
            <h3 className="font-atelier text-xl text-white leading-snug truncate">
              {service.service_name}
            </h3>
          </div>
          <div className="text-right shrink-0">
            <div className="text-lg font-semibold text-white tabular-nums">
              {service.total_price > 0
                ? `₹${Math.round(service.total_price).toLocaleString('en-IN')}`
                : 'Provider Fare'}
            </div>
            <div className="text-[11px] text-[#858D99]">
              {formatDuration(service.duration_minutes)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {service.isTravelRoute ? (
            <>
              {service.is_bookable && onBookRailRoute && (
                <button
                  type="button"
                  onClick={() => onBookRailRoute(service.rawRoute)}
                  className="h-9 px-4 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold cursor-pointer"
                >
                  Book Rail &amp; Continue
                </button>
              )}
              {onSelectAndContinueToHotels && (
                <button
                  type="button"
                  onClick={() => onSelectAndContinueToHotels(service.rawRoute)}
                  className="h-9 px-3.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-xs text-white cursor-pointer"
                >
                  Continue to Hotels &rarr;
                </button>
              )}
            </>
          ) : (
            <>
              {service.is_bookable ? (
                <Link
                  to={`/transport/${service.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}&book=1`}
                  className="h-9 px-4 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Book Journey</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : getSafeExternalUrl(service.operator?.website) ? (
                <a
                  href={getSafeExternalUrl(service.operator.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Operator Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}

              <Link
                to={`/transport/${service.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}`}
                className="h-9 px-3.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-xs text-[#E5E7EB] inline-flex items-center"
              >
                Full Details
              </Link>

              {onSelectAndContinueToHotels && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectAndContinueToHotels({
                      id: service.id,
                      name: service.service_name,
                      carrier: service.operator?.operator_name,
                      mode: service.transport_type,
                      depTime: service.departure_time,
                      arrTime: service.arrival_time,
                      estimatedCostInr: service.total_price,
                    })
                  }
                  className="h-9 px-3 rounded text-xs text-[#9BA3B2] hover:text-white cursor-pointer"
                >
                  Hotels &rarr;
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Real Interactive Tile Map */}
      <div className="relative bg-[#070B10]">
        <div
          ref={mapHostRef}
          className="w-full h-[260px] z-0"
          aria-label={`Interactive route map for ${service.service_name}`}
        />

        {/* Map Zoom Controls */}
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1">
          <button
            type="button"
            aria-label="Zoom in map"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            className="w-7 h-7 rounded bg-[#0B1017]/90 border border-white/[0.14] text-white hover:border-[#C7AD85] flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Zoom out map"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            className="w-7 h-7 rounded bg-[#0B1017]/90 border border-white/[0.14] text-white hover:border-[#C7AD85] flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Reset map bounds"
            onClick={handleResetView}
            className="w-7 h-7 rounded bg-[#0B1017]/90 border border-white/[0.14] text-[#9BA3B2] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>

        {/* Selected Node Strip */}
        {activeNode && (
          <div className="px-4 py-2.5 bg-[#090E14] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
              <span className="font-medium text-white truncate">{activeNode.name}</span>
              {activeNode.stopName && (
                <span className="text-[#858D99] truncate hidden sm:inline">
                  &middot; {activeNode.stopName}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#9BA3B2]">
              {activeNode.airportCode && <span>AIR {activeNode.airportCode}</span>}
              {activeNode.railwayCode && <span>RAIL {activeNode.railwayCode}</span>}
              <span>
                {activeNode.lat.toFixed(2)}°, {activeNode.lng.toFixed(2)}°
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Section C: Chronological Journey Timeline */}
      <div className="p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-medium text-[#E5E7EB]">Journey Timeline</h4>
          {routeNodes.length > 1 && (
            <span className="text-xs text-[#858D99] truncate max-w-[220px]">
              {routeNodes[0].name} &rarr; {routeNodes[routeNodes.length - 1].name}
            </span>
          )}
        </div>

        <div className="space-y-3">
          {timelineSegments.map((seg, idx) => (
            <div key={seg.id} className="relative pl-5 border-l border-white/[0.14] space-y-1.5">
              <span className="absolute -left-[4.5px] top-1.5 w-2 h-2 rounded-full bg-[#C7AD85]" />
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#C7AD85] font-medium capitalize">
                  <ModeIcon mode={seg.mode} className="w-3.5 h-3.5" />
                  <span>{seg.mode}</span>
                  <span className="text-[#858D99] font-normal">&middot; {seg.title}</span>
                </span>
                {seg.cost && <span className="text-xs font-medium text-white tabular-nums">{seg.cost}</span>}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-white">
                <span className="truncate">
                  <span className="font-mono text-[#D1D5DB] mr-1.5">{seg.depTime}</span>
                  {seg.from}
                </span>
                <ArrowRight className="w-3 h-3 text-[#858D99] shrink-0" />
                <span className="truncate text-right">
                  <span className="font-mono text-[#D1D5DB] mr-1.5">{seg.arrTime}</span>
                  {seg.to}
                </span>
              </div>

              {seg.duration && (
                <div className="text-[11px] text-[#858D99] flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{seg.duration}</span>
                </div>
              )}

              {Array.isArray(seg.stops) && seg.stops.length > 2 && (
                <div className="pt-1 space-y-1">
                  {seg.stops.slice(1, -1).map((st) => (
                    <div
                      key={st.id || st.stop_order}
                      className="flex items-center justify-between text-[11px] text-[#9BA3B2] pl-2 border-l border-white/[0.08]"
                    >
                      <span className="truncate">
                        {st.stop_city} &middot; {st.stop_name}
                      </span>
                      <span className="font-mono text-[10.5px] text-[#858D99] shrink-0 ml-2">
                        {st.arrival_time || st.departure_time || 'Stop'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {seg.transferNote && idx < timelineSegments.length - 1 && (
                <div className="text-[11px] text-amber-300/90 pt-0.5">
                  Connection: {seg.transferNote}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
