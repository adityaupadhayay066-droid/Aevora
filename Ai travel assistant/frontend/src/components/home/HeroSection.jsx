import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Volume2, VolumeX } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export default function HeroSection() {
  const reducedMotion = usePrefersReducedMotion();
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);

  // Optional gentle ambient Web Audio pad (strictly OFF by default, zero external assets)
  useEffect(() => {
    return () => {
      try {
        if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
          audioCtxRef.current.close();
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const toggleSound = async () => {
    try {
      if (!soundEnabled) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          const ctx = new AudioCtx();
          const masterGain = ctx.createGain();
          masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

          // Warm low ambient harmonic chord (C2 + G2) through soft lowpass filter
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(220, ctx.currentTime);

          const osc1 = ctx.createOscillator();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(65.41, ctx.currentTime);

          const osc2 = ctx.createOscillator();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(98.0, ctx.currentTime);

          osc1.connect(filter);
          osc2.connect(filter);
          filter.connect(masterGain);
          masterGain.connect(ctx.destination);

          osc1.start();
          osc2.start();

          audioCtxRef.current = ctx;
          gainNodeRef.current = masterGain;
        }

        if (audioCtxRef.current.state === 'suspended') {
          await audioCtxRef.current.resume();
        }
        gainNodeRef.current?.gain.exponentialRampToValueAtTime(
          0.035,
          audioCtxRef.current.currentTime + 0.8
        );
        setSoundEnabled(true);
      } else {
        if (audioCtxRef.current && gainNodeRef.current) {
          gainNodeRef.current.gain.exponentialRampToValueAtTime(
            0.0001,
            audioCtxRef.current.currentTime + 0.4
          );
          window.setTimeout(() => {
            if (audioCtxRef.current?.state === 'running') {
              audioCtxRef.current.suspend();
            }
          }, 420);
        }
        setSoundEnabled(false);
      }
    } catch {
      setSoundEnabled(false);
    }
  };

  const scrollToSection = (id) => (e) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative min-h-[100svh] w-full flex flex-col justify-between items-center bg-transparent pt-28 pb-10 sm:pt-32 sm:pb-12 px-4 sm:px-8 select-none overflow-hidden">
      {/* Subtle Top Spacer for clean vertical optical centering */}
      <div aria-hidden="true" className="h-4" />

      {/* Center Editorial Luxury Composition — Clean & Uncrowded Over Starry Mountain Lake */}
      <div className="relative z-10 w-full max-w-4xl mx-auto flex flex-col items-center text-center my-auto">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center gap-3 mb-6"
        >
          <span className="h-px w-8 bg-[#C7AD85]/70" />
          <span className="font-sans text-[10.5px] sm:text-[11px] uppercase tracking-[0.38em] text-[#C7AD85] font-medium">
            Travel Beyond Limits
          </span>
          <span className="h-px w-8 bg-[#C7AD85]/70" />
        </motion.div>

        <motion.h1
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="font-atelier font-normal text-5xl sm:text-7xl lg:text-[88px] text-white tracking-[0.14em] uppercase leading-[1.02] drop-shadow-[0_10px_42px_rgba(0,0,0,0.85)]"
        >
          AVEORA
        </motion.h1>

        <motion.p
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 font-atelier italic text-xl sm:text-2xl lg:text-[28px] text-[#F1F3ED]/95 font-light tracking-[0.02em] max-w-2xl drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]"
        >
          Discover extraordinary places. Experience the world differently.
        </motion.p>

        {/* Minimalist CTA Pair */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-center justify-center gap-4 mt-10"
        >
          <a
            href="#planner-section"
            onClick={scrollToSection('planner-section')}
            className="group inline-flex items-center gap-3 px-8 py-3.5 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] text-[#05080D] font-sans text-[11px] font-semibold uppercase tracking-[0.24em] transition-all duration-300 cursor-pointer"
          >
            <span>Start Your Journey</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </a>

          <a
            href="#destinations-section"
            onClick={scrollToSection('destinations-section')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[2px] bg-[#05080D]/45 hover:bg-[#0B111A]/85 border border-white/25 hover:border-[#C7AD85]/70 backdrop-blur-sm text-white font-sans text-[11px] font-medium uppercase tracking-[0.24em] transition-all duration-300 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#C7AD85]" />
            <span>Explore Destinations</span>
          </a>
        </motion.div>
      </div>

      {/* Bottom Cinematic Bar: Centered Scroll Prompt & Optional Ambient Sound Toggle */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex items-end justify-between gap-4 pt-8">
        <div className="hidden sm:block w-28" aria-hidden="true" />

        <a
          href="#destinations-section"
          onClick={scrollToSection('destinations-section')}
          className="mx-auto inline-flex flex-col items-center gap-2.5 text-[10px] font-sans uppercase tracking-[0.34em] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
        >
          <span>Scroll To Explore</span>
          <span className="relative w-px h-9 bg-white/20 overflow-hidden">
            {!reducedMotion && (
              <motion.span
                animate={{ y: ['-100%', '100%'] }}
                transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-x-0 top-0 h-1/2 bg-[#C7AD85]"
              />
            )}
          </span>
        </a>

        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute ambient soundscape' : 'Enable subtle ambient soundscape'}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[2px] bg-[#05080D]/55 border border-white/[0.16] hover:border-[#C7AD85]/60 text-[9.5px] font-sans uppercase tracking-[0.22em] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer shrink-0"
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-[#C7AD85]" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-[#858D99]" />
          )}
          <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
        </button>
      </div>
    </section>
  );
}
