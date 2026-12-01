import React, { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLOBE_RADIUS, TRANSPORT_MODES } from '../../data/routeExplorerData';
import { createGeodesicCurve } from './geoUtils';

/**
 * Renders a single multi-modal route leg as an elevated 3D geodesic arc
 * with mode-specific elevation, dash/solid styling, hover feedback, and
 * an animated traveler pulse when active.
 */
function RouteLegArc({
  leg,
  isActive,
  isDimmed,
  reducedMotion,
  onSelectLeg,
}) {
  const pulseRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const modeMeta = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;

  const { curve, tubeGeom, lineGeom, dashMat } = useMemo(() => {
    const c = createGeodesicCurve(
      leg.from,
      leg.to,
      GLOBE_RADIUS + 0.015,
      modeMeta.elevationFactor
    );

    const radius = isActive ? modeMeta.tubeRadius * 1.35 : modeMeta.tubeRadius;
    const tGeom = new THREE.TubeGeometry(c, 56, radius, 8, false);

    // Dashed centerline for air & local/ferry modes
    const points = c.getPoints(64);
    const lGeom = new THREE.BufferGeometry().setFromPoints(points);
    const dMat = new THREE.LineDashedMaterial({
      color: isActive ? '#F1F3ED' : modeMeta.color,
      dashSize: modeMeta.dashed ? 0.09 : 1.0,
      gapSize: modeMeta.dashed ? 0.06 : 0.0,
      transparent: true,
      opacity: isDimmed ? 0.25 : 0.9,
    });

    return { curve: c, tubeGeom: tGeom, lineGeom: lGeom, dashMat: dMat };
  }, [leg.from, leg.to, modeMeta, isActive, isDimmed]);

  // Compute line distances for dashed material & dispose geometries/materials on unmount
  const lineObj = useMemo(() => {
    const l = new THREE.Line(lineGeom, dashMat);
    l.computeLineDistances();
    return l;
  }, [lineGeom, dashMat]);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
      lineGeom.dispose();
      dashMat.dispose();
    };
  }, [tubeGeom, lineGeom, dashMat]);

  // Cursor feedback on hover
  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const tempPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    if (!pulseRef.current || !isActive || reducedMotion) return;
    const t = (state.clock.elapsedTime * modeMeta.speed) % 1;
    curve.getPointAt(t, tempPos);
    pulseRef.current.position.copy(tempPos);
  });

  const opacity = isDimmed ? 0.22 : isActive || hovered ? 0.95 : 0.6;

  return (
    <group>
      {/* Solid or translucent outer tube */}
      {!modeMeta.dashed ? (
        <mesh
          geometry={tubeGeom}
          onClick={(e) => {
            e.stopPropagation();
            onSelectLeg?.(leg.index);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
        >
          <meshStandardMaterial
            color={hovered ? '#F1F3ED' : modeMeta.color}
            emissive={modeMeta.emissive}
            emissiveIntensity={isActive ? 0.9 : 0.3}
            transparent
            opacity={opacity}
            roughness={0.35}
            metalness={0.2}
          />
        </mesh>
      ) : (
        <>
          {/* Invisible wider hit-tube for easy clicking on dashed arcs */}
          <mesh
            geometry={tubeGeom}
            onClick={(e) => {
              e.stopPropagation();
              onSelectLeg?.(leg.index);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHovered(true);
            }}
            onPointerOut={() => setHovered(false)}
          >
            <meshBasicMaterial transparent opacity={0.14} color={modeMeta.color} />
          </mesh>
          <primitive object={lineObj} />
        </>
      )}

      {/* Animated traveler beacon along the active leg */}
      {isActive && (
        <mesh ref={pulseRef}>
          <sphereGeometry args={[0.048, 14, 14]} />
          <meshBasicMaterial color="#F1F3ED" />
        </mesh>
      )}
    </group>
  );
}

/**
 * Renders all legs of the active route on the 3D globe.
 */
export default function RouteArcs({
  route,
  activeLegIndex,
  activeModes,
  reducedMotion,
  onSelectLeg,
}) {
  if (!route || !Array.isArray(route.legs)) return null;

  return (
    <group>
      {route.legs.map((leg) => {
        const isActive = leg.index === activeLegIndex;
        const isDimmed =
          Array.isArray(activeModes) &&
          activeModes.length > 0 &&
          !activeModes.includes(leg.mode);

        return (
          <RouteLegArc
            key={leg.id}
            leg={leg}
            isActive={isActive}
            isDimmed={isDimmed}
            reducedMotion={reducedMotion}
            onSelectLeg={onSelectLeg}
          />
        );
      })}
    </group>
  );
}
