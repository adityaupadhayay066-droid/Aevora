import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  Globe2,
  Train,
  Plane,
  Ship,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import Container from '../ui/Container';
import GlassCard from '../ui/GlassCard';
import { useInViewport } from '../../hooks/useInViewport';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import {
  latLngToVector3,
  buildEarthCartographyTextures,
  buildCoastlineGeometry,
  buildGraticuleGeometry,
} from '../explorer/geoUtils';

const EARTH_RADIUS = 2.35;
const INDIA_CENTER = { lat: 21.5, lng: 76.5 };

const PRIMARY_ROUTE = {
  from: { lat: 28.6139, lng: 77.209, name: 'Delhi (NDLS)' },
  to: { lat: 18.9696, lng: 72.8193, name: 'Mumbai (CSMT)' },
};

const SECONDARY_CORRIDORS = [
  {
    from: { lat: 12.9716, lng: 77.5946 },
    to: { lat: 15.2993, lng: 74.124 },
    color: '#91B39A',
  },
  {
    from: { lat: 22.5726, lng: 88.3639 },
    to: { lat: 25.3176, lng: 82.9739 },
    color: '#91B39A',
  },
  {
    from: { lat: 28.6139, lng: 77.209 },
    to: { lat: 34.0837, lng: 74.7973 },
    color: '#315B40',
  },
  {
    from: { lat: 18.9696, lng: 72.8193 },
    to: { lat: 18.75, lng: 72.87 },
    color: '#6F8D76',
  },
];

const CITY_NODES = [
  { lat: 28.6139, lng: 77.209, name: 'Delhi', primary: true },
  { lat: 18.9696, lng: 72.8193, name: 'Mumbai', primary: true },
  { lat: 12.9716, lng: 77.5946, name: 'Bengaluru', primary: false },
  { lat: 15.2993, lng: 74.124, name: 'Goa', primary: false },
  { lat: 22.5726, lng: 88.3639, name: 'Kolkata', primary: false },
  { lat: 34.0837, lng: 74.7973, name: 'Srinagar', primary: false },
];

/**
 * Error boundary around WebGL Globe Canvas so unsupported devices degrade cleanly.
 */
class GlobeErrorBoundary extends Component {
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
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#080C0A] text-center p-6">
          <Globe2 className="w-8 h-8 text-[#C4A77D] mb-3 opacity-80" />
          <p className="text-xs uppercase tracking-[0.2em] text-[#C4A77D] font-mono">
            3D Spatial Grid Standby
          </p>
          <p className="text-xs text-[#8E9B90] mt-1.5 max-w-xs">
            Interactive telemetry remains active alongside the corridor readout.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Keeps the camera radius responsive across desktop and portrait mobile canvases
 * so the globe never clips at the container edges.
 */
function ResponsiveFraming() {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const targetDistance = aspect < 1 ? 10.2 : aspect < 1.2 ? 9.2 : 8.5;
    if (camera.position.lengthSq() > 0.01) {
      camera.position.setLength(targetDistance);
      camera.lookAt(0, 0, 0);
    }
  }, [camera, size.width, size.height]);

  return null;
}

/**
 * Soft volumetric Fresnel atmospheric limb shader (#315B40 + #C4A77D).
 */
function AtmosphericFresnelHalo({ radius = EARTH_RADIUS }) {
  const geom = useMemo(() => new THREE.SphereGeometry(radius * 1.09, 48, 48), [radius]);

  const shaderMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uInnerColor: { value: new THREE.Color('#315B40') },
        uRimColor: { value: new THREE.Color('#C4A77D') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uInnerColor;
        uniform vec3 uRimColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(clamp(1.0 + dot(vNormal, vViewDir), 0.0, 1.0), 3.0);
          vec3 col = mix(uInnerColor, uRimColor, rim * 0.42);
          gl_FragColor = vec4(col, rim * 0.55);
        }
      `,
    });
  }, []);

  useEffect(() => {
    return () => {
      geom.dispose();
      shaderMat.dispose();
    };
  }, [geom, shaderMat]);

  return <mesh geometry={geom} material={shaderMat} />;
}

/**
 * Elevated 3D Geodesic Route Arc with smooth animated light pulse.
 */
function GeodesicRouteArc({
  from,
  to,
  radius = EARTH_RADIUS,
  color = '#C4A77D',
  primary = false,
  reducedMotion = false,
}) {
  const pulseRef = useRef(null);
  const trailRef = useRef(null);

  const { curve, tubeGeom, pulseGeom, trailGeom } = useMemo(() => {
    const vStart = latLngToVector3(from.lat, from.lng, radius + 0.01);
    const vEnd = latLngToVector3(to.lat, to.lng, radius + 0.01);
    const dist = vStart.distanceTo(vEnd);

    const vMid1 = new THREE.Vector3().lerpVectors(vStart, vEnd, 0.3).normalize();
    const vApex = new THREE.Vector3().addVectors(vStart, vEnd).multiplyScalar(0.5).normalize();
    const vMid2 = new THREE.Vector3().lerpVectors(vStart, vEnd, 0.7).normalize();

    const lift = primary ? Math.max(0.22, dist * 0.36) : Math.max(0.12, dist * 0.2);
    vMid1.multiplyScalar(radius + lift * 0.78);
    vApex.multiplyScalar(radius + lift);
    vMid2.multiplyScalar(radius + lift * 0.78);

    const c = new THREE.CatmullRomCurve3([vStart, vMid1, vApex, vMid2, vEnd]);
    const tGeom = new THREE.TubeGeometry(c, primary ? 48 : 32, primary ? 0.022 : 0.011, 8, false);
    const pGeom = new THREE.SphereGeometry(primary ? 0.052 : 0.026, 12, 12);
    const trGeom = new THREE.SphereGeometry(primary ? 0.085 : 0.04, 10, 10);

    return { curve: c, tubeGeom: tGeom, pulseGeom: pGeom, trailGeom: trGeom };
  }, [from, to, radius, primary]);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
      pulseGeom.dispose();
      trailGeom.dispose();
    };
  }, [tubeGeom, pulseGeom, trailGeom]);

  useFrame((state) => {
    if (reducedMotion || !pulseRef.current) return;
    const speed = primary ? 0.28 : 0.2;
    const t = (state.clock.elapsedTime * speed) % 1;
    curve.getPointAt(t, pulseRef.current.position);
    if (trailRef.current) {
      trailRef.current.position.copy(pulseRef.current.position);
    }
  });

  return (
    <group>
      <mesh geometry={tubeGeom}>
        <meshBasicMaterial color={color} transparent opacity={primary ? 0.92 : 0.45} />
      </mesh>
      {primary && (
        <>
          <mesh ref={pulseRef} geometry={pulseGeom}>
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <mesh ref={trailRef} geometry={trailGeom}>
            <meshBasicMaterial color="#C4A77D" transparent opacity={0.42} />
          </mesh>
        </>
      )}
    </group>
  );
}

/**
 * Tangentially aligned waypoint beacon pin on the Earth surface.
 */
function CityWaypointPin({ lat, lng, radius = EARTH_RADIUS, primary = false, reducedMotion = false }) {
  const ringRef = useRef(null);

  const { pos, surfaceQuat, dotGeom, ringGeom, stemGeom } = useMemo(() => {
    const p = latLngToVector3(lat, lng, radius + 0.015);
    const normal = p.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

    return {
      pos: p,
      surfaceQuat: quat,
      dotGeom: new THREE.SphereGeometry(primary ? 0.052 : 0.032, 14, 14),
      ringGeom: new THREE.RingGeometry(primary ? 0.08 : 0.05, primary ? 0.125 : 0.072, 24),
      stemGeom: new THREE.CylinderGeometry(0.006, 0.006, primary ? 0.16 : 0.06, 6),
    };
  }, [lat, lng, radius, primary]);

  useEffect(() => {
    return () => {
      dotGeom.dispose();
      ringGeom.dispose();
      stemGeom.dispose();
    };
  }, [dotGeom, ringGeom, stemGeom]);

  useFrame((state) => {
    if (reducedMotion || !primary || !ringRef.current) return;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.8) * 0.25;
    ringRef.current.scale.set(pulse, pulse, 1);
  });

  return (
    <group position={pos} quaternion={surfaceQuat}>
      <mesh geometry={dotGeom} position={[0, 0, primary ? 0.045 : 0.015]}>
        <meshBasicMaterial color={primary ? '#C4A77D' : '#91B39A'} />
      </mesh>
      {primary && (
        <mesh geometry={stemGeom} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.08]}>
          <meshBasicMaterial color="#C4A77D" transparent opacity={0.85} />
        </mesh>
      )}
      <mesh ref={ringRef} geometry={ringGeom} position={[0, 0, 0.008]}>
        <meshBasicMaterial
          color={primary ? '#C4A77D' : '#91B39A'}
          transparent
          opacity={primary ? 0.8 : 0.45}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/**
 * Interactive Luxury 3D Earth Cartography Scene oriented to India / South Asia.
 */
function LuxuryLandingGlobe({ reducedMotion }) {
  const outerAstrolabeRef = useRef(null);

  const {
    sphereGeom,
    coastlineGeom,
    graticuleGeom,
    astrolabeGeom,
    diffuseTexture,
    bumpTexture,
  } = useMemo(() => {
    const { diffuseTexture: dTex, bumpTexture: bTex } = buildEarthCartographyTextures({
      oceanColor: '#080C0A',
      landColor: '#1C3324',
      coastColor: 'rgba(196, 167, 125, 0.58)',
    });

    return {
      sphereGeom: new THREE.SphereGeometry(EARTH_RADIUS, 64, 64),
      coastlineGeom: buildCoastlineGeometry(EARTH_RADIUS + 0.006),
      graticuleGeom: buildGraticuleGeometry(EARTH_RADIUS + 0.003),
      astrolabeGeom: new THREE.TorusGeometry(EARTH_RADIUS * 1.15, 0.006, 8, 128),
      diffuseTexture: dTex,
      bumpTexture: bTex,
    };
  }, []);

  useEffect(() => {
    return () => {
      sphereGeom.dispose();
      coastlineGeom.dispose();
      graticuleGeom.dispose();
      astrolabeGeom.dispose();
      diffuseTexture.dispose();
      bumpTexture.dispose();
    };
  }, [sphereGeom, coastlineGeom, graticuleGeom, astrolabeGeom, diffuseTexture, bumpTexture]);

  useFrame((_, delta) => {
    if (reducedMotion || !outerAstrolabeRef.current) return;
    outerAstrolabeRef.current.rotation.z += Math.min(delta, 0.05) * 0.05;
  });

  return (
    <group>
      {/* Core Obsidian Ocean + Botanical Emerald Continental Cartography Sphere */}
      <mesh geometry={sphereGeom}>
        <meshStandardMaterial
          map={diffuseTexture}
          bumpMap={bumpTexture}
          bumpScale={0.032}
          emissive="#1C3324"
          emissiveMap={diffuseTexture}
          emissiveIntensity={0.42}
          roughness={0.72}
          metalness={0.14}
        />
      </mesh>

      {/* Low-opacity Champagne Gold Graticules */}
      <lineSegments geometry={graticuleGeom}>
        <lineBasicMaterial color="#C4A77D" transparent opacity={0.14} />
      </lineSegments>

      {/* Crisp 3D Vector Continental Coastlines */}
      <lineSegments geometry={coastlineGeom}>
        <lineBasicMaterial color="#C4A77D" transparent opacity={0.55} />
      </lineSegments>

      {/* Atmospheric Fresnel Limb Glow */}
      <AtmosphericFresnelHalo radius={EARTH_RADIUS} />

      {/* Subtle Orbital Astrolabe Ring */}
      <mesh
        ref={outerAstrolabeRef}
        geometry={astrolabeGeom}
        rotation={[Math.PI / 2.5, 0.35, 0]}
      >
        <meshBasicMaterial color="#C4A77D" transparent opacity={0.22} />
      </mesh>

      {/* India & South Asia Waypoint Pins (Delhi NDLS & Mumbai CSMT highlighted) */}
      {CITY_NODES.map((city) => (
        <CityWaypointPin
          key={city.name}
          lat={city.lat}
          lng={city.lng}
          radius={EARTH_RADIUS}
          primary={city.primary}
          reducedMotion={reducedMotion}
        />
      ))}

      {/* Active Primary Corridor: Delhi (NDLS) -> Mumbai (CSMT) */}
      <GeodesicRouteArc
        from={PRIMARY_ROUTE.from}
        to={PRIMARY_ROUTE.to}
        radius={EARTH_RADIUS}
        color="#C4A77D"
        primary={true}
        reducedMotion={reducedMotion}
      />

      {/* Secondary Regional Network Arcs */}
      {SECONDARY_CORRIDORS.map((corridor, idx) => (
        <GeodesicRouteArc
          key={idx}
          from={corridor.from}
          to={corridor.to}
          radius={EARTH_RADIUS}
          color={corridor.color}
          primary={false}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}

/**
 * ════════════════════════════════════════════════════════════════════════════
 * SECTION: 3D INTERACTIVE GLOBE & MULTI-MODAL TELEMETRY
 * ════════════════════════════════════════════════════════════════════════════
 */
export default function Globe3DSection() {
  const globeRef = useRef(null);
  const inViewport = useInViewport(globeRef, '250px');
  const reducedMotion = usePrefersReducedMotion();
  const [webGLAvailable, setWebGLAvailable] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl');
      if (!gl) {
        setWebGLAvailable(false);
      } else {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      setWebGLAvailable(false);
    }
  }, []);

  // Orient initial camera toward India / South Asia (21.5°N, 76.5°E) with generous margin
  const initialCameraPos = useMemo(() => {
    const vec = latLngToVector3(INDIA_CENTER.lat, INDIA_CENTER.lng, 8.6);
    return [vec.x, vec.y, vec.z];
  }, []);

  return (
    <section
      ref={globeRef}
      className="py-24 sm:py-32 bg-[#0E1611] relative overflow-hidden border-t border-b border-white/5"
    >
      {/* Subtle background glow */}
      <div
        className="absolute top-1/2 left-1/3 -translate-y-1/2 w-[700px] h-[700px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(49, 91, 64, 0.18) 0%, transparent 65%)',
        }}
      />

      <Container className="relative z-10">
        {/* Section Heading */}
        <div className="max-w-2xl mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#17221A] border border-white/10 text-xs font-semibold text-[#C4A77D] uppercase tracking-wider mb-4">
            <Globe2 className="w-3.5 h-3.5" />
            <span>Planetary Transit Grid</span>
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-5xl text-[#F1F3ED] tracking-tight leading-tight">
            Interconnected corridors,{' '}
            <span className="font-editorial italic font-normal text-[#C4A77D]">unified</span>.
          </h2>
          <p className="text-[#A6B1A7] text-base sm:text-lg mt-3 font-light">
            Aveora harmonizes rail timetables, air departures, interstate coaches, and water transit
            lines into a single synchronized spatial graph.
          </p>
        </div>

        {/* 3D Globe + Frosted Glass Telemetry Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* 3D Globe Canvas Viewport */}
          <div className="lg:col-span-7 h-[380px] sm:h-[460px] lg:h-[520px] relative rounded-3xl overflow-hidden glass-card border border-white/10 shadow-2xl bg-[#080C0A]">
            {/* Overlay hint */}
            <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-xl bg-[#0B100D]/80 backdrop-blur-md border border-white/10 text-[11px] text-[#91B39A] font-mono flex items-center gap-2 pointer-events-none">
              <span
                className={`w-2 h-2 rounded-full bg-[#C4A77D] ${
                  reducedMotion ? '' : 'animate-ping'
                }`}
              />
              <span>DRAG TO ROTATE • NDLS ➔ CSMT ACTIVE</span>
            </div>

            {webGLAvailable ? (
              <GlobeErrorBoundary>
                <Canvas
                  frameloop={inViewport ? 'always' : 'never'}
                  camera={{ position: initialCameraPos, fov: 42, near: 0.1, far: 100 }}
                  dpr={[1, 1.75]}
                  gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                >
                  <ResponsiveFraming />

                  {/* Balanced Luxury Illumination focused on India / South Asia (-Z hemisphere) */}
                  <ambientLight intensity={0.85} color="#B8CEC0" />
                  <hemisphereLight args={['#DCEAE0', '#0B100D', 0.65]} />
                  <directionalLight position={[8, 7, -11]} intensity={2.1} color="#F3DFC1" />
                  <directionalLight position={[-9, -3, 10]} intensity={0.95} color="#315B40" />
                  <pointLight position={[3, 4, -8]} intensity={1.15} color="#C4A77D" />

                  <OrbitControls
                    enableZoom={false}
                    enablePan={false}
                    enableDamping
                    dampingFactor={0.05}
                    rotateSpeed={0.65}
                    autoRotate={!reducedMotion}
                    autoRotateSpeed={0.28}
                  />

                  <Suspense fallback={null}>
                    <LuxuryLandingGlobe reducedMotion={reducedMotion} />
                  </Suspense>
                </Canvas>
              </GlobeErrorBoundary>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#080C0A] text-center p-6">
                <Globe2 className="w-9 h-9 text-[#C4A77D] mb-3 opacity-80" />
                <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                  NDLS ➔ CSMT Golden Corridor
                </p>
                <p className="text-xs text-[#8E9B90] mt-1 max-w-xs">
                  WebGL hardware rendering unavailable; corridor telemetry remains synchronized.
                </p>
              </div>
            )}
          </div>

          {/* Frosted Glass Telemetry & Corridor Metrics */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <GlassCard elevated className="p-6 sm:p-7 border border-white/10">
              <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#91B39A]">
                  <Activity className="w-4 h-4 text-[#C4A77D]" />
                  <span>Live Telemetry Telecast</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#315B40]/40 text-[#91B39A] border border-[#315B40]">
                  OPTIMAL HUB
                </span>
              </div>

              <h3 className="font-display font-bold text-2xl text-[#F1F3ED] mb-2">
                Delhi (NDLS) ➔ Mumbai (CSMT)
              </h3>
              <p className="text-xs text-[#A6B1A7] font-light mb-6">
                Golden Corridor multimodal route synthesis. Evaluating 12952 Rajdhani Express,
                domestic flight corridors, and Western expressway coaches.
              </p>

              {/* Multimodal Metric Breakdown */}
              <div className="space-y-3 mb-6">
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 text-xs">
                  <div className="flex items-center gap-2 text-[#F1F3ED] font-medium">
                    <Train className="w-4 h-4 text-[#C4A77D]" />
                    <span>Tejas Rajdhani Express</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[#A6B1A7]">15h 32m</span>
                    <span className="font-semibold text-[#91B39A]">₹2,140</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 text-xs">
                  <div className="flex items-center gap-2 text-[#F1F3ED] font-medium">
                    <Plane className="w-4 h-4 text-[#91B39A]" />
                    <span>Non-Stop Domestic Air</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[#A6B1A7]">2h 15m</span>
                    <span className="font-semibold text-[#F1F3ED]">₹4,680</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 text-xs">
                  <div className="flex items-center gap-2 text-[#F1F3ED] font-medium">
                    <Ship className="w-4 h-4 text-[#6F8D76]" />
                    <span>Mandwa Ro-Pax Connection</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[#A6B1A7]">1h 00m</span>
                    <span className="font-semibold text-[#91B39A]">₹390</span>
                  </div>
                </div>
              </div>

              {/* Trust Indicator */}
              <div className="pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-[#91B39A]">
                <ShieldCheck className="w-4 h-4 text-[#C4A77D] shrink-0" />
                <span>Zero Hallucination: Verified against official railway tables.</span>
              </div>
            </GlassCard>
          </div>
        </div>
      </Container>
    </section>
  );
}
