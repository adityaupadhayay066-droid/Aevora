import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import {
  Train, Plane, Bus, Ship, ShieldCheck,
  Clock, Navigation, MapPin, ArrowRight, X, Info
} from 'lucide-react';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Right-hand Route & Leg Telemetry Drawer (collapses cleanly on mobile).
 */
export default function RouteDetailsDrawer({
  route,
  activeLegIndex,
  selectedWaypoint,
  reducedMotion,
  onClearWaypoint,
  onSelectLeg,
}) {
  const drawerRef = useRef(null);
  const legCardRef = useRef(null);

  useEffect(() => {
    if (reducedMotion || !drawerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(drawerRef.current, {
        x: 24,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
      });
    }, drawerRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion || !legCardRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        legCardRef.current,
        { y: 8, opacity: 0.4 },
        { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' }
      );
    }, legCardRef);
    return () => ctx.revert();
  }, [activeLegIndex, route?.id, reducedMotion]);

  if (!route) return null;

  const activeLeg = route.legs[activeLegIndex] || route.legs[0];
  const modeMeta = TRANSPORT_MODES[activeLeg.mode] || TRANSPORT_MODES.rail;
  const ActiveIcon = MODE_ICONS[activeLeg.mode] || Train;

  return (
    <aside
      ref={drawerRef}
      aria-label="Route Telemetry Details"
      className="w-full sm:w-[340px] lg:w-[360px] rounded-2xl bg-[#0B100D]/82 backdrop-blur-xl border border-[#C4A77D]/25 shadow-[0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden"
    >
      {/* Route Summary Header */}
      <div className="p-4 border-b border-white/10">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#315B40]/30 border border-[#315B40]/60 text-[10px] font-mono uppercase tracking-wider text-[#91B39A]">
            <ShieldCheck className="w-3 h-3 text-[#C4A77D]" />
            {route.reliabilityScore}% On-Time
          </span>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D]">
            {route.tier}
          </span>
        </div>

        <h3 className="font-display text-base font-bold text-[#F1F3ED] leading-snug">
          {route.name}
        </h3>
        <p className="text-xs text-[#A6B1A7] mt-1 font-light leading-relaxed">
          {route.tagline}
        </p>

        {/* Aggregate KPIs */}
        <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-white/8">
          <div>
            <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">Distance</span>
            <span className="text-xs font-mono font-semibold text-[#F1F3ED]">
              {route.totalDistanceKm} km
            </span>
          </div>
          <div>
            <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">Duration</span>
            <span className="text-xs font-mono font-semibold text-[#F1F3ED]">
              {formatDuration(route.totalDurationMin)}
            </span>
          </div>
          <div>
            <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">Est. Fare</span>
            <span className="text-xs font-mono font-semibold text-[#C4A77D]">
              ₹{route.estimatedCostInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Selected Waypoint Focus Pill (if clicked on 3D globe) */}
      {selectedWaypoint && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-[#17221A]/90 border border-[#C4A77D]/45 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[#C4A77D] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F1F3ED] truncate">
                {selectedWaypoint.name} ({selectedWaypoint.code})
              </p>
              <p className="text-[10.5px] font-mono text-[#91B39A]">
                {selectedWaypoint.lat.toFixed(2)}°N, {selectedWaypoint.lng.toFixed(2)}°E • Elev. {selectedWaypoint.elevation || '—'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearWaypoint}
            aria-label="Clear focused waypoint"
            className="p-1 rounded-md hover:bg-white/10 text-[#8F9E93] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Leg Detail Card */}
      <div ref={legCardRef} className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#8F9E93]">
            Active Leg Telemetry
          </span>
          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${modeMeta.badgeClass}`}>
            {modeMeta.label}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-[#111A14]/90 border border-white/10 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#17221A] border border-white/10 flex items-center justify-center shrink-0">
              <ActiveIcon className="w-4 h-4" style={{ color: modeMeta.color }} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F1F3ED] truncate">
                {activeLeg.carrier}
              </p>
              <p className="text-[10.5px] text-[#C4A77D] font-mono">
                {activeLeg.tier}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/8 text-[11px]">
            <div>
              <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">From</span>
              <span className="text-[#F1F3ED] font-medium block truncate">{activeLeg.from.name}</span>
            </div>
            <div>
              <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">To</span>
              <span className="text-[#F1F3ED] font-medium block truncate">{activeLeg.to.name}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/8 text-[11px] font-mono text-[#D4DDD6]">
            <span className="flex items-center gap-1">
              <Navigation className="w-3 h-3 text-[#91B39A]" />
              {activeLeg.distanceKm} km
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#C4A77D]" />
              {formatDuration(activeLeg.durationMin)}
            </span>
            <span>₹{activeLeg.costInr.toLocaleString('en-IN')}</span>
          </div>

          {activeLeg.transferBufferMin > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#315B40]/20 border border-[#315B40]/45 text-[10.5px] text-[#91B39A] font-mono">
              Transfer Buffer: {activeLeg.transferBufferMin} min synchronized window
            </div>
          )}

          {activeLeg.notes && (
            <p className="text-[11px] text-[#A6B1A7] leading-relaxed flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
              <span>{activeLeg.notes}</span>
            </p>
          )}
        </div>

        {/* Quick Leg Switcher List */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {route.legs.map((leg, idx) => (
            <button
              key={leg.id}
              type="button"
              onClick={() => onSelectLeg?.(idx)}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-mono shrink-0 border transition-colors cursor-pointer ${
                idx === activeLegIndex
                  ? 'bg-[#315B40]/40 border-[#C4A77D]/60 text-[#F1F3ED]'
                  : 'bg-[#111A14]/60 border-white/10 text-[#8F9E93] hover:text-white'
              }`}
            >
              {idx + 1}. {leg.from.code}→{leg.to.code}
            </button>
          ))}
        </div>

        {/* Plan CTA */}
        <Link
          to={`/?from=${encodeURIComponent(route.origin.city)}&to=${encodeURIComponent(route.destination.city)}#search-section`}
          className="w-full py-2.5 px-4 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-[#F1F3ED] text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg"
        >
          <span>Plan This Multi-Modal Route</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </aside>
  );
}
