import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Train, Plane, Bus, Ship, ShieldCheck, Clock,
  Navigation, MapPin, X, Info, Radio, Sparkles, Receipt
} from 'lucide-react';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';
import AIForecastPanel from '../intelligence/AIForecastPanel';
import FareBreakdownCard from '../search/FareBreakdownCard';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Right-hand Route & Leg Telemetry Drawer integrating Leg Details,
 * Transfer Info, AI Forecasts, Live Train Tracking, and Fare Calculator / Booking.
 */
export default function RouteDetailsDrawer({
  route,
  alternativeRoutes = [],
  activeLegIndex,
  selectedWaypoint,
  forecasts,
  isForecastLoading,
  passengers = 1,
  onChangePassengers,
  reducedMotion,
  onClearWaypoint,
  onSelectLeg,
  onSelectRoute,
  onOpenLiveTrack,
  onOpenBooking,
}) {
  const [activeTab, setActiveTab] = useState('telemetry'); // 'telemetry' | 'ai' | 'fare'
  const [travelClass, setTravelClass] = useState('3A');
  const drawerRef = useRef(null);
  const legCardRef = useRef(null);

  useEffect(() => {
    if (route?.availableClasses?.length) {
      setTravelClass(route.availableClasses[0]);
    }
  }, [route?.id]);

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
    if (reducedMotion || !legCardRef.current || activeTab !== 'telemetry') return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        legCardRef.current,
        { y: 8, opacity: 0.4 },
        { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' }
      );
    }, legCardRef);
    return () => ctx.revert();
  }, [activeLegIndex, route?.id, activeTab, reducedMotion]);

  if (!route) return null;

  const activeLeg = route.legs[activeLegIndex] || route.legs[0];
  const modeMeta = TRANSPORT_MODES[activeLeg.mode] || TRANSPORT_MODES.rail;
  const ActiveIcon = MODE_ICONS[activeLeg.mode] || Train;
  const trainNumber = activeLeg.trainNumber || activeLeg.carrier?.match(/\d{4,5}/)?.[0] || route.serviceNumber;

  return (
    <aside
      ref={drawerRef}
      aria-label="Route Telemetry Details"
      className="w-full sm:w-[348px] lg:w-[376px] rounded-2xl bg-[#0B100D]/84 backdrop-blur-xl border border-[#C4A77D]/25 shadow-[0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col max-h-[68vh] lg:max-h-[calc(100vh-14.5rem)]"
    >
      {/* Route Summary Header */}
      <div className="p-4 border-b border-white/10 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#315B40]/30 border border-[#315B40]/60 text-[10px] font-mono uppercase tracking-wider text-[#91B39A]">
            <ShieldCheck className="w-3 h-3 text-[#C4A77D]" />
            {route.reliabilityScore}% On-Time
          </span>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D]">
            {route.tier}
          </span>
        </div>

        <h3 className="font-display text-sm sm:text-base font-bold text-[#F1F3ED] leading-snug">
          {route.name}
        </h3>

        {/* Aggregate KPIs */}
        <div className="grid grid-cols-3 gap-2 mt-2.5 pt-2.5 border-t border-white/8">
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

        {/* Drawer Section Tabs */}
        <div className="grid grid-cols-3 gap-1 mt-3 p-1 rounded-xl bg-[#111A14] border border-white/10">
          {[
            { id: 'telemetry', label: 'Telemetry', icon: Navigation },
            { id: 'ai', label: 'AI Forecast', icon: Sparkles },
            { id: 'fare', label: 'Fare & Book', icon: Receipt },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1.5 px-2 rounded-lg text-[10.5px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#315B40] text-[#F1F3ED]'
                    : 'text-[#8F9E93] hover:text-white'
                }`}
              >
                <TabIcon className="w-3 h-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div className="p-4 space-y-3 overflow-y-auto">
        {/* Selected Waypoint Focus Pill */}
        {selectedWaypoint && (
          <div className="p-3 rounded-xl bg-[#17221A]/90 border border-[#C4A77D]/45 flex items-start justify-between gap-2">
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

        {activeTab === 'telemetry' && (
          <div ref={legCardRef} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#8F9E93]">
                Active Leg ({activeLegIndex + 1}/{route.legs.length})
              </span>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${modeMeta.badgeClass}`}>
                {modeMeta.label}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#111A14]/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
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

                {activeLeg.mode === 'rail' && onOpenLiveTrack && (
                  <button
                    type="button"
                    onClick={() => onOpenLiveTrack(trainNumber)}
                    className="px-2.5 py-1 rounded-lg bg-[#315B40]/40 hover:bg-[#315B40] border border-[#C4A77D]/40 text-[10.5px] font-mono text-[#F1F3ED] flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Radio className="w-3 h-3 text-[#C4A77D]" />
                    <span>Live</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/8 text-[11px]">
                <div>
                  <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">From</span>
                  <span className="text-[#F1F3ED] font-medium block truncate">{activeLeg.from.name}</span>
                  {activeLeg.from.departure && (
                    <span className="text-[10px] font-mono text-[#91B39A]">Dep {activeLeg.from.departure}</span>
                  )}
                </div>
                <div>
                  <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93]">To</span>
                  <span className="text-[#F1F3ED] font-medium block truncate">{activeLeg.to.name}</span>
                  {activeLeg.to.arrival && (
                    <span className="text-[10px] font-mono text-[#C4A77D]">Arr {activeLeg.to.arrival}</span>
                  )}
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
                  Transfer Buffer: {activeLeg.transferBufferMin} min hub connection window
                </div>
              )}

              {Array.isArray(activeLeg.stops) && activeLeg.stops.length > 0 && (
                <div className="pt-2 border-t border-white/8">
                  <span className="block text-[9.5px] font-mono uppercase text-[#8F9E93] mb-1.5">
                    Intermediate Stops ({activeLeg.stops.length})
                  </span>
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                    {activeLeg.stops.map((st, idx) => (
                      <div key={`${st.code}-${idx}`} className="flex items-center justify-between text-[10.5px] font-mono">
                        <span className="text-[#D4DDD6] truncate">
                          <strong className="text-[#C4A77D]">{st.code}</strong> {st.name}
                        </span>
                        <span className="text-[#8F9E93] shrink-0">{st.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeLeg.notes && (
                <p className="text-[11px] text-[#A6B1A7] leading-relaxed flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
                  <span>{activeLeg.notes}</span>
                </p>
              )}
            </div>

            {/* Quick Leg Switcher */}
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

            {/* Alternative Corridors */}
            {alternativeRoutes.length > 0 && onSelectRoute && (
              <div className="pt-2 border-t border-white/10">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-[#8F9E93] mb-1.5">
                  Alternative Options
                </span>
                <div className="space-y-1.5">
                  {alternativeRoutes.slice(0, 2).map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => onSelectRoute(alt.id)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-[#111A14]/70 hover:bg-[#17221A] border border-white/10 flex items-center justify-between gap-2 text-[11px] transition-colors cursor-pointer"
                    >
                      <span className="text-[#D4DDD6] truncate">{alt.name}</span>
                      <span className="font-mono text-[#C4A77D] shrink-0">
                        {formatDuration(alt.totalDurationMin)} • ₹{alt.estimatedCostInr.toLocaleString('en-IN')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai' && (
          <AIForecastPanel
            forecasts={forecasts}
            isLoading={isForecastLoading}
            compact
          />
        )}

        {activeTab === 'fare' && (
          <FareBreakdownCard
            route={route}
            travelClass={travelClass}
            onChangeClass={setTravelClass}
            passengers={passengers}
            onChangePassengers={onChangePassengers}
            onProceedToBook={() => onOpenBooking?.(route, travelClass)}
          />
        )}
      </div>
    </aside>
  );
}
