import * as THREE from 'three';
import { GLOBE_RADIUS } from '../../data/routeExplorerData';

/**
 * Convert Latitude & Longitude (degrees) to 3D Cartesian coordinates on a sphere.
 */
export function latLngToVector3(lat, lng, radius = GLOBE_RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);

  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);

  return new THREE.Vector3(x, y, z);
}

/**
 * Build a smooth elevated CatmullRomCurve3 between two lat/lng coordinates.
 */
export function createGeodesicCurve(from, to, radius = GLOBE_RADIUS, elevationFactor = 0.18) {
  const vStart = latLngToVector3(from.lat, from.lng, radius);
  const vEnd = latLngToVector3(to.lat, to.lng, radius);

  const dist = vStart.distanceTo(vEnd);
  const vMid1 = new THREE.Vector3().lerpVectors(vStart, vEnd, 0.33).normalize();
  const vMid2 = new THREE.Vector3().lerpVectors(vStart, vEnd, 0.67).normalize();
  const vApex = new THREE.Vector3().addVectors(vStart, vEnd).multiplyScalar(0.5).normalize();

  const peakHeight = radius * (1 + Math.max(0.035, (dist * elevationFactor) / radius));
  const shoulderHeight = radius * (1 + Math.max(0.02, (dist * elevationFactor * 0.72) / radius));

  vMid1.multiplyScalar(shoulderHeight);
  vApex.multiplyScalar(peakHeight);
  vMid2.multiplyScalar(shoulderHeight);

  return new THREE.CatmullRomCurve3([vStart, vMid1, vApex, vMid2, vEnd]);
}
