import * as THREE from 'three';
import { feature } from 'topojson-client';
import landAtlas from 'world-atlas/land-110m.json';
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
 * Build a smooth elevated 5-point CatmullRomCurve3 geodesic arc.
 */
export function createGeodesicCurve(from, to, radius = GLOBE_RADIUS, elevationFactor = 0.18) {
  const vStart = latLngToVector3(from.lat, from.lng, radius);
  const vEnd = latLngToVector3(to.lat, to.lng, radius);

  const dist = vStart.distanceTo(vEnd);
  const vMid1 = new THREE.Vector3().lerpVectors(vStart, vEnd, 0.33).normalize();
  const vMid2 = new THREE.Vector3().lerpVectors(vStart, vEnd, 0.67).normalize();
  const vApex = new THREE.Vector3().addVectors(vStart, vEnd).multiplyScalar(0.5).normalize();

  const peakHeight = radius * (1 + Math.max(0.045, (dist * elevationFactor) / radius));
  const shoulderHeight = radius * (1 + Math.max(0.025, (dist * elevationFactor * 0.72) / radius));

  vMid1.multiplyScalar(shoulderHeight);
  vApex.multiplyScalar(peakHeight);
  vMid2.multiplyScalar(shoulderHeight);

  return new THREE.CatmullRomCurve3([vStart, vMid1, vApex, vMid2, vEnd]);
}

/**
 * Computes an angled regional camera framing for any route so origin,
 * intermediate transfer hubs, and destination are clearly separated in 3D space.
 */
export function computeCorridorCamera(route) {
  if (!route || !Array.isArray(route.legs) || route.legs.length === 0) {
    return { lat: 22.5, lng: 79.0, distance: 6.8 };
  }

  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;

  route.legs.forEach((leg) => {
    [leg.from, leg.to].forEach((pt) => {
      if (!pt) return;
      if (pt.lat < minLat) minLat = pt.lat;
      if (pt.lat > maxLat) maxLat = pt.lat;
      if (pt.lng < minLng) minLng = pt.lng;
      if (pt.lng > maxLng) maxLng = pt.lng;
    });
  });

  const midLat = (minLat + maxLat) / 2;
  const midLng = (minLng + maxLng) / 2;
  const span = Math.max(maxLat - minLat, maxLng - minLng);

  // Balanced orbital framing so compact corridors (e.g. Delhi -> Kalka -> Shimla) remain centered without clipping
  const distance = THREE.MathUtils.clamp(5.8 + span * 0.25, 6.2, 8.2);
  const tiltLat = span < 5 ? -4.8 : -6.5;
  const tiltLng = span < 5 ? 5.2 : 6.0;

  return {
    lat: Math.max(-75, Math.min(75, midLat + tiltLat)),
    lng: midLng + tiltLng,
    distance,
    _ts: Date.now(),
  };
}

/**
 * Paints high-resolution (2048x1024) obsidian-ocean & botanical-slate landmass
 * diffuse + bump CanvasTextures from Natural Earth TopoJSON coastlines.
 */
export function buildEarthCartographyTextures({
  oceanColor = '#080C0A',
  landColor = '#142219',
  coastColor = 'rgba(196, 167, 125, 0.48)',
} = {}) {
  const width = 2048;
  const height = 1024;

  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = width;
  diffuseCanvas.height = height;
  const dCtx = diffuseCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d');

  // 1. Obsidian Ocean base
  dCtx.fillStyle = oceanColor;
  dCtx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, width, height);

  // 2. Subtle ocean bathymetry gradient
  const oceanGrad = dCtx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, 'rgba(17, 26, 20, 0.45)');
  oceanGrad.addColorStop(0.5, 'rgba(8, 12, 10, 0)');
  oceanGrad.addColorStop(1, 'rgba(17, 26, 20, 0.45)');
  dCtx.fillStyle = oceanGrad;
  dCtx.fillRect(0, 0, width, height);

  const landGeo = feature(landAtlas, landAtlas.objects.land);

  const projectX = (lng) => ((lng + 180) / 360) * width;
  const projectY = (lat) => ((90 - lat) / 180) * height;

  const drawRings = (ctx, rings) => {
    ctx.beginPath();
    rings.forEach((ring) => {
      ring.forEach(([lng, lat], idx) => {
        const x = projectX(lng);
        const y = projectY(lat);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    });
  };

  const paintPolygon = (rings) => {
    // Diffuse landmass fill + crisp champagne coastline
    drawRings(dCtx, rings);
    dCtx.fillStyle = landColor;
    dCtx.fill();
    dCtx.lineWidth = 1.25;
    dCtx.strokeStyle = coastColor;
    dCtx.stroke();

    // Bump landmass relief
    drawRings(bCtx, rings);
    bCtx.fillStyle = '#909090';
    bCtx.fill();
    bCtx.lineWidth = 1.5;
    bCtx.strokeStyle = '#D8D8D8';
    bCtx.stroke();
  };

  const geometries =
    landGeo.type === 'FeatureCollection'
      ? landGeo.features.map((f) => f.geometry)
      : landGeo.type === 'Feature'
      ? [landGeo.geometry]
      : [landGeo];

  geometries.forEach((geom) => {
    if (!geom) return;
    if (geom.type === 'Polygon') {
      paintPolygon(geom.coordinates);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => paintPolygon(poly));
    } else if (geom.type === 'GeometryCollection') {
      geom.geometries?.forEach((sub) => {
        if (sub.type === 'Polygon') paintPolygon(sub.coordinates);
        else if (sub.type === 'MultiPolygon') sub.coordinates.forEach((p) => paintPolygon(p));
      });
    }
  });

  const diffuseTexture = new THREE.CanvasTexture(diffuseCanvas);
  diffuseTexture.colorSpace = THREE.SRGBColorSpace;
  diffuseTexture.anisotropy = 4;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.anisotropy = 4;

  return { diffuseTexture, bumpTexture };
}

/**
 * Builds crisp 3D vector coastline LineSegments hovering infinitesimally over the sphere.
 */
export function buildCoastlineGeometry(radius = GLOBE_RADIUS + 0.004) {
  const landGeo = feature(landAtlas, landAtlas.objects.land);
  const positions = [];

  const appendRing = (ring) => {
    for (let i = 0; i < ring.length - 1; i++) {
      const [lng1, lat1] = ring[i];
      const [lng2, lat2] = ring[i + 1];
      // Skip antimeridian wrap artifacts
      if (Math.abs(lng2 - lng1) > 90) continue;
      const v1 = latLngToVector3(lat1, lng1, radius);
      const v2 = latLngToVector3(lat2, lng2, radius);
      positions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    }
  };

  const processGeom = (geom) => {
    if (!geom) return;
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(appendRing);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly.forEach(appendRing));
    } else if (geom.type === 'GeometryCollection') {
      geom.geometries?.forEach(processGeom);
    }
  };

  if (landGeo.type === 'FeatureCollection') {
    landGeo.features.forEach((f) => processGeom(f.geometry));
  } else if (landGeo.type === 'Feature') {
    processGeom(landGeo.geometry);
  } else {
    processGeom(landGeo);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geom;
}

/**
 * Builds delicate latitude / longitude graticule LineSegments (every 15 degrees).
 */
export function buildGraticuleGeometry(radius = GLOBE_RADIUS + 0.0025) {
  const positions = [];

  // Parallels (latitude every 15 deg, skipping poles)
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let lng = -180; lng < 180; lng += 4) {
      const v1 = latLngToVector3(lat, lng, radius);
      const v2 = latLngToVector3(lat, lng + 4, radius);
      positions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    }
  }

  // Meridians (longitude every 15 deg)
  for (let lng = -180; lng < 180; lng += 15) {
    for (let lat = -80; lat < 80; lat += 4) {
      const v1 = latLngToVector3(lat, lng, radius);
      const v2 = latLngToVector3(lat + 4, lng, radius);
      positions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geom;
}
