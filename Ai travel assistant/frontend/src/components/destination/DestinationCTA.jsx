import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';

export default function DestinationCTA() {
  return (
    <div className="relative w-full mt-20 sm:mt-28 rounded-3xl overflow-hidden border border-white/15 bg-[#111A14] shadow-2xl">
      {/* Background Scenic Landscape with Natural Environmental Depth */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-40 scale-105"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=85')`,
          filter: 'brightness(0.75) contrast(1.1) saturate(1.1)',
        }}
      />

      {/* Deep Forest Gradient Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B100D] via-[#0B100D]/80 to-[#111A14]/90" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at center, transparent 15%, rgba(11, 16, 13, 0.45) 60%, #0B100D 100%)',
        }}
      />

      {/* Content Container */}
      <div className="relative z-10 p-8 sm:p-14 lg:p-16 flex flex-col md:flex-row md:items-center justify-between gap-8 max-w-6xl mx-auto">
        <div className="max-w-2xl text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17221A]/80 border border-white/10 text-xs font-semibold text-[#91B39A] uppercase tracking-wider mb-4">
            <Compass className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Curated Expeditions</span>
          </div>

          <h3 className="font-display font-semibold text-3xl sm:text-4xl lg:text-5xl text-[#F1F3ED] tracking-tight leading-tight">
            The world is waiting. <br className="hidden sm:inline" />
            <span className="font-editorial italic font-normal text-[#C4A77D]">
              Where will you go?
            </span>
          </h3>

          <p className="mt-4 text-sm sm:text-base text-[#D4DDD6] font-sans font-light leading-relaxed max-w-xl">
            Explore extraordinary places and start creating your next unforgettable journey with TravelIQ's intelligent routing.
          </p>
        </div>

        {/* CTA Button */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
          <Link
            to="/destinations"
            className="btn-forest px-8 py-4 text-sm sm:text-base font-semibold rounded-xl inline-flex items-center gap-2.5 shadow-[0_8px_24px_rgba(49,91,64,0.45)] hover:shadow-[0_12px_32px_rgba(49,91,64,0.6)] transition-all cursor-pointer group"
          >
            <span>Explore All Destinations</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </div>
  );
}
