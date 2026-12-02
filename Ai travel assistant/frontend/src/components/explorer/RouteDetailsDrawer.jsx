import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Train, Plane, Bus, Ship, Clock,
  Navigation, MapPin, X, Info, Radio
} from 'lucide-react';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';
import AIForecastPanel from '../intelligence/AIForecastPanel';
import FareBreakdownCard from '../search/FareBreakdownCard';
import { AtelierStatusDot } from '../../features/ai-studio/components/StudioPrimitives';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

const DRAWER_TABS = [
  { id: 'telemetry', label: 'Telemetry' },
  { id: 'ai', label: 'AI Forecast' },
  { id: 'fare', label: 'Fare & Book' },
];

/**
 * Right Architectural Panel: Corridor Dossier & Leg Telemetry.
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
  const [activeTab, setActiveTab] = useState('telemetry');
  const [travelClass, setTravelClass] = useState('3A');
  const drawerRef = useRef(null);
  const tabBodyRef = useRef(null);

  useEffect(() => {
    if (route?.availableClasses?.length) {
      setTravelClass(route.availableClasses[0]);
    }
  }, [route?.id]);

  useEffect(() => {
    if (reducedMotion || !drawerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(drawerRef.current, {
        x: 22,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, drawerRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion || !tabBodyRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        tabBodyRef.current,
        { y: 10, opacity: 0.25 },
        { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }, tabBodyRef);
    return () => ctx.revert();
  }, [activeLegIndex, route?.id, activeTab, reducedMotion]);

  if (!route) return null;

  const activeLeg = route.legs[activeLegIndex] || route.legs[0];
  const modeMeta = TRANSPORT_MODES[activeLeg.mode] || TRANSPORT_MODES.rail;
  const ActiveIcon = MODE_ICONS[activeLeg.mode] || Train;
  const trainNumber = activeLeg.trainNumber || activeLeg.carrier?.match(/\d{4,5}/)?.[0] || route.serviceNumber;
  const activeTabIndex = DRAWER_TABS.findIndex((t) => t.id === activeTab);

  return (
    <aside
      ref={drawerRef}
      aria-label="Corridor Dossier and Telemetry"
      className="w-full sm:w-[348px] lg:w-[380px] rounded-[2px] bg-[#0E1511]/88 backdrop-blur-md border border-[#C4A77D]/18 shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col max-h-[68vh] lg:max-h-[calc(100vh-14.5rem)] font-atelier-sans"
    >
      {/* Dossier Header */}
      <div className="p-4 border-b border-[#C4A77D]/16 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-2">
          <AtelierStatusDot
            tone="live"
            label={`${route.reliabilityScore}% On-Time`}
          />
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
            {route.tier}
          </span>
        </div>

        <h3 className="font-atelier text-xl font-normal text-[#F1F3ED] leading-snug">
          {route.name}
        </h3>

        {/* Tabular KPI Strip */}
        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-[#C4A77D]/14">
          <div>
            <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90]">Distance</span>
            <span className="text-xs font-mono tabular-nums text-[#F1F3ED]">
              {route.totalDistanceKm} km
            </span>
          </div>
          <div>
            <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90]">Duration</span>
            <span className="text-xs font-mono tabular-nums text-[#F1F3ED]">
              {formatDuration(route.totalDurationMin)}
            </span>
          </div>
          <div>
            <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90]">Est. Fare</span>
            <span className="text-xs font-mono tabular-nums text-[#C4A77D]">
              ₹{route.estimatedCostInr.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Hairline-Divided Tab Bar with Sliding Champagne Underline */}
        <div className="relative grid grid-cols-3 mt-3.5 border-t border-b border-[#C4A77D]/16">
          {DRAWER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 text-[10px] uppercase tracking-[0.18em] transition-colors cursor-pointer ${
                  active ? 'text-[#F1F3ED] font-medium' : 'text-[#8E9B90] hover:text-[#F1F3ED]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <span
            className="absolute bottom-0 left-0 h-[1.5px] bg-[#C4A77D] transition-transform duration-300 ease-out"
            style={{
              width: '33.3333%',
              transform: `translateX(${activeTabIndex * 100}%)`,
            }}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div ref={tabBodyRef} className="p-4 space-y-3.5 overflow-y-auto">
        {/* Selected Waypoint Focus Callout */}
        {selectedWaypoint && (
          <div className="p-3 rounded-[2px] bg-[#142219] border border-[#C4A77D]/40 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F1F3ED] truncate">
                  {selectedWaypoint.name} ({selectedWaypoint.code})
                </p>
                <p className="text-[10px] font-mono tabular-nums text-[#91B39A]">
                  {selectedWaypoint.lat.toFixed(2)}°N, {selectedWaypoint.lng.toFixed(2)}°E • Elev. {selectedWaypoint.elevation || '—'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClearWaypoint}
              aria-label="Clear focused waypoint"
              className="p-1 text-[#8E9B90] hover:text-[#F1F3ED] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {activeTab === 'telemetry' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono tabular-nums uppercase tracking-[0.2em] text-[#8E9B90]">
                Leg 0{activeLegIndex + 1} / 0{route.legs.length}
              </span>
              <AtelierStatusDot tone="standby" label={modeMeta.label} />
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#111A14]/90 border border-[#C4A77D]/16 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-[2px] bg-[#142219] border border-[#C4A77D]/25 flex items-center justify-center shrink-0">
                    <ActiveIcon className="w-3.5 h-3.5 text-[#C4A77D]" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-atelier text-lg font-normal text-[#F1F3ED] leading-tight truncate">
                      {activeLeg.carrier}
                    </p>
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C4A77D] mt-0.5">
                      {activeLeg.tier}
                    </p>
                  </div>
                </div>

                {activeLeg.mode === 'rail' && onOpenLiveTrack && (
                  <button
                    type="button"
                    onClick={() => onOpenLiveTrack(trainNumber)}
                    className="px-2.5 py-1 rounded-[2px] border border-[#C4A77D]/40 hover:bg-[#142219] text-[10px] font-mono uppercase tracking-[0.16em] text-[#F1F3ED] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Radio className="w-3 h-3 text-[#4E8B63]" />
                    <span>Live</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[#C4A77D]/12 text-[11px]">
                <div>
                  <span className="block text-[9.5px] uppercase tracking-[0.18em] text-[#8E9B90]">Departure</span>
                  <span className="text-[#F1F3ED] block truncate mt-0.5">{activeLeg.from.name}</span>
                  {activeLeg.from.departure && (
                    <span className="text-[10px] font-mono tabular-nums text-[#91B39A]">{activeLeg.from.departure}</span>
                  )}
                </div>
                <div>
                  <span className="block text-[9.5px] uppercase tracking-[0.18em] text-[#8E9B90]">Arrival</span>
                  <span className="text-[#F1F3ED] block truncate mt-0.5">{activeLeg.to.name}</span>
                  {activeLeg.to.arrival && (
                    <span className="text-[10px] font-mono tabular-nums text-[#C4A77D]">{activeLeg.to.arrival}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#C4A77D]/12 text-[11px] font-mono tabular-nums text-[#D4DDD6]">
                <span className="flex items-center gap-1.5">
                  <Navigation className="w-3 h-3 text-[#91B39A]" />
                  {activeLeg.distanceKm} km
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-[#C4A77D]" />
                  {formatDuration(activeLeg.durationMin)}
                </span>
                <span className="text-[#C4A77D]">₹{activeLeg.costInr.toLocaleString('en-IN')}</span>
              </div>

              {/* Refined Champagne-Bordered Concierge Note for Transfer Buffer */}
              {activeLeg.transferBufferMin > 0 && (
                <div className="px-3 py-2 rounded-[2px] bg-[#0B100D]/70 border-l-2 border-l-[#C4A77D] border-y border-r border-[#C4A77D]/18 text-[10.5px] font-mono text-[#D4DDD6]">
                  Transfer Buffer: <span className="text-[#C4A77D]">{activeLeg.transferBufferMin} min</span> synchronized hub window
                </div>
              )}

              {Array.isArray(activeLeg.stops) && activeLeg.stops.length > 0 && (
                <div className="pt-2 border-t border-[#C4A77D]/12">
                  <span className="block text-[9.5px] uppercase tracking-[0.18em] text-[#8E9B90] mb-1.5">
                    Intermediate Halts ({activeLeg.stops.length})
                  </span>
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                    {activeLeg.stops.map((st, idx) => (
                      <div key={`${st.code}-${idx}`} className="flex items-center justify-between text-[10.5px] font-mono tabular-nums">
                        <span className="text-[#D4DDD6] truncate">
                          <strong className="text-[#C4A77D]">{st.code}</strong> {st.name}
                        </span>
                        <span className="text-[#8E9B90] shrink-0">{st.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeLeg.notes && (
                <p className="text-[11px] text-[#8E9B90] leading-relaxed flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
                  <span>{activeLeg.notes}</span>
                </p>
              )}
            </div>

            {/* Numbered Leg Switcher */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {route.legs.map((leg, idx) => (
                <button
                  key={leg.id}
                  type="button"
                  onClick={() => onSelectLeg?.(idx)}
                  className={`px-2.5 py-1 rounded-[2px] text-[10px] font-mono tabular-nums shrink-0 border transition-colors cursor-pointer ${
                    idx === activeLegIndex
                      ? 'bg-[#142219] border-[#C4A77D] text-[#F1F3ED]'
                      : 'bg-transparent border-[#C4A77D]/16 text-[#8E9B90] hover:text-[#F1F3ED]'
                  }`}
                >
                  0{idx + 1}. {leg.from.code}→{leg.to.code}
                </button>
              ))}
            </div>

            {/* Alternative Corridors */}
            {alternativeRoutes.length > 0 && onSelectRoute && (
              <div className="pt-2.5 border-t border-[#C4A77D]/14">
                <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90] mb-2">
                  Alternative Options
                </span>
                <div className="divide-y divide-[#C4A77D]/12 border-y border-[#C4A77D]/14">
                  {alternativeRoutes.slice(0, 2).map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => onSelectRoute(alt.id)}
                      className="w-full text-left py-2.5 px-1 hover:bg-[#142219]/40 flex items-center justify-between gap-2 text-[11px] transition-colors cursor-pointer"
                    >
                      <span className="text-[#D4DDD6] truncate">{alt.name}</span>
                      <span className="font-mono tabular-nums text-[#C4A77D] shrink-0">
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
