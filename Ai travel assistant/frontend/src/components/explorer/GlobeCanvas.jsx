import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Globe2 } from 'lucide-react';
import { GLOBE_RADIUS } from '../../data/routeExplorerData';
import { latLngToVector3 } from './geoUtils';
import RouteArcs from './RouteArcs';
import WaypointMarkers from './WaypointMarkers';

/**
 * Error boundary around WebGL Canvas so rendering issues degrade gracefully.
 */
class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B100D] text-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-[#17221A] border border-[#C4A77D]/30 flex items-center justify-center mb-4">
            <Globe2 className="w-6 h-6 text-[#C4A77D]" />
          </div>
          <h3 className="font-display text-lg font-semibold text-[#F1F3ED] mb-1">
            3D Spatial Canvas Unavailable
          </h3>
          <p className="text-xs text-[#8F9E93] max-w-sm">
            WebGL hardware acceleration is unavailable in this browser context. Route telemetry and timeline controls remain active.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Smooth camera fly-to controller that eases toward `cameraTarget` and yields
 * control back to OrbitControls as soon as the user interacts or arrival completes.
 */
function CameraRig({ cameraTarget, controlsRef, reducedMotion }) {
  const { camera } = useThree();
  const isAnimatingRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(0, 2.5, 7.2));

  useEffect(() => {
    if (!cameraTarget) return;
    const dist = cameraTarget.distance || 6.5;
    const targetVec = latLngToVector3(cameraTarget.lat, cameraTarget.lng, dist);
    desiredPosRef.current.copy(targetVec);

    if (reducedMotion) {
      camera.position.copy(targetVec);
      camera.lookAt(0, 0, 0);
      controlsRef.current?.update();
      isAnimatingRef.current = false;
    } else {
      isAnimatingRef.current = true;
    }
  }, [cameraTarget, camera, controlsRef, reducedMotion]);

  // Cancel fly-to immediately if user grabs the globe
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return undefined;
    const onStart = () => {
      isAnimatingRef.current = false;
    };
    controls.addEventListener('start', onStart);
    return () => {
      controls.removeEventListener('start', onStart);
    };
  }, [controlsRef]);

  useFrame((_, delta) => {
    if (!isAnimatingRef.current) return;
    const step = 1 - Math.exp(-3.4 * Math.min(delta, 0.05));
    camera.position.lerp(desiredPosRef.current, step);
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();

    if (camera.position.distanceTo(desiredPosRef.current) < 0.04) {
      isAnimatingRef.current = false;
    }
  });

  return null;
}

/**
 * Procedural dark obsidian-emerald Earth sphere with graticule & atmospheric rim.
 */
function EarthSphere() {
  const { coreGeom, wireGeom, atmoGeom } = useMemo(() => {
    return {
      coreGeom: new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64),
      wireGeom: new THREE.SphereGeometry(GLOBE_RADIUS + 0.006, 36, 24),
      atmoGeom: new THREE.SphereGeometry(GLOBE_RADIUS * 1.05, 48, 48),
    };
  }, []);

  useEffect(() => {
    return () => {
      coreGeom.dispose();
      wireGeom.dispose();
      atmoGeom.dispose();
    };
  }, [coreGeom, wireGeom, atmoGeom]);

  return (
    <group>
      {/* Core obsidian-forest globe */}
      <mesh geometry={coreGeom} receiveShadow>
        <meshStandardMaterial
          color="#0F1913"
          roughness={0.82}
          metalness={0.18}
        />
      </mesh>

      {/* Fine graticule wireframe */}
      <mesh geometry={wireGeom}>
        <meshBasicMaterial
          color="#315B40"
          wireframe
          transparent
          opacity={0.22}
        />
      </mesh>

      {/* Subtle brass-emerald atmospheric rim */}
      <mesh geometry={atmoGeom}>
        <meshBasicMaterial
          color="#315B40"
          transparent
          opacity={0.07}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

/**
 * Interactive 3D Globe & Route Visualization Canvas.
 */
export default function GlobeCanvas({
  activeRoute,
  activeLegIndex,
  activeModes,
  selectedWaypoint,
  cameraTarget,
  reducedMotion,
  onSelectLeg,
  onSelectWaypoint,
}) {
  const controlsRef = useRef(null);

  return (
    <CanvasErrorBoundary>
      <div className="relative w-full h-full bg-[#0B100D]">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0.8, 2.6, 7.2], fov: 42, near: 0.1, far: 100 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#0B100D']} />
          <fog attach="fog" args={['#0B100D', 12, 26]} />

          <ambientLight intensity={0.75} color="#D4DDD6" />
          <directionalLight position={[8, 6, 8]} intensity={1.35} color="#F1F3ED" />
          <pointLight position={[-8, -5, -6]} intensity={0.55} color="#315B40" />

          <Suspense fallback={null}>
            {!reducedMotion && (
              <Stars
                radius={28}
                depth={20}
                count={1100}
                factor={2.2}
                saturation={0}
                fade
                speed={0.4}
              />
            )}

            <EarthSphere />

            <RouteArcs
              route={activeRoute}
              activeLegIndex={activeLegIndex}
              activeModes={activeModes}
              reducedMotion={reducedMotion}
              onSelectLeg={onSelectLeg}
            />

            <WaypointMarkers
              route={activeRoute}
              activeLegIndex={activeLegIndex}
              selectedWaypoint={selectedWaypoint}
              reducedMotion={reducedMotion}
              onSelectWaypoint={onSelectWaypoint}
            />

            <CameraRig
              cameraTarget={cameraTarget}
              controlsRef={controlsRef}
              reducedMotion={reducedMotion}
            />

            <OrbitControls
              ref={controlsRef}
              enableDamping
              dampingFactor={0.07}
              enablePan={false}
              minDistance={4.3}
              maxDistance={12.5}
              rotateSpeed={0.65}
              zoomSpeed={0.85}
            />
          </Suspense>
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
