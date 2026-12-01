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
 * Bottom floating Journey Timeline & Step-by-Step Scrubber HUD.
 * Syncs active leg selection with the 3D globe arcs and telemetry drawer.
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
        y: 28,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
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
      className="w-full max-w-3xl mx-auto rounded-2xl bg-[#0B100D]/85 backdrop-blur-xl border border-[#C4A77D]/25 shadow-[0_20px_50px_rgba(0,0,0,0.65)] px-4 py-3 sm:px-5 sm:py-3.5"
    >
      {/* Top Telemetry & Playback Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#17221A] border border-[#C4A77D]/35 flex items-center justify-center shrink-0">
            <ActiveIcon className="w-4 h-4" style={{ color: modeMeta.color }} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D]">
                Leg {activeLegIndex + 1} of {totalLegs} • {modeMeta.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#F1F3ED] truncate">
              {activeLeg.from.code} → {activeLeg.to.code} • {activeLeg.carrier}
            </p>
          </div>
        </div>

        {/* Playback Controls + Quick Metrics */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 mr-2 text-[11px] font-mono text-[#A6B1A7]">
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
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-[#D4DDD6] transition-colors cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause journey playback' : 'Play journey playback'}
            className="px-3 py-1.5 rounded-lg bg-[#315B40] hover:bg-[#3b6d4d] text-[#F1F3ED] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectLeg?.(Math.min(totalLegs - 1, activeLegIndex + 1))}
            disabled={activeLegIndex === totalLegs - 1}
            aria-label="Next journey leg"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-35 border border-white/10 text-[#D4DDD6] transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Step Scrubber Track */}
      <div className="relative pt-1">
        <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden mb-2.5">
          <div
            className="h-full bg-gradient-to-r from-[#315B40] via-[#91B39A] to-[#C4A77D] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalLegs}, minmax(0, 1fr))` }}>
          {route.legs.map((leg, idx) => {
            const lm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
            const Icon = MODE_ICONS[leg.mode] || Train;
            const active = idx === activeLegIndex;
            return (
              <button
                key={leg.id}
                type="button"
                onClick={() => onSelectLeg?.(idx)}
                className={`px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-[#17221A] border-[#C4A77D]/60 text-[#F1F3ED]'
                    : 'bg-[#111A14]/60 border-white/8 text-[#8F9E93] hover:text-[#D4DDD6] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono font-semibold truncate">
                    {leg.from.code}→{leg.to.code}
                  </span>
                  <Icon className="w-3 h-3 shrink-0" style={{ color: lm.color }} />
                </div>
                <div className="text-[9.5px] font-mono opacity-80 truncate">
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
