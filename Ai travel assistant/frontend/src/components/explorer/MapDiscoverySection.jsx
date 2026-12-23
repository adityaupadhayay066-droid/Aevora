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
      className="bg-[#14231C] text-[#F1EBDD] py-16 sm:py-24 border-b border-[rgba(220,215,195,0.15)]"
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[#BDA77E] block mb-2">
              Geographic Cartography
            </span>
            <h2 className="font-atelier text-3xl sm:text-5xl text-[#F1EBDD] font-normal">
              Map-First <span className="italic text-[#BDA77E]">Route Discovery.</span>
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
                    ? 'bg-[#BDA77E] border-[#BDA77E] text-[#0C1712] font-semibold'
                    : 'bg-[#0C1712] border-[rgba(220,215,195,0.15)] text-[#D8C9AB] hover:border-[#BDA77E]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Large Interactive Geographic Globe */}
          <div className="lg:col-span-8 rounded-[2px] border border-[rgba(220,215,195,0.18)] bg-[#0C1712] overflow-hidden flex flex-col">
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

            <div className="px-5 py-3 bg-[#0C1712] border-t border-[rgba(220,215,195,0.12)] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#899889]">
              <span>Orbit: Drag &bull; Zoom: Scroll &bull; Select Waypoint: Click Marker</span>
              {selectedWaypoint ? (
                <button
                  type="button"
                  onClick={() => setSelectedWaypoint(null)}
                  className="text-[#BDA77E] hover:underline cursor-pointer"
                >
                  Focused: {selectedWaypoint.name} ({selectedWaypoint.code}) &times;
                </button>
              ) : (
                <span>{routesCount} live route(s) mapped</span>
              )}
            </div>
          </div>

          {/* Compact Journey Summary & Leg Details */}
          <div className="lg:col-span-4 rounded-[2px] border border-[rgba(220,215,195,0.18)] bg-[#0C1712] p-6 flex flex-col justify-between gap-6">
            {activeRoute ? (
              <>
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-[rgba(220,215,195,0.12)]">
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#BDA77E]">
                      Selected Corridor
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#D8C9AB] hover:text-[#BDA77E] cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{isPlaying ? 'Pause' : 'Animate'}</span>
                    </button>
                  </div>

                  <div>
                    <h3 className="font-atelier text-2xl text-[#F1EBDD] leading-snug">
                      {activeRoute.provider || activeRoute.name}
                    </h3>
                    <p className="text-xs font-mono text-[#899889] mt-1">
                      {activeRoute.origin?.city} ({activeRoute.origin?.code}) &rarr;{' '}
                      {activeRoute.destination?.city} ({activeRoute.destination?.code})
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 py-3 border-y border-[rgba(220,215,195,0.12)] font-mono">
                    <div>
                      <span className="block text-[9.5px] uppercase text-[#899889]">Duration</span>
                      <span className="text-xs text-[#F1EBDD]">
                        {formatDuration(activeRoute.totalDurationMin)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-[#899889]">Distance</span>
                      <span className="text-xs text-[#F1EBDD]">{activeRoute.totalDistanceKm} km</span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-[#899889]">Fare</span>
                      <span className="text-xs text-[#BDA77E] font-semibold">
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
                              ? 'bg-[#14231C] border-[#BDA77E]'
                              : 'bg-transparent border-[rgba(220,215,195,0.12)] hover:border-[rgba(220,215,195,0.35)]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-[#BDA77E] mb-1">
                            <span className="uppercase">{leg.mode} &bull; Leg {idx + 1}</span>
                            <span>{formatDuration(leg.durationMin)}</span>
                          </div>
                          <p className="text-xs text-[#F1EBDD] font-medium truncate">
                            {leg.from?.code} ({leg.from?.departure}) &rarr; {leg.to?.code} ({leg.to?.arrival})
                          </p>
                          <p className="text-[11px] text-[#899889] truncate mt-0.5">{leg.carrier}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBookActive?.(activeRoute)}
                  className="w-full py-3 rounded-[2px] bg-[#BDA77E] hover:bg-[#D8C9AB] text-[#0C1712] text-[11px] font-semibold uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Proceed to Booking</span>
                </button>
              </>
            ) : (
              <div className="my-auto text-center space-y-3 py-8">
                <Compass className="w-8 h-8 text-[#BDA77E] mx-auto opacity-80" />
                <h3 className="font-atelier text-2xl text-[#F1EBDD]">Default Exploration Mode</h3>
                <p className="text-xs text-[#899889] leading-relaxed">
                  Search any origin and destination above to plot verified geographic coordinates, animated gold arcs, and station markers on the globe.
                </p>
                <div className="pt-2 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#BDA77E]">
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
