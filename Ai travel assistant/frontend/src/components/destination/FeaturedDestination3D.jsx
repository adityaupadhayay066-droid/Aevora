import React, { useRef, useState, useEffect, useMemo, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MapPin, Compass, ArrowRight, Bookmark, Check, Sparkles, Layers } from 'lucide-react';

/**
 * 3D Granite Cliff Monolith
 * Procedurally sculpted mountain geometry evoking El Capitan & Half Dome
 */
function YosemiteGraniteCliff() {
  const meshRef = useRef();

  const { geometry } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(120, 70, 70, 45);
    geom.rotateX(-Math.PI / 2.35);

    const pos = geom.attributes.position;
    const colors = [];
    const color = new THREE.Color();

    const cShadow = new THREE.Color('#0A140F');
    const cPineSlope = new THREE.Color('#142219');
    const cGranite = new THREE.Color('#3E4F43');
    const cSunlitRim = new THREE.Color('#C4A77D');

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);

      // Craggy granite monolith contours
      const h1 = Math.sin(x * 0.05) * Math.cos(y * 0.06) * 11.0;
      const h2 = Math.sin(x * 0.11 + 1.2) * Math.sin(y * 0.13) * 5.5;
      const h3 = Math.cos(x * 0.22) * 2.2;
      const mountain = Math.max(0, h1 + h2 + h3);

      const valleyU = Math.min(1, Math.pow(Math.abs(x) * 0.04, 1.3));
      const elevation = mountain * (0.35 + valleyU * 0.65);
      pos.setZ(i, elevation);

      const norm = Math.min(1, Math.max(0, elevation / 16));
      if (norm < 0.25) {
        color.lerpColors(cShadow, cPineSlope, norm / 0.25);
      } else if (norm < 0.65) {
        color.lerpColors(cPineSlope, cGranite, (norm - 0.25) / 0.4);
      } else {
        color.lerpColors(cGranite, cSunlitRim, (norm - 0.65) / 0.35);
      }
      colors.push(color.r, color.g, color.b);
    }

    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    return { geometry: geom };
  }, []);

  return (
    <mesh ref={meshRef} geometry={geometry} position={[0, -5, -22]}>
      <meshStandardMaterial
        vertexColors
        roughness={0.88}
        metalness={0.12}
        flatShading={false}
      />
    </mesh>
  );
}

/**
 * Atmospheric Valley Mist Layer
 */
function ValleyMist() {
  const fogRef = useRef();

  useFrame((state) => {
    if (!fogRef.current) return;
    const t = state.clock.elapsedTime;
    fogRef.current.position.x = Math.sin(t * 0.08) * 3;
    fogRef.current.material.opacity = 0.18 + Math.sin(t * 0.2) * 0.04;
  });

  return (
    <mesh ref={fogRef} position={[0, -2, -16]}>
      <planeGeometry args={[110, 24]} />
      <meshBasicMaterial
        color="#91B39A"
        transparent
        opacity={0.18}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

/**
 * Parallax Camera Controller
 */
function ParallaxCamera({ mouse }) {
  useFrame((state) => {
    const { camera } = state;
    const targetX = mouse.current.x * 2.2;
    const targetY = 1.0 + mouse.current.y * 1.2;

    camera.position.x += (targetX - camera.position.x) * 0.04;
    camera.position.y += (targetY - camera.position.y) * 0.04;
    camera.lookAt(0, -1.5, -20);
  });

  return null;
}

export default function FeaturedDestination3D({ destination, onSelect }) {
  const mouse = useRef({ x: 0, y: 0 });
  const [isSaved, setIsSaved] = useState(false);
  const [saveToast, setSaveToast] = useState(false);
  const [webGlSupported, setWebGlSupported] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) setWebGlSupported(false);
    } catch (_e) {
      setWebGlSupported(false);
    }
  }, []);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouse.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    mouse.current.y = -((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const handlePointerLeave = () => {
    mouse.current.x = 0;
    mouse.current.y = 0;
  };

  const toggleSave = (e) => {
    e.stopPropagation();
    setIsSaved(!isSaved);
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2400);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative w-full rounded-3xl overflow-hidden border border-white/15 bg-[#111A14] min-h-[540px] lg:min-h-[640px] flex flex-col justify-between shadow-[0_24px_64px_rgba(0,0,0,0.65)] select-none transition-all duration-500"
    >
      {/* 1. Underlying High-Res Scenic Mountain Photographic Depth */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 ease-out group-hover:scale-105"
        style={{
          backgroundImage: `url('${destination.image}')`,
          filter: 'brightness(0.92) contrast(1.04) saturate(1.05)',
        }}
      />

      {/* 2. Interactive 3D WebGL Canvas Layer (Cliff Monolith, Lighting, Valley Mist, Mouse Parallax) */}
      {webGlSupported && (
        <div className="absolute inset-0 pointer-events-none opacity-85">
          <Canvas
            camera={{ position: [0, 1.0, 9], fov: 45, near: 0.1, far: 180 }}
            dpr={[1, 1.5]}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.65} color="#E8F2EC" />
            <directionalLight position={[20, 22, 14]} intensity={2.4} color="#FFF1D6" />
            <directionalLight position={[-18, 12, -6]} intensity={0.8} color="#9FC4B0" />
            <ParallaxCamera mouse={mouse} />
            <Suspense fallback={null}>
              <YosemiteGraniteCliff />
              <ValleyMist />
            </Suspense>
          </Canvas>
        </div>
      )}

      {/* 3. Refined Multi-Layer Glass & Vignette Gradients */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-[#0B100D]/40 to-black/35 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B100D]/85 via-transparent to-transparent pointer-events-none max-w-2xl" />

      {/* 4. Top Badges & Actions */}
      <div className="relative z-10 p-6 sm:p-10 flex items-center justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111A14]/80 backdrop-blur-md border border-white/15 text-xs text-[#91B39A] font-medium shadow-md">
            <MapPin className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>{destination.location}</span>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#17221A]/80 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-[#C4A77D] uppercase tracking-wider">
            {destination.category}
          </span>
        </div>

        {/* Save Destination Interaction Button */}
        <button
          type="button"
          onClick={toggleSave}
          aria-label={isSaved ? 'Saved to bookmarks' : 'Save destination'}
          className={`px-3.5 py-2 rounded-xl backdrop-blur-md border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${
            isSaved
              ? 'bg-[#315B40] text-white border-[#91B39A]/60 shadow-[0_0_16px_rgba(49,91,64,0.6)]'
              : 'bg-white/10 text-white/90 hover:text-white border-white/20 hover:bg-white/15'
          }`}
        >
          {isSaved ? <Check className="w-3.5 h-3.5 text-white" /> : <Bookmark className="w-3.5 h-3.5 text-[#C4A77D]" />}
          <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save Destination'}</span>
        </button>
      </div>

      {/* Save Notification Toast */}
      {saveToast && (
        <div className="absolute top-20 right-6 sm:right-10 z-20 px-4 py-2 rounded-xl bg-[#17221A]/95 border border-[#91B39A]/40 text-xs font-medium text-[#F1F3ED] shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <Sparkles className="w-3.5 h-3.5 text-[#C4A77D]" />
          <span>{isSaved ? 'Added to your TravelIQ collection.' : 'Removed from collection.'}</span>
        </div>
      )}

      {/* 5. Bottom Editorial Content */}
      <div className="relative z-10 p-6 sm:p-10 max-w-2xl text-left">
        <span className="text-xs sm:text-sm font-mono uppercase tracking-[0.22em] text-[#C4A77D] font-semibold block mb-2">
          Featured Expedition • {destination.elevation}
        </span>

        <h3 className="font-editorial italic text-3xl sm:text-5xl lg:text-6xl text-[#F1F3ED] leading-[1.08] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
          "{destination.title}"
        </h3>

        <p className="mt-4 text-sm sm:text-base text-[#D4DDD6] font-sans font-light leading-relaxed max-w-xl drop-shadow">
          {destination.description}
        </p>

        {/* Highlights Pills */}
        <div className="flex flex-wrap items-center gap-2 mt-5">
          {destination.highlights?.map((h, i) => (
            <span
              key={i}
              className="text-[11px] px-2.5 py-1 rounded-md bg-white/10 backdrop-blur-sm border border-white/10 text-[#F1F3ED]"
            >
              {h}
            </span>
          ))}
        </div>

        {/* Explore Button */}
        <div className="mt-8 flex items-center gap-4">
          <Link
            to={destination.slug}
            onClick={() => onSelect && onSelect(destination)}
            className="btn-forest px-6 py-3 text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(49,91,64,0.45)] hover:shadow-[0_12px_32px_rgba(49,91,64,0.6)] transition-all cursor-pointer group"
          >
            <span>Explore Yosemite Valley</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
          <span className="text-xs text-[#8F9E93] hidden sm:inline">
            Curated 3D Sanctuary Experience
          </span>
        </div>
      </div>
    </div>
  );
}
