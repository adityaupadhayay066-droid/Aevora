import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, Compass, MapPin } from 'lucide-react';
import Container from '../ui/Container';
import {
  destinationCategories,
  destinationsCollection,
} from '../../data/destinationsData';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const INITIAL_VISIBLE_COUNT = 6;

export default function EditorialDestinationsSection() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [showAll, setShowAll] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const items = useMemo(() => {
    if (activeCategory === 'All') return destinationsCollection;
    return destinationsCollection.filter((item) =>
      item.categories?.includes(activeCategory)
    );
  }, [activeCategory]);

  const visibleItems = useMemo(() => {
    if (showAll || activeCategory !== 'All') return items;
    return items.slice(0, INITIAL_VISIBLE_COUNT);
  }, [items, showAll, activeCategory]);

  return (
    <section
      id="destinations-section"
      className="py-20 sm:py-28 bg-[#05080D] border-t border-white/[0.08] relative"
    >
      <Container>
        {/* Editorial Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 mb-3">
              <span className="h-px w-6 bg-[#C7AD85]" />
              <span className="font-sans text-[10px] uppercase tracking-[0.28em] text-[#C7AD85]">
                Curated Destination Index
              </span>
            </div>
            <h2 className="font-atelier font-normal text-3xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
              Signature Escapes{' '}
              <span className="italic text-[#C7AD85]">Across India</span>
            </h2>
            <p className="mt-3 text-sm text-[#A4A6AA] font-light leading-relaxed">
              Structured destination guides with verified transit gateways, seasonal windows,
              and local attractions across {destinationsCollection.length} regions.
            </p>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#858D99]">
              {visibleItems.length} of {items.length} shown
            </span>
            <Link
              to="/destinations"
              className="group inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-[#0B111A] hover:border-[#C7AD85]/60 text-[11px] font-sans uppercase tracking-[0.18em] text-[#C7AD85] hover:text-white transition-colors"
            >
              <span>All Destinations</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 mb-8 pb-5 border-b border-white/[0.08]">
          {destinationCategories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setShowAll(false);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[10.5px] font-sans uppercase tracking-[0.16em] border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#C7AD85] text-[#05080D] bg-[#C7AD85] font-semibold'
                    : 'border-white/[0.12] text-[#A4A6AA] hover:text-white hover:border-white/30 bg-[#0B111A]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Uniform Structured Travel Card Grid (Image Top + Clean Solid Metadata Body) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleItems.map((dest, idx) => (
            <motion.article
              key={dest.id}
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="group rounded-xl overflow-hidden bg-[#0B111A] border border-white/[0.10] hover:border-[#C7AD85]/55 flex flex-col justify-between transition-colors shadow-lg"
            >
              {/* Clean Framed Destination Image (No Cluttered Body Text Overlay) */}
              <Link to={dest.slug} className="block relative h-52 bg-[#070A10] overflow-hidden">
                <img
                  src={dest.image}
                  alt={`${dest.name} — ${dest.region}`}
                  loading={idx < 3 ? 'eager' : 'lazy'}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className={`w-full h-full object-cover ${
                    reducedMotion
                      ? ''
                      : 'transition-transform duration-700 ease-out group-hover:scale-105'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-transparent to-black/30"
                />
                <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#05080D]/80 backdrop-blur-sm border border-white/15 text-[10px] font-sans uppercase tracking-[0.16em] text-[#F5F2EC]">
                  <MapPin className="w-3 h-3 text-[#C7AD85]" />
                  <span>{dest.region}</span>
                </span>
                {dest.weather && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#05080D]/75 backdrop-blur-sm border border-white/10 text-[10px] font-mono text-[#C7AD85]">
                    {dest.weather.split(' ')[0]}
                  </span>
                )}
              </Link>

              {/* High-Contrast Dark Editorial Content Panel */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85]">
                      {dest.editorialTag || dest.categories?.[0] || 'Destination'}
                    </span>
                    <span className="text-[10px] font-mono text-[#6B7280] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <Link to={dest.slug} className="block">
                    <h3 className="font-atelier text-2xl font-normal text-white group-hover:text-[#C7AD85] transition-colors">
                      {dest.name}
                    </h3>
                  </Link>

                  <p className="text-xs text-[#A4A6AA] font-light leading-relaxed line-clamp-2">
                    {dest.description}
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E95A2]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Calendar className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
                      <span className="truncate">{dest.bestSeason}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 truncate max-w-[48%]">
                      <Compass className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
                      <span className="truncate">{dest.duration}</span>
                    </span>
                  </div>

                  <Link
                    to={dest.slug}
                    className="w-full py-2.5 px-3 rounded-lg bg-[#070B11] hover:bg-[#C7AD85] border border-white/[0.1] hover:border-[#C7AD85] text-[#F5F2EC] hover:text-[#05080D] text-[10.5px] font-sans font-medium uppercase tracking-[0.18em] inline-flex items-center justify-between transition-colors"
                  >
                    <span>Explore Travel Guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {/* Progressive Expansion Control when in All view */}
        {activeCategory === 'All' && items.length > INITIAL_VISIBLE_COUNT && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="px-6 py-2.5 rounded-full border border-[#C7AD85]/45 bg-[#0B111A] hover:bg-[#C7AD85]/15 text-[11px] font-sans uppercase tracking-[0.2em] text-[#C7AD85] transition-colors cursor-pointer"
            >
              {showAll
                ? 'Show Fewer Destinations'
                : `Show All ${items.length} Curated Destinations`}
            </button>
          </div>
        )}
      </Container>
    </section>
  );
}
