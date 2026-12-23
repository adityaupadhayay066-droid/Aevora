import React from 'react';
import { Compass, MapPin, Navigation, Play, Pause } from 'lucide-react';
import Container from '../ui/Container';
import GlobeCanvas from './GlobeCanvas';
import { CAMERA_PRESETS, formatDuration } from '../../data/routeExplorerData';

/**
 * 03 / Map-First Route Discovery (#14231C Deep Forest Green)
 */
export default function MapDiscoverySection({
  activeRoute,
  routesCount = 0,
  activeLegIndex,
  setActiveLegIndex,
  activeModes,
  selectedWaypoint,
  setSelectedWaypoint,
  cameraTarget,
  reducedMotion,
  isPlaying,
  setIsPlaying,
  activePreset,
  onSelectPreset,
  onFocusWaypoint,
  onBookActive,
}) {
  return (
    <section
      id="map-discovery"
      className="bg-[#05080D] text-[#F1F3ED] py-16 sm:py-24 border-b border-white/[0.12]"
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] block mb-2">
              Geographic Cartography
            </span>
            <h2 className="font-atelier text-3xl sm:text-5xl text-white font-normal">
              Map-First <span className="italic text-[#C7AD85]">Route Discovery.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset?.(preset.id)}
                className={`px-3 py-1.5 rounded-[2px] border text-[10px] font-mono uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                  activePreset === preset.id
                    ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                    : 'bg-[#0B111A] border-white/[0.14] text-[#B8BEC7] hover:border-[#C7AD85]/60'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Large Interactive Geographic Globe */}
          <div className="lg:col-span-8 rounded-[2px] border border-white/[0.14] bg-[#0B111A] overflow-hidden flex flex-col">
            <div className="h-[380px] sm:h-[480px] lg:h-[540px] w-full relative">
              <GlobeCanvas
                activeRoute={activeRoute}
                activeLegIndex={activeLegIndex}
                activeModes={activeModes}
                selectedWaypoint={selectedWaypoint}
                cameraTarget={cameraTarget}
                reducedMotion={reducedMotion}
                onSelectLeg={(idx) => {
                  setIsPlaying(false);
                  setActiveLegIndex(idx);
                }}
                onSelectWaypoint={onFocusWaypoint}
              />
            </div>

            <div className="px-5 py-3 bg-[#05080D] border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#858D99]">
              <span>Orbit: Drag &bull; Zoom: Scroll &bull; Select Waypoint: Click Marker</span>
              {selectedWaypoint ? (
                <button
                  type="button"
                  onClick={() => setSelectedWaypoint(null)}
                  className="text-[#C7AD85] hover:underline cursor-pointer"
                >
                  Focused: {selectedWaypoint.name} ({selectedWaypoint.code}) &times;
                </button>
              ) : (
                <span>{routesCount} live route(s) mapped</span>
              )}
            </div>
          </div>

          {/* Compact Journey Summary & Leg Details */}
          <div className="lg:col-span-4 rounded-[2px] border border-white/[0.14] bg-[#0B111A] p-6 flex flex-col justify-between gap-6">
            {activeRoute ? (
              <>
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.1]">
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                      Selected Corridor
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#B8BEC7] hover:text-[#C7AD85] cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{isPlaying ? 'Pause' : 'Animate'}</span>
                    </button>
                  </div>

                  <div>
                    <h3 className="font-atelier text-2xl text-white leading-snug">
                      {activeRoute.provider || activeRoute.name}
                    </h3>
                    <p className="text-xs font-mono text-[#858D99] mt-1">
                      {activeRoute.origin?.city} ({activeRoute.origin?.code}) &rarr;{' '}
                      {activeRoute.destination?.city} ({activeRoute.destination?.code})
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/[0.1] font-mono">
                    <div>
                      <span className="block text-[9.5px] uppercase text-[#858D99]">Duration</span>
                      <span className="text-xs text-white">
                        {formatDuration(activeRoute.totalDurationMin)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-[#858D99]">Distance</span>
                      <span className="text-xs text-white">{activeRoute.totalDistanceKm} km</span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-[#858D99]">Fare</span>
                      <span className="text-xs text-[#C7AD85] font-semibold">
                        ₹{Number(activeRoute.estimatedCostInr || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Route Legs */}
                  <div className="space-y-2.5 max-h-[220px] overflow-y-auto aveora-scroll pr-1">
                    {activeRoute.legs.map((leg, idx) => {
                      const active = idx === activeLegIndex;
                      return (
                        <button
                          key={leg.id || idx}
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            setActiveLegIndex(idx);
                          }}
                          className={`w-full text-left p-3 rounded-[2px] border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#05080D] border-[#C7AD85]'
                              : 'bg-transparent border-white/[0.1] hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-[#C7AD85] mb-1">
                            <span className="uppercase">{leg.mode} &bull; Leg {idx + 1}</span>
                            <span>{formatDuration(leg.durationMin)}</span>
                          </div>
                          <p className="text-xs text-white font-medium truncate">
                            {leg.from?.code} ({leg.from?.departure}) &rarr; {leg.to?.code} ({leg.to?.arrival})
                          </p>
                          <p className="text-[11px] text-[#858D99] truncate mt-0.5">{leg.carrier}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBookActive?.(activeRoute)}
                  className="w-full py-3 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Proceed to Booking</span>
                </button>
              </>
            ) : (
              <div className="my-auto text-center space-y-3 py-8">
                <Compass className="w-8 h-8 text-[#C7AD85] mx-auto opacity-80" />
                <h3 className="font-atelier text-2xl text-white">Default Exploration Mode</h3>
                <p className="text-xs text-[#858D99] leading-relaxed">
                  Search any origin and destination above to plot verified geographic coordinates, animated gold arcs, and station markers on the globe.
                </p>
                <div className="pt-2 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>No Arbitrary Routes Displayed</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
