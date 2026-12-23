import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { Globe2 } from 'lucide-react';
import { GLOBE_RADIUS } from '../../data/routeExplorerData';
import {
  latLngToVector3,
  buildEarthCartographyTextures,
  buildCoastlineGeometry,
  buildGraticuleGeometry,
} from './geoUtils';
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
          <div className="w-11 h-11 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/30 flex items-center justify-center mb-4">
            <Globe2 className="w-5 h-5 text-[#C4A77D]" />
          </div>
          <h3 className="font-atelier text-xl font-normal text-[#F1F3ED] mb-1">
            Spatial Cartography Unavailable
          </h3>
          <p className="text-xs text-[#8E9B90] max-w-sm">
            WebGL hardware acceleration is unavailable in this browser context. Route telemetry and timeline controls remain active.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Evaluates a CSS cubic-bezier(0.22, 1, 0.36, 1) ease curve for weighted luxury camera fly-tos.
 */
function easeLuxCubicBezier(t) {
  // Fast analytical approximation of cubic-bezier(0.22, 1, 0.36, 1)
  const inv = 1 - t;
  return 1 - Math.pow(inv, 3.2);
}

/**
 * Smooth spherical camera fly-to controller with cubic-bezier(0.22, 1, 0.36, 1) easing
 * that arcs cleanly around the globe surface and yields immediately on user interaction.
 */
function CameraRig({ cameraTarget, controlsRef, reducedMotion }) {
  const { camera } = useThree();
  const animStateRef = useRef({
    active: false,
    elapsed: 0,
    duration: 1.15,
    startDir: new THREE.Vector3(0, 0, 1),
    endDir: new THREE.Vector3(0, 0, 1),
    startDist: 6.5,
    endDist: 6.5,
  });
  const scratchVec = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!cameraTarget) return;
    const dist = cameraTarget.distance || 6.2;
    const targetVec = latLngToVector3(cameraTarget.lat, cameraTarget.lng, dist);

    if (reducedMotion) {
      camera.position.copy(targetVec);
      camera.lookAt(0, 0, 0);
      controlsRef.current?.update();
      animStateRef.current.active = false;
      return;
    }

    const startDist = camera.position.length() || 6.5;
    animStateRef.current = {
      active: true,
      elapsed: 0,
      duration: 1.15,
      startDir: camera.position.clone().normalize(),
      endDir: targetVec.clone().normalize(),
      startDist,
      endDist: dist,
    };
  }, [cameraTarget, camera, controlsRef, reducedMotion]);

  // Yield control immediately if user drags or zooms
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return undefined;
    const onStart = () => {
      animStateRef.current.active = false;
    };
    controls.addEventListener('start', onStart);
    return () => {
      controls.removeEventListener('start', onStart);
    };
  }, [controlsRef]);

  useFrame((_, delta) => {
    const st = animStateRef.current;
    if (!st.active) return;

    st.elapsed += Math.min(delta, 0.05);
    const rawT = Math.min(1, st.elapsed / st.duration);
    const eased = easeLuxCubicBezier(rawT);

    // Spherical interpolation around globe center + subtle altitude lift at midpoint
    scratchVec.lerpVectors(st.startDir, st.endDir, eased).normalize();
    const arcLift = Math.sin(rawT * Math.PI) * 0.32;
    const currentDist = THREE.MathUtils.lerp(st.startDist, st.endDist, eased) + arcLift;

    camera.position.copy(scratchVec.multiplyScalar(currentDist));
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();

    if (rawT >= 1) {
      st.active = false;
    }
  });

  return null;
}

/**
 * Animated brushed-brass astrolabe orbital rings surrounding the luxury globe.
 */
function OrbitalAstrolabe({ reducedMotion }) {
  const outerRingRef = useRef(null);
  const innerRingRef = useRef(null);
  const eqRingRef = useRef(null);

  const { outerGeom, innerGeom, eqGeom } = useMemo(() => {
    return {
      outerGeom: new THREE.TorusGeometry(GLOBE_RADIUS * 1.16, 0.0045, 8, 128),
      innerGeom: new THREE.TorusGeometry(GLOBE_RADIUS * 1.09, 0.0035, 8, 128),
      eqGeom: new THREE.TorusGeometry(GLOBE_RADIUS * 1.045, 0.0025, 6, 128),
    };
  }, []);

  useEffect(() => {
    return () => {
      outerGeom.dispose();
      innerGeom.dispose();
      eqGeom.dispose();
    };
  }, [outerGeom, innerGeom, eqGeom]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += dt * 0.045;
      outerRingRef.current.rotation.y += dt * 0.025;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= dt * 0.035;
      innerRingRef.current.rotation.x += dt * 0.02;
    }
    if (eqRingRef.current) {
      eqRingRef.current.rotation.z += dt * 0.015;
    }
  });

  return (
    <group>
      <mesh ref={outerRingRef} geometry={outerGeom} rotation={[Math.PI / 2.6, 0.35, 0]}>
        <meshBasicMaterial color="#C4A77D" transparent opacity={0.22} />
      </mesh>
      <mesh ref={innerRingRef} geometry={innerGeom} rotation={[-Math.PI / 3.1, -0.42, 0.2]}>
        <meshBasicMaterial color="#91B39A" transparent opacity={0.18} />
      </mesh>
      <mesh ref={eqRingRef} geometry={eqGeom} rotation={[Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color="#C4A77D" transparent opacity={0.14} />
      </mesh>
    </group>
  );
}

/**
 * Obsidian & Brushed-Brass Luxury Cartography Globe:
 * Vector continental landmasses, bump relief, 1px champagne coastlines,
 * subtle graticule lines, and breathing emerald-gold atmospheric halo.
 */
function LuxuryEarthSphere({ reducedMotion }) {
  const haloMatRef = useRef(null);

  const {
    coreGeom,
    atmoInnerGeom,
    atmoOuterGeom,
    coastlineGeom,
    graticuleGeom,
    diffuseTexture,
    bumpTexture,
  } = useMemo(() => {
    const { diffuseTexture: dTex, bumpTexture: bTex } = buildEarthCartographyTextures();
    return {
      coreGeom: new THREE.SphereGeometry(GLOBE_RADIUS, 72, 72),
      atmoInnerGeom: new THREE.SphereGeometry(GLOBE_RADIUS * 1.028, 48, 48),
      atmoOuterGeom: new THREE.SphereGeometry(GLOBE_RADIUS * 1.065, 48, 48),
      coastlineGeom: buildCoastlineGeometry(GLOBE_RADIUS + 0.004),
      graticuleGeom: buildGraticuleGeometry(GLOBE_RADIUS + 0.0025),
      diffuseTexture: dTex,
      bumpTexture: bTex,
    };
  }, []);

  useEffect(() => {
    return () => {
      coreGeom.dispose();
      atmoInnerGeom.dispose();
      atmoOuterGeom.dispose();
      coastlineGeom.dispose();
      graticuleGeom.dispose();
      diffuseTexture.dispose();
      bumpTexture.dispose();
    };
  }, [
    coreGeom,
    atmoInnerGeom,
    atmoOuterGeom,
    coastlineGeom,
    graticuleGeom,
    diffuseTexture,
    bumpTexture,
  ]);

  useFrame((state) => {
    if (reducedMotion || !haloMatRef.current) return;
    haloMatRef.current.opacity = 0.08 + Math.sin(state.clock.elapsedTime * 0.9) * 0.025;
  });

  return (
    <group>
      {/* Core obsidian ocean + botanical slate landmass sphere with relief bump */}
      <mesh geometry={coreGeom} receiveShadow>
        <meshStandardMaterial
          map={diffuseTexture}
          bumpMap={bumpTexture}
          bumpScale={0.038}
          roughness={0.74}
          metalness={0.18}
        />
      </mesh>

      {/* Delicate 15-degree champagne-brass graticule */}
      <lineSegments geometry={graticuleGeom}>
        <lineBasicMaterial color="#C4A77D" transparent opacity={0.09} />
      </lineSegments>

      {/* Crisp 3D vector continental coastlines */}
      <lineSegments geometry={coastlineGeom}>
        <lineBasicMaterial color="#C4A77D" transparent opacity={0.42} />
      </lineSegments>

      {/* Inner champagne-emerald atmospheric rim */}
      <mesh geometry={atmoInnerGeom}>
        <meshBasicMaterial
          color="#C4A77D"
          transparent
          opacity={0.045}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Breathing outer botanical emerald rim halo */}
      <mesh geometry={atmoOuterGeom}>
        <meshBasicMaterial
          ref={haloMatRef}
          color="#315B40"
          transparent
          opacity={0.085}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

/**
 * Interactive Luxury 3D Globe & Route Cartography Canvas.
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
      <div className="relative w-full h-full bg-[#080C0A]">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0.8, 2.5, 7.6], fov: 40, near: 0.1, far: 100 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={['#080C0A']} />
          <fog attach="fog" args={['#080C0A', 13, 28]} />

          <ambientLight intensity={0.85} color="#D4DDD6" />
          <directionalLight position={[9, 7, 9]} intensity={1.55} color="#F1F3ED" />
          <pointLight position={[-8, -4, -6]} intensity={0.65} color="#C4A77D" />
          <pointLight position={[2, -9, 4]} intensity={0.45} color="#315B40" />

          <Suspense fallback={null}>
            {!reducedMotion && (
              <Stars
                radius={28}
                depth={20}
                count={900}
                factor={1.8}
                saturation={0}
                fade
                speed={0.25}
              />
            )}

            <LuxuryEarthSphere reducedMotion={reducedMotion} />
            <OrbitalAstrolabe reducedMotion={reducedMotion} />

            <RouteArcs
              route={activeRoute?.hasCoordinates !== false ? activeRoute : null}
              activeLegIndex={activeLegIndex}
              activeModes={activeModes}
              reducedMotion={reducedMotion}
              onSelectLeg={onSelectLeg}
            />

            <WaypointMarkers
              route={activeRoute?.hasCoordinates !== false ? activeRoute : null}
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
              autoRotate={!activeRoute && !reducedMotion}
              autoRotateSpeed={0.35}
              minDistance={4.8}
              maxDistance={12.0}
              rotateSpeed={0.62}
              zoomSpeed={0.85}
            />
          </Suspense>
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
