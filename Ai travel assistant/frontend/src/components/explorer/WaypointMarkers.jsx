import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { GLOBE_RADIUS } from '../../data/routeExplorerData';
import { latLngToVector3 } from './geoUtils';

/**
 * Architectural diamond waypoint marker with vertical elevation stem,
 * concentric surface ripple, and crisp editorial station code badge.
 */
function WaypointNode({
  waypoint,
  index,
  isOrigin,
  isDestination,
  isActive,
  isSelected,
  reducedMotion,
  onSelect,
}) {
  const diamondRef = useRef(null);
  const ringRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  // Stagger stem heights gently so clustered regional hubs (e.g. NDLS, KLK, SML) stay separated
  const stemHeight = isDestination ? 0.19 : isOrigin ? 0.15 : 0.12 + (index % 2) * 0.04;

  const { surfacePos, headPos, normalQuat, stemQuat } = useMemo(() => {
    const sPos = latLngToVector3(waypoint.lat, waypoint.lng, GLOBE_RADIUS + 0.008);
    const normal = sPos.clone().normalize();
    const hPos = normal.clone().multiplyScalar(stemHeight);
    const nQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      normal
    );
    const sQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      normal
    );
    return { surfacePos: sPos, headPos: hPos, normalQuat: nQuat, stemQuat: sQuat };
  }, [waypoint.lat, waypoint.lng, stemHeight]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    if (diamondRef.current) {
      diamondRef.current.rotation.y = t * 0.85;
    }
    if (ringRef.current && (isActive || isSelected || isOrigin || isDestination)) {
      const pulse = 1 + ((t * 0.8 + index * 0.25) % 1) * 0.85;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const headColor =
    isDestination || isSelected
      ? '#C4A77D'
      : isOrigin || isActive
      ? '#F1F3ED'
      : '#91B39A';

  const headSize = isOrigin || isDestination || isSelected ? 0.046 : 0.036;
  const labelSideOffset = index % 2 === 0 ? 0.04 : -0.04;

  return (
    <group position={surfacePos}>
      {/* Delicate Vertical Brass Elevation Stem */}
      <mesh position={headPos.clone().multiplyScalar(0.5)} quaternion={stemQuat}>
        <cylinderGeometry args={[0.0035, 0.0035, stemHeight, 8]} />
        <meshBasicMaterial color="#C4A77D" transparent opacity={0.78} />
      </mesh>

      {/* Architectural Diamond Marker Head */}
      <mesh
        ref={diamondRef}
        position={headPos}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(waypoint);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <octahedronGeometry args={[headSize, 0]} />
        <meshStandardMaterial
          color={headColor}
          emissive={headColor}
          emissiveIntensity={isActive || isSelected || hovered ? 0.95 : 0.45}
          metalness={0.45}
          roughness={0.25}
        />
      </mesh>

      {/* Surface Concentric Horizon Ring */}
      {(isActive || isSelected || isOrigin || isDestination) && (
        <mesh ref={ringRef} quaternion={normalQuat}>
          <ringGeometry args={[0.055, 0.068, 32]} />
          <meshBasicMaterial
            color={isDestination || isSelected ? '#C4A77D' : '#91B39A'}
            transparent
            opacity={isSelected || isActive ? 0.72 : 0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Editorial Waypoint Code Label (always crisp for route hubs; expanded on hover/select) */}
      <Html
        distanceFactor={7.5}
        position={[headPos.x + labelSideOffset, headPos.y + 0.075, headPos.z]}
        center
        style={{ pointerEvents: 'none' }}
      >
        <div
          className={`rounded-[2px] backdrop-blur-md whitespace-nowrap transition-all ${
            hovered || isSelected
              ? 'px-2.5 py-1.5 bg-[#0B100D]/95 border border-[#C4A77D]/65 shadow-2xl'
              : 'px-1.5 py-0.5 bg-[#0B100D]/80 border border-[#C4A77D]/25'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="text-[9.5px] font-mono tabular-nums font-semibold tracking-[0.14em] text-[#C4A77D]">
              {waypoint.code}
            </span>
            {(hovered || isSelected) && (
              <span className="text-[10.5px] font-atelier-sans text-[#F1F3ED]">
                {waypoint.name}
              </span>
            )}
          </div>
          {(hovered || isSelected) && waypoint.elevation && (
            <div className="text-[9px] font-mono tabular-nums text-[#8E9B90]">
              Elev. {waypoint.elevation}
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}

/**
 * Extracts unique ordered waypoints from the active route and renders architectural 3D markers.
 */
export default function WaypointMarkers({
  route,
  activeLegIndex,
  selectedWaypoint,
  reducedMotion,
  onSelectWaypoint,
}) {
  const waypoints = useMemo(() => {
    if (!route || !Array.isArray(route.legs)) return [];
    const map = new Map();
    route.legs.forEach((leg, idx) => {
      if (leg.from && !map.has(leg.from.code)) {
        map.set(leg.from.code, { ...leg.from, legIndex: idx });
      }
      if (leg.to && !map.has(leg.to.code)) {
        map.set(leg.to.code, { ...leg.to, legIndex: idx });
      }
    });
    return Array.from(map.values());
  }, [route]);

  if (!route) return null;

  const activeLeg = route.legs[activeLegIndex];

  return (
    <group>
      {waypoints.map((wp, idx) => {
        const isOrigin = idx === 0;
        const isDestination = idx === waypoints.length - 1;
        const isActive =
          activeLeg?.from?.code === wp.code || activeLeg?.to?.code === wp.code;
        const isSelected = selectedWaypoint?.code === wp.code;

        return (
          <WaypointNode
            key={wp.code}
            index={idx}
            waypoint={wp}
            isOrigin={isOrigin}
            isDestination={isDestination}
            isActive={isActive}
            isSelected={isSelected}
            reducedMotion={reducedMotion}
            onSelect={onSelectWaypoint}
          />
        );
      })}
    </group>
  );
}
