import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Play, Pause, SkipBack, SkipForward,
  Train, Plane, Bus, Ship, Clock, Navigation
} from 'lucide-react';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Bottom Floating Architectural Journey Timeline & Leg Scrubber.
 */
export default function JourneyTimelineHUD({
  route,
  activeLegIndex,
  isPlaying,
  reducedMotion,
  onTogglePlay,
  onSelectLeg,
}) {
  const hudRef = useRef(null);

  useEffect(() => {
    if (reducedMotion || !hudRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(hudRef.current, {
        y: 24,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, hudRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  if (!route || !Array.isArray(route.legs) || route.legs.length === 0) {
    return null;
  }

  const activeLeg = route.legs[activeLegIndex] || route.legs[0];
  const modeMeta = TRANSPORT_MODES[activeLeg.mode] || TRANSPORT_MODES.rail;
  const ActiveIcon = MODE_ICONS[activeLeg.mode] || Train;
  const totalLegs = route.legs.length;
  const progressPct = totalLegs > 1 ? (activeLegIndex / (totalLegs - 1)) * 100 : 100;

  return (
    <section
      ref={hudRef}
      aria-label="Journey Timeline Scrubber"
      className="w-full max-w-3xl mx-auto rounded-[2px] bg-[#0E1511]/88 backdrop-blur-md border border-[#C4A77D]/18 shadow-[0_24px_60px_rgba(0,0,0,0.7)] px-4 py-3 sm:px-5 sm:py-3.5 font-atelier-sans"
    >
      {/* Top Telemetry & Playback Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[2px] bg-[#142219] border border-[#C4A77D]/30 flex items-center justify-center shrink-0">
            <ActiveIcon className="w-3.5 h-3.5 text-[#C4A77D]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[9.5px] font-mono tabular-nums uppercase tracking-[0.2em] text-[#C4A77D]">
                0{activeLegIndex + 1} / 0{totalLegs} • {modeMeta.label}
              </span>
            </div>
            <p className="font-atelier text-base sm:text-lg font-normal text-[#F1F3ED] truncate leading-tight">
              {activeLeg.from.code} → {activeLeg.to.code} • {activeLeg.carrier}
            </p>
          </div>
        </div>

        {/* Playback Controls + Tabular Metrics */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 mr-2 text-[11px] font-mono tabular-nums text-[#8E9B90]">
            <span className="flex items-center gap-1">
              <Navigation className="w-3 h-3 text-[#91B39A]" />
              {activeLeg.distanceKm} km
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#C4A77D]" />
              {formatDuration(activeLeg.durationMin)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectLeg?.(Math.max(0, activeLegIndex - 1))}
            disabled={activeLegIndex === 0}
            aria-label="Previous journey leg"
            className="p-1.5 rounded-[2px] border border-[#C4A77D]/20 hover:border-[#C4A77D]/50 disabled:opacity-30 text-[#D4DDD6] transition-colors cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause journey playback' : 'Play journey playback'}
            className="px-4 py-1.5 rounded-[2px] bg-[#C4A77D] hover:bg-[#d3b992] text-[#0B100D] text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectLeg?.(Math.min(totalLegs - 1, activeLegIndex + 1))}
            disabled={activeLegIndex === totalLegs - 1}
            aria-label="Next journey leg"
            className="p-1.5 rounded-[2px] border border-[#C4A77D]/20 hover:border-[#C4A77D]/50 disabled:opacity-30 text-[#D4DDD6] transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Gold Progress Hairline + Numbered Leg Markers */}
      <div className="relative pt-1">
        <div className="h-[1.5px] w-full bg-[#C4A77D]/16 overflow-hidden mb-2.5">
          <div
            className="h-full bg-[#C4A77D] transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalLegs}, minmax(0, 1fr))` }}>
          {route.legs.map((leg, idx) => {
            const Icon = MODE_ICONS[leg.mode] || Train;
            const active = idx === activeLegIndex;
            return (
              <button
                key={leg.id}
                type="button"
                onClick={() => onSelectLeg?.(idx)}
                className={`px-2.5 py-1.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#142219] border-[#C4A77D] text-[#F1F3ED]'
                    : 'bg-transparent border-[#C4A77D]/14 text-[#8E9B90] hover:text-[#F1F3ED] hover:border-[#C4A77D]/35'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono tabular-nums tracking-[0.06em] truncate">
                    <span className={active ? 'text-[#C4A77D]' : 'text-[#8E9B90]'}>0{idx + 1}</span>{' '}
                    {leg.from.code}→{leg.to.code}
                  </span>
                  <Icon className="w-3 h-3 shrink-0 text-[#C4A77D]" />
                </div>
                <div className="text-[9.5px] font-mono tabular-nums opacity-75 truncate">
                  {formatDuration(leg.durationMin)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
