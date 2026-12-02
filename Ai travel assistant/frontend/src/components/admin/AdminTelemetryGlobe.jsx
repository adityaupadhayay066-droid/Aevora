import React, { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const RADIUS = 1.65;

const HUB_COORDS = [
  { code: 'NDLS', lat: 28.64, lng: 77.22, tone: '#C4A77D' },
  { code: 'MMCT', lat: 18.97, lng: 72.82, tone: '#C4A77D' },
  { code: 'HWH', lat: 22.58, lng: 88.34, tone: '#4E8B63' },
  { code: 'SBC', lat: 12.97, lng: 77.57, tone: '#4E8B63' },
  { code: 'BBS', lat: 20.27, lng: 85.84, tone: '#C4A77D' },
  { code: 'MAS', lat: 13.08, lng: 80.27, tone: '#4E8B63' },
  { code: 'FASTAPI', lat: 36.0, lng: 25.0, tone: '#C4A77D' },
  { code: 'MYSQL', lat: -15.0, lng: 130.0, tone: '#4E8B63' },
];

const HUB_PAIRS = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [4, 5],
  [3, 5],
  [0, 6],
  [3, 7],
];

function latLngToVec3(lat, lng, r = RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

class GlobeBoundary extends Component {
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
        <div className="w-full h-full flex items-center justify-center bg-[#080B09] border border-[#C4A77D]/16 text-[10px] font-mono uppercase tracking-[0.2em] text-[#8A968C]">
          Telemetry Matrix Standby
        </div>
      );
    }
    return this.props.children;
  }
}

function TelemetryMatrixScene({ reducedMotion }) {
  const groupRef = useRef(null);
  const outerRingRef = useRef(null);
  const innerRingRef = useRef(null);
  const photonRefs = useRef([]);

  const {
    coreGeom,
    wireGeom,
    outerRingGeom,
    innerRingGeom,
    nodeGeom,
    photonGeom,
    coreMat,
    wireMat,
    outerRingMat,
    innerRingMat,
    arcObjects,
    hubPoints,
  } = useMemo(() => {
    const cGeom = new THREE.IcosahedronGeometry(RADIUS * 0.985, 2);
    const wGeom = new THREE.IcosahedronGeometry(RADIUS, 2);
    const oRingGeom = new THREE.TorusGeometry(RADIUS * 1.24, 0.008, 8, 96);
    const iRingGeom = new THREE.TorusGeometry(RADIUS * 1.12, 0.006, 8, 96);
    const nGeom = new THREE.SphereGeometry(0.042, 10, 10);
    const pGeom = new THREE.SphereGeometry(0.03, 8, 8);

    const cMat = new THREE.MeshStandardMaterial({
      color: '#0F1612',
      roughness: 0.85,
      metalness: 0.25,
    });
    const wMat = new THREE.MeshBasicMaterial({
      color: '#C4A77D',
      wireframe: true,
      transparent: true,
      opacity: 0.16,
    });
    const oRingMat = new THREE.MeshBasicMaterial({
      color: '#C4A77D',
      transparent: true,
      opacity: 0.32,
    });
    const iRingMat = new THREE.MeshBasicMaterial({
      color: '#4E8B63',
      transparent: true,
      opacity: 0.36,
    });

    const pts = HUB_COORDS.map((hub) => ({
      ...hub,
      pos: latLngToVec3(hub.lat, hub.lng, RADIUS * 1.01),
    }));

    const arcs = HUB_PAIRS.map(([aIdx, bIdx], idx) => {
      const start = pts[aIdx].pos;
      const end = pts[bIdx].pos;
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const lift = start.distanceTo(end) * 0.28 + 0.25;
      mid.normalize().multiplyScalar(RADIUS + lift);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const arcPoints = curve.getPoints(36);
      const geom = new THREE.BufferGeometry().setFromPoints(arcPoints);
      const mat = new THREE.LineBasicMaterial({
        color: idx % 2 === 0 ? '#C4A77D' : '#4E8B63',
        transparent: true,
        opacity: 0.55,
      });
      return { curve, geom, mat, color: idx % 2 === 0 ? '#F1F3ED' : '#91B39A', speed: 0.28 + (idx % 3) * 0.08 };
    });

    return {
      coreGeom: cGeom,
      wireGeom: wGeom,
      outerRingGeom: oRingGeom,
      innerRingGeom: iRingGeom,
      nodeGeom: nGeom,
      photonGeom: pGeom,
      coreMat: cMat,
      wireMat: wMat,
      outerRingMat: oRingMat,
      innerRingMat: iRingMat,
      arcObjects: arcs,
      hubPoints: pts,
    };
  }, []);

  // Strict WebGL resource disposal on unmount
  useEffect(() => {
    return () => {
      coreGeom.dispose();
      wireGeom.dispose();
      outerRingGeom.dispose();
      innerRingGeom.dispose();
      nodeGeom.dispose();
      photonGeom.dispose();
      coreMat.dispose();
      wireMat.dispose();
      outerRingMat.dispose();
      innerRingMat.dispose();
      arcObjects.forEach((a) => {
        a.geom.dispose();
        a.mat.dispose();
      });
    };
  }, [
    coreGeom,
    wireGeom,
    outerRingGeom,
    innerRingGeom,
    nodeGeom,
    photonGeom,
    coreMat,
    wireMat,
    outerRingMat,
    innerRingMat,
    arcObjects,
  ]);

  useFrame((state, delta) => {
    if (reducedMotion) return;

    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
      const targetX = state.pointer.y * 0.14;
      const targetZ = -state.pointer.x * 0.1;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05);
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetZ, 0.05);
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z += delta * 0.08;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= delta * 0.11;
    }

    const t = state.clock.elapsedTime;
    arcObjects.forEach((arc, i) => {
      const mesh = photonRefs.current[i];
      if (!mesh) return;
      const u = (t * arc.speed + i * 0.17) % 1;
      arc.curve.getPoint(u, mesh.position);
    });
  });

  return (
    <group rotation={[0.2, -1.35, 0]}>
      <group ref={groupRef}>
        <mesh geometry={coreGeom} material={coreMat} />
        <mesh geometry={wireGeom} material={wireMat} />

        {/* Hub Nodes */}
        {hubPoints.map((hub) => (
          <mesh key={hub.code} position={hub.pos} geometry={nodeGeom}>
            <meshBasicMaterial color={hub.tone} />
          </mesh>
        ))}

        {/* Connecting Arcs + Traveling Photon Pulses */}
        {arcObjects.map((arc, i) => (
          <group key={i}>
            <line geometry={arc.geom} material={arc.mat} />
            <mesh
              ref={(el) => {
                photonRefs.current[i] = el;
              }}
              geometry={photonGeom}
            >
              <meshBasicMaterial color={arc.color} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Orbital Astrolabe Rings */}
      <mesh
        ref={outerRingRef}
        geometry={outerRingGeom}
        material={outerRingMat}
        rotation={[Math.PI / 2.6, 0.25, 0]}
      />
      <mesh
        ref={innerRingRef}
        geometry={innerRingGeom}
        material={innerRingMat}
        rotation={[-Math.PI / 3.1, -0.3, 0]}
      />
    </group>
  );
}

export default function AdminTelemetryGlobe({ className = 'w-full h-full' }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <GlobeBoundary>
      <div className={className} aria-hidden="true">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.4, 4.7], fov: 38, near: 0.1, far: 40 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.75} color="#D4DDD6" />
          <directionalLight position={[5, 5, 5]} intensity={1.3} color="#C4A77D" />
          <pointLight position={[-4, -3, 3]} intensity={0.7} color="#4E8B63" />
          <Suspense fallback={null}>
            <TelemetryMatrixScene reducedMotion={reducedMotion} />
          </Suspense>
        </Canvas>
      </div>
    </GlobeBoundary>
  );
}
