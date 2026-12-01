import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useRouteExplorer } from '../hooks/useRouteExplorer';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import GlobeCanvas from '../components/explorer/GlobeCanvas';
import RouteFilterBar from '../components/explorer/RouteFilterBar';
import JourneyTimelineHUD from '../components/explorer/JourneyTimelineHUD';
import RouteDetailsDrawer from '../components/explorer/RouteDetailsDrawer';

/**
 * Phase 3 — Route Explorer Page
 * Full-viewport interactive 3D globe, multi-modal route arc visualizer,
 * journey timeline scrubber, and telemetry details drawer.
 */
export default function RouteExplorerPage() {
  const [searchParams] = useSearchParams();
  const initialCorridor = searchParams.get('corridor');
  const reducedMotion = usePrefersReducedMotion();

  const {
    routes,
    activeRoute,
    activeLegIndex,
    setActiveLegIndex,
    selectedWaypoint,
    setSelectedWaypoint,
    isPlaying,
    setIsPlaying,
    originQuery,
    setOriginQuery,
    destinationQuery,
    setDestinationQuery,
    activeModes,
    toggleMode,
    cameraTarget,
    selectRoute,
    focusWaypoint,
    focusPreset,
    searchBackendRoutes,
    resetFilters,
    isLoading,
    dataSource,
  } = useRouteExplorer(initialCorridor);

  return (
    <div className="relative min-h-screen lg:h-screen w-full bg-[#0B100D] text-[#F1F3ED] overflow-x-hidden lg:overflow-hidden pt-16 sm:pt-[68px]">
      {/* 3D Globe Canvas: full-bleed background on desktop, dedicated top viewport on mobile */}
      <div className="relative h-[46vh] min-h-[320px] lg:absolute lg:inset-0 lg:h-full w-full z-0">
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
          onSelectWaypoint={focusWaypoint}
        />

        {/* Subtle Top-Center Spatial Hint */}
        <div className="pointer-events-none absolute top-3 lg:top-20 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B100D]/75 border border-[#C4A77D]/25 backdrop-blur-md text-[11px] font-mono text-[#D4DDD6]">
          <Sparkles className="w-3.5 h-3.5 text-[#C4A77D]" />
          <span>Drag to orbit • Scroll to zoom • Click any node or arc</span>
        </div>
      </div>

      {/* Responsive HUD Overlay Grid */}
      <div className="relative z-10 lg:pointer-events-none lg:h-[calc(100vh-68px)] p-4 sm:p-5 lg:p-6 flex flex-col justify-between gap-4">
        {/* Top Row: Left Filter Bar & Right Details Drawer */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="lg:pointer-events-auto">
            <RouteFilterBar
              routes={routes}
              activeRoute={activeRoute}
              originQuery={originQuery}
              setOriginQuery={setOriginQuery}
              destinationQuery={destinationQuery}
              setDestinationQuery={setDestinationQuery}
              activeModes={activeModes}
              toggleMode={toggleMode}
              isLoading={isLoading}
              dataSource={dataSource}
              reducedMotion={reducedMotion}
              onSelectRoute={selectRoute}
              onSearch={searchBackendRoutes}
              onReset={resetFilters}
              onFocusPreset={focusPreset}
            />
          </div>

          <div className="lg:pointer-events-auto order-3 lg:order-2">
            <RouteDetailsDrawer
              route={activeRoute}
              activeLegIndex={activeLegIndex}
              selectedWaypoint={selectedWaypoint}
              reducedMotion={reducedMotion}
              onClearWaypoint={() => setSelectedWaypoint(null)}
              onSelectLeg={(idx) => {
                setIsPlaying(false);
                setActiveLegIndex(idx);
              }}
            />
          </div>
        </div>

        {/* Bottom Row: Journey Timeline & Step Scrubber */}
        <div className="lg:pointer-events-auto order-2 lg:order-3">
          <JourneyTimelineHUD
            route={activeRoute}
            activeLegIndex={activeLegIndex}
            isPlaying={isPlaying}
            reducedMotion={reducedMotion}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onSelectLeg={(idx) => {
              setIsPlaying(false);
              setActiveLegIndex(idx);
            }}
          />
        </div>
      </div>
    </div>
  );
}
