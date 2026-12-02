import React, { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLOBE_RADIUS, TRANSPORT_MODES } from '../../data/routeExplorerData';
import { createGeodesicCurve } from './geoUtils';

/**
 * Renders a single multi-modal route leg as an elevated 3D geodesic arc:
 * - Active leg: luminous brushed champagne gold (#C4A77D), draw-in reveal,
 *   traveling ivory-gold light pulse + trailing halo.
 * - Inactive legs: muted sage-emerald (#315B40) preserving full corridor context.
 */
function RouteLegArc({
  leg,
  isActive,
  isDimmed,
  reducedMotion,
  onSelectLeg,
}) {
  const pulseRef = useRef(null);
  const pulseAuraRef = useRef(null);
  const drawProgressRef = useRef(isActive && !reducedMotion ? 0 : 1);
  const [hovered, setHovered] = useState(false);
  const modeMeta = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;

  const { curve, tubeGeom, haloGeom, lineGeom, dashMat } = useMemo(() => {
    const c = createGeodesicCurve(
      leg.from,
      leg.to,
      GLOBE_RADIUS + 0.015,
      modeMeta.elevationFactor
    );

    const coreRadius = isActive ? modeMeta.tubeRadius * 1.15 : modeMeta.tubeRadius * 0.72;
    const tGeom = new THREE.TubeGeometry(c, 64, coreRadius, 10, false);
    const hGeom = new THREE.TubeGeometry(c, 64, coreRadius * 2.1, 10, false);

    // Subtle centerline / dashed trace for air & local/ferry modes
    const points = c.getPoints(72);
    const lGeom = new THREE.BufferGeometry().setFromPoints(points);
    const dMat = new THREE.LineDashedMaterial({
      color: isActive ? '#C4A77D' : '#315B40',
      dashSize: modeMeta.dashed ? 0.08 : 1.0,
      gapSize: modeMeta.dashed ? 0.05 : 0.0,
      transparent: true,
      opacity: isDimmed ? 0.2 : isActive ? 0.95 : 0.55,
    });

    return { curve: c, tubeGeom: tGeom, haloGeom: hGeom, lineGeom: lGeom, dashMat: dMat };
  }, [leg.from, leg.to, modeMeta, isActive, isDimmed]);

  const lineObj = useMemo(() => {
    const l = new THREE.Line(lineGeom, dashMat);
    l.computeLineDistances();
    return l;
  }, [lineGeom, dashMat]);

  useEffect(() => {
    if (isActive && !reducedMotion) {
      drawProgressRef.current = 0;
    } else {
      drawProgressRef.current = 1;
    }
  }, [isActive, leg.id, reducedMotion]);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
      haloGeom.dispose();
      lineGeom.dispose();
      dashMat.dispose();
    };
  }, [tubeGeom, haloGeom, lineGeom, dashMat]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const tempPos = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    if (!isActive || reducedMotion) return;

    // Smooth draw-in animation when leg activates
    if (drawProgressRef.current < 1) {
      drawProgressRef.current = Math.min(1, drawProgressRef.current + Math.min(delta, 0.05) * 1.45);
      const totalIdx = tubeGeom.index ? tubeGeom.index.count : 0;
      if (totalIdx > 0) {
        tubeGeom.setDrawRange(0, Math.floor(totalIdx * drawProgressRef.current));
      }
    } else if (tubeGeom.index) {
      tubeGeom.setDrawRange(0, tubeGeom.index.count);
    }

    // Smooth traveling light pulse along curve
    const t = (state.clock.elapsedTime * (modeMeta.speed || 0.36)) % 1;
    curve.getPointAt(t, tempPos);
    if (pulseRef.current) {
      pulseRef.current.position.copy(tempPos);
    }
    if (pulseAuraRef.current) {
      pulseAuraRef.current.position.copy(tempPos);
      const s = 1 + Math.sin(state.clock.elapsedTime * 5.0) * 0.25;
      pulseAuraRef.current.scale.setScalar(s);
    }
  });

  const activeColor = hovered ? '#F1F3ED' : isActive ? '#C4A77D' : '#315B40';
  const emissiveColor = isActive ? '#C4A77D' : '#142219';
  const opacity = isDimmed ? 0.2 : isActive || hovered ? 0.95 : 0.58;

  return (
    <group>
      {/* Core geodesic tube */}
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
          color={activeColor}
          emissive={emissiveColor}
          emissiveIntensity={isActive ? 0.85 : 0.22}
          transparent
          opacity={modeMeta.dashed ? (isActive ? 0.35 : 0.14) : opacity}
          roughness={0.3}
          metalness={0.35}
        />
      </mesh>

      {/* Luminous subtle outer aura on active leg */}
      {isActive && !isDimmed && (
        <mesh geometry={haloGeom}>
          <meshBasicMaterial color="#C4A77D" transparent opacity={0.14} />
        </mesh>
      )}

      {/* Dashed architectural trace for air & ferry legs */}
      {modeMeta.dashed && <primitive object={lineObj} />}

      {/* Traveling light pulse + soft halo */}
      {isActive && !isDimmed && (
        <>
          <mesh ref={pulseRef}>
            <sphereGeometry args={[0.036, 14, 14]} />
            <meshBasicMaterial color="#F1F3ED" />
          </mesh>
          <mesh ref={pulseAuraRef}>
            <sphereGeometry args={[0.068, 14, 14]} />
            <meshBasicMaterial color="#C4A77D" transparent opacity={0.38} />
          </mesh>
        </>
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
