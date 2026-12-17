import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';

export default function DestinationCTA() {
  return (
    <div className="relative w-full mt-16 sm:mt-20 rounded-[6px] overflow-hidden border border-[rgba(200,173,128,0.22)] bg-[#101A14]">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-30"
        style={{
          backgroundImage: `url('/images/hero-starry-lake.jpg')`,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#080E0B] via-[#080E0B]/82 to-[#101A14]/90" />

      <div className="relative z-10 p-8 sm:p-12 lg:p-14 flex flex-col md:flex-row md:items-center justify-between gap-8 max-w-6xl mx-auto">
        <div className="max-w-2xl text-left">
          <div className="inline-flex items-center gap-2 text-[10.5px] font-sans uppercase tracking-[0.26em] text-[#C8AD80] mb-3">
            <Compass className="w-3.5 h-3.5" />
            <span>Bespoke Route Synthesis</span>
          </div>

          <h3 className="font-atelier font-normal text-3xl sm:text-4xl lg:text-5xl text-[#F3F1E9] tracking-tight leading-tight">
            Where will your next{' '}
            <span className="italic text-[#C8AD80]">passage begin?</span>
          </h3>

          <p className="mt-3 text-sm sm:text-base text-[#A4ADA4] font-light leading-relaxed max-w-xl">
            Turn any Indian sanctuary into a synchronized multi-modal itinerary backed by real railway tables and AI intelligence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/book"
            className="px-7 py-3.5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.2em] inline-flex items-center gap-2 transition-colors group"
          >
            <span>Book & Plan Trip</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </div>
  );
}
