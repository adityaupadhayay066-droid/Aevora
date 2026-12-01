import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { GLOBE_RADIUS } from '../../data/routeExplorerData';
import { latLngToVector3 } from './geoUtils';

/**
 * Single interactive 3D waypoint node on the globe surface.
 */
function WaypointNode({
  waypoint,
  isOrigin,
  isDestination,
  isActive,
  isSelected,
  reducedMotion,
  onSelect,
}) {
  const ringRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  const { position, normalQuat } = useMemo(() => {
    const pos = latLngToVector3(waypoint.lat, waypoint.lng, GLOBE_RADIUS + 0.025);
    const normal = pos.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      normal
    );
    return { position: pos, normalQuat: quat };
  }, [waypoint.lat, waypoint.lng]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useFrame((state) => {
    if (!ringRef.current || reducedMotion) return;
    if (isActive || isSelected || isOrigin || isDestination) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.2) * 0.22;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const pinColor = isOrigin
    ? '#91B39A'
    : isDestination
    ? '#C4A77D'
    : isActive || isSelected
    ? '#F1F3ED'
    : '#6F8D76';

  const pinRadius = isOrigin || isDestination || isSelected ? 0.052 : 0.038;

  return (
    <group position={position}>
      {/* Core Pin Sphere */}
      <mesh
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
        <sphereGeometry args={[pinRadius, 16, 16]} />
        <meshStandardMaterial
          color={pinColor}
          emissive={pinColor}
          emissiveIntensity={isActive || isSelected || hovered ? 0.9 : 0.35}
          roughness={0.3}
        />
      </mesh>

      {/* Surface Tangent Pulse Ring */}
      {(isActive || isSelected || isOrigin || isDestination) && (
        <mesh ref={ringRef} quaternion={normalQuat}>
          <ringGeometry args={[0.075, 0.105, 24]} />
          <meshBasicMaterial
            color={isDestination ? '#C4A77D' : '#91B39A'}
            transparent
            opacity={isSelected || isActive ? 0.85 : 0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Lightweight HTML Tooltip on Hover or Selection */}
      {(hovered || isSelected) && (
        <Html
          distanceFactor={8}
          position={[0, 0.14, 0]}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div className="px-2.5 py-1 rounded-lg bg-[#0B100D]/92 border border-[#C4A77D]/40 backdrop-blur-md shadow-xl whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono font-bold text-[#C4A77D]">
                {waypoint.code}
              </span>
              <span className="text-[11px] font-medium text-[#F1F3ED]">
                {waypoint.name}
              </span>
            </div>
            {waypoint.elevation && (
              <div className="text-[9px] font-mono text-[#8F9E93]">
                Elev. {waypoint.elevation}
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Extracts unique ordered waypoints from the active route and renders 3D markers.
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
