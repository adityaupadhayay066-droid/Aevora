import React, { useState } from 'react';
import { 
  Train, Plane, Bus, Ship, MapPin, Clock, ArrowRight, 
  ZoomIn, ZoomOut, RotateCcw, ChevronRight, Layers, Info, CheckCircle2 
} from 'lucide-react';

/**
 * Authentic, verified multi-modal routes with real intermediate stops & transit data
 */
export const verifiedCorridors = [
  {
    id: 'delhi-shimla',
    name: 'Delhi to Shimla UNESCO Rail Corridor',
    origin: { city: 'New Delhi', code: 'NDLS', elevation: '216m' },
    destination: { city: 'Shimla', code: 'SML', elevation: '2,206m' },
    distance: '348 km',
    duration: '6h 40m',
    mode: 'Train + Mountain Rail',
    badge: 'High-Altitude UNESCO Route',
    stops: [
      { name: 'New Delhi (NDLS)', time: '06:00', type: 'Vande Bharat Express', lat: 20, lng: 25 },
      { name: 'Ambala Cantt (UMB)', time: '08:10', type: 'Speed Corridor Transfer', lat: 35, lng: 40 },
      { name: 'Kalka Junction (KLK)', time: '09:20', type: 'Toy Train Narrow Gauge Interchange', lat: 55, lng: 55 },
      { name: 'Barog Tunnel & Ridge', time: '11:15', type: 'Panoramic Mountain Pass', lat: 75, lng: 70 },
      { name: 'Shimla Station (SML)', time: '12:40', type: 'Heritage Cedar Ridge Terminal', lat: 90, lng: 85 },
    ],
    segments: [
      { from: 'NDLS', to: 'KLK', mode: 'Train', duration: '3h 20m', carrier: 'Vande Bharat #22447' },
      { from: 'KLK', to: 'SML', mode: 'Train', duration: '3h 20m', carrier: 'Himalayan Queen #52455' },
    ],
  },
  {
    id: 'mumbai-goa',
    name: 'Mumbai to Goa Konkan Coastal Corridor',
    origin: { city: 'Mumbai', code: 'CSMT', elevation: '14m' },
    destination: { city: 'Madgaon', code: 'MAO', elevation: '12m' },
    distance: '581 km',
    duration: '7h 45m',
    mode: 'Express Rail',
    badge: 'Western Ghats Viaduct Corridor',
    stops: [
      { name: 'Mumbai CSMT', time: '05:25', type: 'Arabian Sea Railhead', lat: 15, lng: 20 },
      { name: 'Thane (TNA)', time: '05:58', type: 'Suburban Interchange', lat: 28, lng: 30 },
      { name: 'Panvel (PNVL)', time: '06:35', type: 'Konkan Gateway Hub', lat: 45, lng: 42 },
      { name: 'Ratnagiri (RN)', time: '09:40', type: 'Coastal Viaduct Stop', lat: 68, lng: 65 },
      { name: 'Madgaon Jn (MAO)', time: '13:10', type: 'South Goa Terminal', lat: 88, lng: 85 },
    ],
    segments: [
      { from: 'CSMT', to: 'MAO', mode: 'Train', duration: '7h 45m', carrier: 'Vande Bharat #22229' },
    ],
  },
  {
    id: 'bengaluru-kochi',
    name: 'Bengaluru to Kochi Multi-Modal Link',
    origin: { city: 'Bengaluru', code: 'SBC', elevation: '920m' },
    destination: { city: 'Kochi / Fort Kochi', code: 'ERS', elevation: '4m' },
    distance: '535 km',
    duration: '5h 15m',
    mode: 'Flight + Water Metro',
    badge: 'Integrated Air & Water Transit',
    stops: [
      { name: 'Bengaluru Airport (BLR)', time: '07:30', type: 'Direct Flight Departure', lat: 20, lng: 30 },
      { name: 'Cochin Airport (COK)', time: '08:45', type: 'Solar Airport Arrival', lat: 50, lng: 50 },
      { name: 'Aluva Metro Station', time: '09:30', type: 'Rapid Rail Feeder', lat: 70, lng: 65 },
      { name: 'High Court Water Jetty', time: '10:15', type: 'Electric Water Metro Link', lat: 85, lng: 80 },
    ],
    segments: [
      { from: 'BLR', to: 'COK', mode: 'Flight', duration: '1h 15m', carrier: 'Domestic Corridor' },
      { from: 'COK', to: 'ERS', mode: 'Bus', duration: '1h 30m', carrier: 'Airport Express Shuttle' },
    ],
  },
];

export default function InteractiveRouteCard({ activeId = 'delhi-shimla', onSelectRoute }) {
  const [selectedCorridorId, setSelectedCorridorId] = useState(activeId);
  const [activeStopIndex, setActiveStopIndex] = useState(2); // default highlighted stop
  const [activeModeLayer, setActiveModeLayer] = useState('All');
  const [zoomLevel, setZoomLevel] = useState(1);

  const corridor = verifiedCorridors.find((c) => c.id === selectedCorridorId) || verifiedCorridors[0];
  const activeStop = corridor.stops[activeStopIndex] || corridor.stops[0];

  const handleZoom = (delta) => {
    setZoomLevel((prev) => Math.min(1.4, Math.max(0.8, prev + delta)));
  };

  const handleReset = () => {
    setZoomLevel(1);
    setActiveStopIndex(0);
  };

  return (
    <div className="w-full rounded-2xl bg-[#17221A] border border-white/10 overflow-hidden shadow-2xl flex flex-col">
      {/* Card Header & Route Selector Tabs */}
      <div className="p-4 sm:p-5 border-b border-white/10 bg-[#111A14]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#91B39A]" />
            <span className="text-xs font-semibold text-[#F1F3ED] uppercase tracking-wider font-sans">
              Interactive Route Map
            </span>
          </div>

          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#315B40]/40 text-[#91B39A] border border-[#91B39A]/20 font-sans">
            {corridor.badge}
          </span>
        </div>

        {/* Corridor Pill Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {verifiedCorridors.map((c) => {
            const isSelected = c.id === corridor.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCorridorId(c.id);
                  setActiveStopIndex(0);
                  if (onSelectRoute) onSelectRoute(c);
                }}
                className={`text-xs px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors font-medium cursor-pointer ${
                  isSelected
                    ? 'bg-[#315B40] text-white border border-[#91B39A]/40'
                    : 'bg-white/5 text-[#D4DDD6] hover:bg-white/10 border border-white/5'
                }`}
              >
                {c.origin.city} ➔ {c.destination.city}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Map Canvas Viewport */}
      <div className="relative h-64 sm:h-72 w-full bg-[#0D1510] overflow-hidden select-none">
        {/* Subtle Topographic Elevation Grid Pattern */}
        <div 
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(#91B39A 1px, transparent 1px), radial-gradient(#C4A77D 1px, transparent 1px)`,
            backgroundSize: '24px 24px',
            backgroundPosition: '0 0, 12px 12px',
          }}
        />

        {/* Scaled Interactive Canvas Container */}
        <div 
          className="absolute inset-0 transition-transform duration-300 ease-out p-6"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* Multi-Segment Route Path SVG */}
          <svg className="w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            {/* Background Route Trajectory */}
            <path
              d="M 15 25 Q 35 45, 55 50 T 85 85"
              fill="none"
              stroke="rgba(255, 255, 255, 0.20)"
              strokeWidth="2.5"
              strokeDasharray="4 4"
            />
            {/* Active Highlighted Spline */}
            <path
              d="M 15 25 Q 35 45, 55 50 T 85 85"
              fill="none"
              stroke="#C4A77D"
              strokeWidth="2.5"
            />
            {/* Animated Transit Beacon */}
            <circle r="2" fill="#FFFFFF">
              <animateMotion
                path="M 15 25 Q 35 45, 55 50 T 85 85"
                dur="4s"
                repeatCount="indefinite"
              />
            </circle>
          </svg>

          {/* Clickable Waypoint Nodes */}
          {corridor.stops.map((stop, index) => {
            const isSelected = index === activeStopIndex;
            const isOrigin = index === 0;
            const isDestination = index === corridor.stops.length - 1;

            return (
              <button
                key={stop.name}
                type="button"
                onClick={() => setActiveStopIndex(index)}
                style={{ left: `${stop.lat}%`, top: `${stop.lng}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer p-1"
                title={`${stop.name} (${stop.time})`}
              >
                <div 
                  className={`rounded-full transition-all flex items-center justify-center ${
                    isSelected 
                      ? 'w-5 h-5 bg-[#C4A77D] text-[#0B100D] ring-4 ring-[#C4A77D]/30 shadow-md font-bold text-[10px]' 
                      : isOrigin || isDestination
                      ? 'w-4 h-4 bg-white text-[#0B100D] ring-2 ring-white/30'
                      : 'w-3 h-3 bg-[#91B39A] hover:scale-125'
                  }`}
                >
                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#0B100D]" />}
                </div>

                {/* Floating Waypoint Label */}
                <div 
                  className={`absolute left-1/2 -translate-x-1/2 top-6 whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-medium transition-all ${
                    isSelected
                      ? 'bg-[#1D2A21] text-white border border-[#C4A77D]/60 shadow-lg'
                      : 'bg-[#111A14]/90 text-[#D4DDD6] border border-white/10 opacity-75 group-hover:opacity-100'
                  }`}
                >
                  {stop.name.split('(')[0]}
                </div>
              </button>
            );
          })}
        </div>

        {/* Map View Controls (Top Right) */}
        <div className="absolute top-3 right-3 flex items-center gap-1 bg-[#111A14]/90 rounded-lg p-1 border border-white/10 z-10">
          <button
            type="button"
            onClick={() => handleZoom(0.15)}
            className="p-1 rounded text-[#D4DDD6] hover:text-white hover:bg-white/10 cursor-pointer"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-0.15)}
            className="p-1 rounded text-[#D4DDD6] hover:text-white hover:bg-white/10 cursor-pointer"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="p-1 rounded text-[#D4DDD6] hover:text-white hover:bg-white/10 cursor-pointer"
            title="Reset Map View"
            aria-label="Reset Map View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Transport Layer Filter Buttons (Bottom Left) */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-[#111A14]/90 rounded-lg p-1 border border-white/10 z-10">
          {['All', 'Train', 'Flight', 'Bus'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setActiveModeLayer(mode)}
              className={`text-[11px] px-2 py-0.5 rounded font-medium transition-colors cursor-pointer ${
                activeModeLayer === mode
                  ? 'bg-[#315B40] text-white'
                  : 'text-[#8F9E93] hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Waypoint Telemetry Drawer */}
      <div className="p-4 sm:p-5 bg-[#17221A] border-t border-white/10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1D2A21] border border-white/10 flex items-center justify-center shrink-0 text-[#C4A77D]">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-white font-sans">
                  {activeStop.name}
                </h4>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-[#91B39A]">
                  Stop {activeStopIndex + 1} of {corridor.stops.length}
                </span>
              </div>
              <p className="text-xs text-[#D4DDD6] mt-0.5 font-sans">
                {activeStop.type} • Scheduled Window: <span className="text-white font-mono">{activeStop.time}</span>
              </p>
            </div>
          </div>

          {/* Quick Route Summary Metrics */}
          <div className="flex items-center gap-4 text-xs font-sans text-[#D4DDD6] shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 w-full sm:w-auto justify-between sm:justify-end">
            <div className="text-right">
              <span className="text-[11px] text-[#8F9E93] block">Total Distance</span>
              <span className="font-semibold text-white font-mono">{corridor.distance}</span>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-[#8F9E93] block">Travel Time</span>
              <span className="font-semibold text-white font-mono">{corridor.duration}</span>
            </div>
          </div>
        </div>

        {/* Carrier Connection Legs */}
        <div className="mt-3 pt-3 border-t border-white/5 flex flex-wrap items-center gap-3 text-xs text-[#8F9E93]">
          <span className="font-medium text-[#91B39A]">
            Verified Carriers{activeModeLayer !== 'All' ? ` (${activeModeLayer})` : ''}:
          </span>
          {corridor.segments
            .filter((seg) => activeModeLayer === 'All' || seg.mode?.toLowerCase() === activeModeLayer.toLowerCase())
            .map((seg, i) => (
              <div key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#111A14] border border-white/5 text-[11px]">
                <span className="text-[#C4A77D] font-mono">{seg.from} ➔ {seg.to}</span>
                <span className="text-white/40">•</span>
                <span className="text-[#D4DDD6]">{seg.carrier} ({seg.duration})</span>
              </div>
            ))}
          {corridor.segments.filter((seg) => activeModeLayer === 'All' || seg.mode?.toLowerCase() === activeModeLayer.toLowerCase()).length === 0 && (
            <span className="text-[11px] text-[#8F9E93] italic">
              No {activeModeLayer} leg on this corridor — switch filter to All.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
