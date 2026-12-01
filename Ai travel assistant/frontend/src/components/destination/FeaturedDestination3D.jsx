import React, { useRef, useState, useEffect, useMemo, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MapPin, ArrowRight, Bookmark, Check, Sparkles } from 'lucide-react';
import { useInViewport } from '../../hooks/useInViewport';

/**
 * Soft Ambient Mist & Sunbeam Particles (No hard plane edges)
 */
function ValleyAtmosphereParticles({ count = 140 }) {
  const pointsRef = useRef();

  const { positions, texture } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 32;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 2] = -4 - Math.random() * 14;
    }

    // Soft radial falloff sprite so particles never appear square
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(241, 243, 237, 0.9)');
    grad.addColorStop(0.4, 'rgba(196, 167, 125, 0.35)');
    grad.addColorStop(1, 'rgba(196, 167, 125, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    return { positions: pos, texture: tex };
  }, [count]);

  useFrame((state) => {
    if (!pointsRef.current) return;
    const t = state.clock.elapsedTime;
    pointsRef.current.rotation.y = Math.sin(t * 0.05) * 0.06;
    pointsRef.current.position.y = Math.sin(t * 0.15) * 0.35;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        map={texture}
        size={0.45}
        transparent
        opacity={0.55}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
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

export default function FeaturedDestination3D({ destination, onSelect, onExplore }) {
  const cardRef = useRef(null);
  const inViewport = useInViewport(cardRef, '250px');
  const mouse = useRef({ x: 0, y: 0 });
  const bgRef = useRef(null);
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
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    mouse.current.x = nx;
    mouse.current.y = -ny;

    if (bgRef.current) {
      bgRef.current.style.transform = `scale(1.06) translate3d(${(nx * 14).toFixed(1)}px, ${(ny * 10).toFixed(1)}px, 0)`;
    }
  };

  const handlePointerLeave = () => {
    mouse.current.x = 0;
    mouse.current.y = 0;
    if (bgRef.current) {
      bgRef.current.style.transform = 'scale(1.03) translate3d(0px, 0px, 0)';
    }
  };

  const toggleSave = (e) => {
    e.stopPropagation();
    setIsSaved(!isSaved);
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2400);
  };

  const handleAction = () => {
    if (onSelect) onSelect(destination);
    if (onExplore) onExplore(destination);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative w-full rounded-3xl overflow-hidden border border-white/15 bg-[#111A14] min-h-[540px] lg:min-h-[640px] flex flex-col justify-between shadow-[0_24px_64px_rgba(0,0,0,0.65)] select-none transition-all duration-500"
    >
      {/* 1. Underlying High-Res Scenic Photographic Depth with Cursor Parallax */}
      <div
        ref={bgRef}
        className="absolute inset-0 bg-cover bg-center transition-transform duration-500 ease-out will-change-transform"
        style={{
          backgroundImage: `url('${destination.image}')`,
          transform: 'scale(1.03) translate3d(0px, 0px, 0)',
          filter: 'brightness(0.92) contrast(1.04) saturate(1.05)',
        }}
      />

      {/* 2. Interactive 3D WebGL Particle Atmosphere Layer (No sharp horizontal plane seams) */}
      {webGlSupported && (
        <div className="absolute inset-0 pointer-events-none opacity-85">
          <Canvas
            frameloop={inViewport ? 'always' : 'never'}
            camera={{ position: [0, 1.0, 9], fov: 45, near: 0.1, far: 180 }}
            dpr={[1, 1.5]}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          >
            <ParallaxCamera mouse={mouse} />
            <Suspense fallback={null}>
              <ValleyAtmosphereParticles />
            </Suspense>
          </Canvas>
        </div>
      )}

      {/* 3. Seamless Multi-Layer Gradient Scrims (Full Width, Zero Cut Edges) */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-[#0B100D]/45 to-black/30 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B100D]/80 via-[#0B100D]/25 to-transparent pointer-events-none" />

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
            onClick={handleAction}
            className="btn-forest px-6 py-3 text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(49,91,64,0.45)] hover:shadow-[0_12px_32px_rgba(49,91,64,0.6)] transition-all cursor-pointer group"
          >
            <span>Explore {destination.name}</span>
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
