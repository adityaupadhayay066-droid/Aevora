import React, { useRef, useState, useEffect, useMemo, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ArrowRight, Bookmark, Calendar, Check, MapPin } from 'lucide-react';
import { useInViewport } from '../../hooks/useInViewport';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useSavedDestinations } from '../../hooks/useSavedDestinations';

function ValleyAtmosphereParticles({ count = 110, reducedMotion = false }) {
  const pointsRef = useRef();

  const { positions, texture } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 12;
      pos[i * 3 + 2] = -4 - Math.random() * 14;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(243, 241, 233, 0.85)');
    grad.addColorStop(0.45, 'rgba(200, 173, 128, 0.3)');
    grad.addColorStop(1, 'rgba(200, 173, 128, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    return { positions: pos, texture: tex };
  }, [count]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame((state) => {
    if (reducedMotion || !pointsRef.current) return;
    const t = state.clock.elapsedTime;
    pointsRef.current.rotation.y = Math.sin(t * 0.04) * 0.05;
    pointsRef.current.position.y = Math.sin(t * 0.14) * 0.25;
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
        size={0.4}
        transparent
        opacity={0.48}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function ParallaxCamera({ mouse, reducedMotion }) {
  useFrame((state) => {
    if (reducedMotion) return;
    const { camera } = state;
    const targetX = mouse.current.x * 1.8;
    const targetY = 0.8 + mouse.current.y * 0.9;

    camera.position.x += (targetX - camera.position.x) * 0.04;
    camera.position.y += (targetY - camera.position.y) * 0.04;
    camera.lookAt(0, -1.2, -20);
  });
  return null;
}

export default function FeaturedDestination3D({ destination, onExplore, onSelect }) {
  const cardRef = useRef(null);
  const inViewport = useInViewport(cardRef, '250px');
  const reducedMotion = usePrefersReducedMotion();
  const mouse = useRef({ x: 0, y: 0 });
  const bgRef = useRef(null);
  const { isSaved: checkSaved, toggleSave } = useSavedDestinations();
  const isSaved = checkSaved(destination);
  const [webGlSupported, setWebGlSupported] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl');
      if (!gl) setWebGlSupported(false);
      else gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      setWebGlSupported(false);
    }
  }, []);

  const handlePointerMove = (e) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    mouse.current.x = nx;
    mouse.current.y = -ny;

    if (bgRef.current) {
      bgRef.current.style.transform = `scale(1.05) translate3d(${(nx * 10).toFixed(1)}px, ${(ny * 8).toFixed(1)}px, 0)`;
    }
  };

  const handlePointerLeave = () => {
    mouse.current.x = 0;
    mouse.current.y = 0;
    if (bgRef.current) {
      bgRef.current.style.transform = 'scale(1.02) translate3d(0px, 0px, 0)';
    }
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative w-full rounded-[6px] overflow-hidden border border-[rgba(200,173,128,0.24)] bg-[#142019] min-h-[460px] lg:min-h-[540px] flex flex-col justify-between shadow-2xl select-none"
    >
      {/* Large Cinematic Landscape Photograph */}
      <div
        ref={bgRef}
        className="absolute inset-0 bg-cover bg-center transition-transform duration-700 ease-out will-change-transform"
        style={{
          backgroundImage: `url('${destination.image}')`,
          transform: 'scale(1.02) translate3d(0px, 0px, 0)',
        }}
      />

      {/* Subtle Ambient WebGL Particles */}
      {webGlSupported && !reducedMotion && (
        <div className="absolute inset-0 pointer-events-none opacity-70">
          <Canvas
            frameloop={inViewport ? 'always' : 'never'}
            camera={{ position: [0, 0.8, 9], fov: 45, near: 0.1, far: 160 }}
            dpr={[1, 1.5]}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          >
            <ParallaxCamera mouse={mouse} reducedMotion={reducedMotion} />
            <Suspense fallback={null}>
              <ValleyAtmosphereParticles reducedMotion={reducedMotion} />
            </Suspense>
          </Canvas>
        </div>
      )}

      {/* Subtle Dark Readability Gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#080E0B] via-[#080E0B]/48 to-black/25 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#080E0B]/85 via-[#080E0B]/28 to-transparent pointer-events-none" />

      {/* Top Campaign Metadata Bar */}
      <div className="relative z-10 p-6 sm:p-9 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[#080E0B]/75 backdrop-blur-md border border-[rgba(200,173,128,0.22)] text-xs text-[#F3F1E9]">
            <MapPin className="w-3.5 h-3.5 text-[#C8AD80]" />
            <span>{destination.name}, {destination.region}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[#101A14]/80 backdrop-blur-md border border-white/10 text-[11px] text-[#A4ADA4]">
            <Calendar className="w-3.5 h-3.5 text-[#C8AD80]" />
            <span>Best: {destination.bestSeason}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={async (e) => {
            e.stopPropagation();
            try {
              await toggleSave(destination);
            } catch {
              // Ignore bookmark failure
            }
          }}
          aria-label={isSaved ? 'Saved destination' : 'Bookmark featured destination'}
          className={`px-3 py-1.5 rounded-[4px] backdrop-blur-md border text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
            isSaved
              ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-medium'
              : 'bg-[#080E0B]/65 text-[#F3F1E9] border-white/20 hover:border-[#C8AD80]/60'
          }`}
        >
          {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5 text-[#C8AD80]" />}
          <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {/* Bottom Editorial Campaign Copy */}
      <div className="relative z-10 p-6 sm:p-10 max-w-2xl text-left">
        <span className="text-[10.5px] font-sans uppercase tracking-[0.28em] text-[#C8AD80] font-medium block mb-2.5">
          Featured Sanctuary • {destination.elevation}
        </span>

        <h3 className="font-atelier italic font-normal text-4xl sm:text-5xl lg:text-[58px] text-[#F3F1E9] leading-[1.04]">
          {destination.title || 'Beyond the Ordinary'}
        </h3>

        <p className="mt-3.5 text-sm sm:text-base text-[#A4ADA4] font-light leading-relaxed max-w-xl">
          {destination.description}
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-4">
          <Link
            to={destination.slug}
            onClick={() => {
              onExplore?.(destination);
              onSelect?.(destination);
            }}
            className="px-6 py-3 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.2em] inline-flex items-center gap-2 transition-colors cursor-pointer group/btn"
          >
            <span>Explore Destination</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-1 transition-transform" />
          </Link>
          <span className="text-xs text-[#809587]">
            {destination.duration}
          </span>
        </div>
      </div>
    </div>
  );
}
