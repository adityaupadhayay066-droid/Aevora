import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, MapPin } from 'lucide-react';
import Container from '../ui/Container';
import {
  destinationCategories,
  destinationsCollection,
} from '../../data/destinationsData';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

function resolveEditorialSpan(idx, total, activeCategory) {
  if (activeCategory !== 'All') {
    if (total === 1) return 'lg:col-span-12 min-h-[420px]';
    if (total % 2 === 1 && idx === total - 1) return 'lg:col-span-12 min-h-[380px]';
    return idx === 0 ? 'lg:col-span-7 min-h-[380px]' : idx === 1 ? 'lg:col-span-5 min-h-[380px]' : 'lg:col-span-6 min-h-[340px]';
  }

  // Balanced asymmetric magazine spread across all 15 Indian destinations
  switch (idx) {
    case 0: // Pangong Lake – Ladakh (Lead Horizon Spread)
      return 'lg:col-span-8 lg:row-span-2 min-h-[400px] sm:min-h-[540px]';
    case 1: // Srinagar – Jammu & Kashmir
      return 'lg:col-span-4 min-h-[260px]';
    case 2: // Spiti Valley – Himachal Pradesh
      return 'lg:col-span-4 min-h-[260px]';
    case 3: // Meghalaya – Northeast India
      return 'lg:col-span-5 min-h-[340px]';
    case 4: // Munnar – Kerala
      return 'lg:col-span-7 min-h-[340px]';
    case 5: // Varanasi – Uttar Pradesh
      return 'lg:col-span-4 min-h-[320px]';
    case 6: // Jaipur – Rajasthan
      return 'lg:col-span-4 min-h-[320px]';
    case 7: // Udaipur – Rajasthan
      return 'lg:col-span-4 min-h-[320px]';
    case 8: // Andaman Islands
      return 'lg:col-span-7 min-h-[340px]';
    case 9: // Tawang – Arunachal Pradesh
      return 'lg:col-span-5 min-h-[340px]';
    case 10: // Valley of Flowers – Uttarakhand
      return 'lg:col-span-4 min-h-[320px]';
    case 11: // Darjeeling – West Bengal
      return 'lg:col-span-4 min-h-[320px]';
    case 12: // Coorg – Karnataka
      return 'lg:col-span-4 min-h-[320px]';
    case 13: // Hampi – Karnataka
      return 'lg:col-span-6 min-h-[340px]';
    case 14: // Netarhat – Jharkhand
      return 'lg:col-span-6 min-h-[340px]';
    default:
      return 'lg:col-span-6 min-h-[320px]';
  }
}

export default function EditorialDestinationsSection() {
  const [activeCategory, setActiveCategory] = useState('All');
  const reducedMotion = usePrefersReducedMotion();

  const items = useMemo(() => {
    if (activeCategory === 'All') return destinationsCollection;
    return destinationsCollection.filter((item) =>
      item.categories?.includes(activeCategory)
    );
  }, [activeCategory]);

  return (
    <section
      id="destinations-section"
      className="py-24 sm:py-36 bg-[#05080D] border-t border-white/[0.10] relative"
    >
      <Container>
        {/* Magazine Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-3 mb-4">
              <span className="h-px w-6 bg-[#C7AD85]" />
              <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C7AD85]">
                Indian Destination Collection
              </span>
            </div>
            <h2 className="font-atelier font-normal text-4xl sm:text-6xl text-white tracking-[-0.015em] leading-[1.06]">
              The World Is Yours{' '}
              <span className="italic text-[#C7AD85]">To Discover</span>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#B8BEC7] font-light max-w-2xl leading-relaxed">
              From Ladakh starfields and misty Khasi canyons to marble lakes and stone temples,
              explore fifteen extraordinary destinations across India.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3.5 shrink-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#858D99]">
              {items.length} {items.length === 1 ? 'Sanctuary' : 'Sanctuaries'} Curated
            </span>
            <Link
              to="/destinations"
              className="group inline-flex items-center gap-2 text-[11px] font-sans uppercase tracking-[0.22em] text-[#C7AD85] hover:text-white transition-colors"
            >
              <span>Open Full Directory</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>

        {/* 6 Editorial Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-10 pb-6 border-b border-white/[0.1]">
          {destinationCategories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-[2px] text-[10px] font-sans uppercase tracking-[0.2em] border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#C7AD85] text-[#05080D] bg-[#C7AD85] font-semibold'
                    : 'border-white/[0.14] text-[#B8BEC7] hover:text-white hover:border-white/35 bg-[#0B111A]/70'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Asymmetric Luxury Magazine Photography Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-5">
          {items.map((dest, idx) => {
            const span = resolveEditorialSpan(idx, items.length, activeCategory);
            return (
              <motion.article
                key={dest.id}
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className={`${span} group relative overflow-hidden rounded-[2px] bg-[#0B111A] border border-white/[0.14] hover:border-[#C7AD85]/60 transition-colors`}
              >
                <Link to={dest.slug} className="block w-full h-full">
                  <img
                    src={dest.image}
                    alt={`${dest.name} — ${dest.region}`}
                    loading={idx < 3 ? 'eager' : 'lazy'}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className={`absolute inset-0 w-full h-full object-cover ${
                      reducedMotion
                        ? ''
                        : 'transition-transform duration-1000 ease-out group-hover:scale-105'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#05080D] via-[#05080D]/40 to-black/20 opacity-92 group-hover:opacity-80 transition-opacity duration-500"
                  />

                  <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-sans uppercase tracking-[0.22em] text-[#B8BEC7]">
                        <MapPin className="w-3 h-3 text-[#C7AD85]" />
                        <span>{dest.region}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#858D99] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="pt-14">
                      <h3 className="font-atelier text-3xl sm:text-4xl font-normal text-white tracking-[-0.01em] mb-1.5">
                        {dest.name}
                      </h3>
                      <p className="text-xs text-[#B8BEC7] font-light max-w-md mb-4 line-clamp-2 opacity-90">
                        {dest.description}
                      </p>
                      <span className="inline-flex items-center gap-2 text-[10px] font-sans uppercase tracking-[0.24em] text-[#C7AD85] group-hover:text-white transition-colors">
                        <span>Explore Sanctuary</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
