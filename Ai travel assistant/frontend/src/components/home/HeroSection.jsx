import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowRight, Compass, Sparkles, MapPin, 
  Train, Clock, ShieldCheck, ChevronDown 
} from 'lucide-react';
import TravelHeroScene from '../../scenes/TravelHeroScene';

export default function HeroSection({ onSearchSelect }) {
  const scrollToSearch = (e) => {
    e.preventDefault();
    const el = document.getElementById('search-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const scrollToDestinations = (e) => {
    e.preventDefault();
    const el = document.getElementById('destinations-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative min-h-[92vh] lg:min-h-screen w-full flex flex-col justify-center items-center overflow-hidden bg-transparent pt-28 pb-20 sm:pt-36 sm:pb-28 select-none">
      {/* 1. Ambient 3D Depth Layer (Birds, aircraft, and subtle drifting mist) */}
      <TravelHeroScene />

      {/* 2. Main Hero Content — Directly Over Background Video (No Dark Box) */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 flex flex-col items-center text-center my-auto">
        
        {/* Eyebrow Badge */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#111A14]/50 border border-white/15 backdrop-blur-md text-xs font-medium text-[#91B39A] shadow-lg mb-6"
        >
          <span className="w-2 h-2 rounded-full bg-[#C4A77D] animate-pulse" />
          <span className="tracking-widest uppercase text-[11px] font-semibold text-[#D4DDD6]">
            Intelligent Multi-Modal Travel
          </span>
        </motion.div>

        {/* Headline: "Your next adventure starts here." */}
        <motion.h1
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="font-display font-semibold text-4xl sm:text-6xl lg:text-7xl text-white tracking-tight leading-[1.08] drop-shadow-[0_4px_30px_rgba(0,0,0,0.85)] max-w-4xl"
        >
          Your next adventure <br className="hidden sm:inline" />
          <span className="text-[#C4A77D]">starts here.</span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 text-base sm:text-xl text-[#F1F3ED]/90 font-normal leading-relaxed max-w-2xl drop-shadow-[0_2px_16px_rgba(0,0,0,0.85)]"
        >
          Plan seamless journeys across rail, air, and alpine routes with intelligent multi-modal connections and verified timetables.
        </motion.p>

        {/* CTA Buttons: "Start Exploring" & "Browse Destinations" */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-center justify-center gap-4 mt-9"
        >
          <a
            href="#search-section"
            onClick={scrollToSearch}
            className="btn-forest px-8 py-3.5 text-sm sm:text-base font-semibold rounded-xl flex items-center gap-2.5 shadow-[0_8px_24px_rgba(49,91,64,0.45)] hover:shadow-[0_12px_32px_rgba(49,91,64,0.6)] transition-all cursor-pointer group"
          >
            <span>Start Exploring</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </a>

          <a
            href="#destinations-section"
            onClick={scrollToDestinations}
            className="px-7 py-3.5 text-sm sm:text-base font-medium text-white/95 hover:text-white rounded-xl bg-[#111A14]/65 hover:bg-[#111A14]/85 border border-white/20 hover:border-white/35 backdrop-blur-md transition-all flex items-center gap-2.5 shadow-lg cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#C4A77D]" />
            <span>Browse Destinations</span>
          </a>
        </motion.div>

        {/* Subtle Corridor Quick-Pills */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.44, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 mt-12 text-xs text-[#D4DDD6]/85 font-medium"
        >
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/30 backdrop-blur-sm border border-white/10 shadow-sm">
            <Train className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>UNESCO Mountain Railways</span>
          </div>
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/30 backdrop-blur-sm border border-white/10 shadow-sm">
            <MapPin className="w-3.5 h-3.5 text-[#91B39A]" />
            <span>Curated Alpine Corridors</span>
          </div>
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/30 backdrop-blur-sm border border-white/10 shadow-sm">
            <Clock className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Synchronized Transfer Buffers</span>
          </div>
        </motion.div>
      </div>

      {/* 3. Smooth Seamless Valley Transition
          Replaces the harsh cropped cut with a soft, natural gradient into the search section */}
      <div
        className="absolute bottom-0 inset-x-0 h-28 pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(to bottom, transparent 0%, rgba(11, 16, 13, 0.25) 50%, rgba(11, 16, 13, 0.65) 100%)',
        }}
      />
    </section>
  );
}
