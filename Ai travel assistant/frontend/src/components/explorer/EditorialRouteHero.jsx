import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, Compass, Ticket } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * 01 / Editorial Hero Introduction (#0C1712 Midnight Forest)
 */
export default function EditorialRouteHero({ bookingsCount = 0, onOpenBookings, onExploreClick }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section className="relative bg-[#0C1712] text-[#F1EBDD] pt-28 sm:pt-32 pb-16 sm:pb-24 border-b border-[rgba(220,215,195,0.15)] overflow-hidden">
      {/* Subtle Cartographic Hairline Grid */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 600"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.07]"
        preserveAspectRatio="none"
      >
        <path
          d="M 80 520 Q 420 180 1120 120"
          fill="none"
          stroke="#BDA77E"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <path
          d="M 160 80 Q 640 420 1080 340"
          fill="none"
          stroke="#D8C9AB"
          strokeWidth="0.8"
        />
        <circle cx="420" cy="295" r="4" fill="#BDA77E" />
        <circle cx="845" cy="182" r="3" fill="#F1EBDD" />
      </svg>

      <Container className="relative z-10">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-8 mb-10 border-b border-[rgba(220,215,195,0.15)]">
          <div className="inline-flex items-center gap-2.5 text-[10.5px] uppercase tracking-[0.28em] text-[#BDA77E]">
            <Compass className="w-3.5 h-3.5" />
            <span>Aveora Route Atlas</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[10.5px] uppercase tracking-[0.18em]">
            <a
              href="#map-discovery"
              className="text-[#D8C9AB] hover:text-[#F1EBDD] transition-colors"
            >
              Atlas
            </a>
            <a
              href="#comparison-workspace"
              className="text-[#D8C9AB] hover:text-[#F1EBDD] transition-colors"
            >
              Compare
            </a>
            <a
              href="#ai-intelligence"
              className="text-[#D8C9AB] hover:text-[#F1EBDD] transition-colors"
            >
              Intelligence
            </a>
            <button
              type="button"
              onClick={onOpenBookings}
              className="px-3.5 py-1.5 rounded-[2px] bg-[#14231C] border border-[rgba(220,215,195,0.2)] hover:border-[#BDA77E] text-[#F1EBDD] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5 text-[#BDA77E]" />
              <span>Bookings ({bookingsCount})</span>
            </button>
          </div>
        </div>

        {/* Asymmetric Editorial Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-3">
              <span className="h-px w-8 bg-[#BDA77E]" />
              <span className="text-[10.5px] uppercase tracking-[0.34em] text-[#BDA77E] font-medium">
                The Art of Travelling Better
              </span>
            </div>

            <h1 className="font-atelier font-normal text-5xl sm:text-6xl xl:text-[74px] text-[#F1EBDD] tracking-[-0.02em] leading-[1.03]">
              Every journey has a{' '}
              <span className="italic text-[#BDA77E]">better way.</span>
            </h1>

            <p className="text-sm sm:text-lg text-[#D8C9AB] font-light max-w-xl leading-relaxed">
              Discover connected journeys, explore new destinations and find the route that moves you.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreClick}
                className="px-7 py-3.5 rounded-[2px] bg-[#BDA77E] hover:bg-[#D8C9AB] text-[#0C1712] text-[11px] font-semibold uppercase tracking-[0.24em] inline-flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <span>Explore Your Route</span>
                <ArrowDownRight className="w-4 h-4" />
              </button>

              <span className="text-[11px] uppercase tracking-[0.18em] text-[#899889]">
                Rail &bull; Air &bull; Road &bull; Ferry
              </span>
            </div>
          </motion.div>

          {/* Right: Curated Geographical Photography Frame */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-[2px] overflow-hidden border border-[rgba(220,215,195,0.2)] bg-[#14231C]">
              <img
                src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1400&q=85"
                alt="Editorial mountain lake and alpine transit corridor"
                className="w-full h-[320px] sm:h-[400px] object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0C1712] via-transparent to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-5 flex items-end justify-between gap-4">
                <div>
                  <span className="text-[9.5px] uppercase tracking-[0.24em] text-[#BDA77E] block">
                    Multimodal Cartography
                  </span>
                  <p className="font-atelier text-xl text-[#F1EBDD]">
                    Verified Schedules &amp; Live Geography
                  </p>
                </div>
                <span className="text-[10px] font-mono text-[#D8C9AB]">
                  28.61°N &bull; 77.20°E
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
