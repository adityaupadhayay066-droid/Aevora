import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Compass, ArrowRight } from 'lucide-react';
import Container from '../ui/Container';
import FeaturedDestination3D from '../destination/FeaturedDestination3D';
import DestinationCategories from '../destination/DestinationCategories';
import DestinationGrid from '../destination/DestinationGrid';
import DestinationCTA from '../destination/DestinationCTA';
import { 
  featuredDestination, 
  destinationsCollection, 
  destinationCategories 
} from '../../data/destinationsData';

export default function DestinationSection({ onSelectDestination }) {
  const [activeCategory, setActiveCategory] = useState('All Escapes');

  // Filter destinations dynamically based on selected category
  const filteredDestinations = useMemo(() => {
    if (activeCategory === 'All Escapes') {
      return destinationsCollection;
    }
    return destinationsCollection.filter((dest) =>
      dest.categories?.includes(activeCategory)
    );
  }, [activeCategory]);

  return (
    <section id="destinations-section" className="py-24 sm:py-36 bg-[#0B100D] relative overflow-hidden">
      {/* Subtle Ambient Background Glows (soft radial gradients without offscreen blur passes) */}
      <div
        className="absolute top-1/4 -left-48 w-[520px] h-[520px] rounded-full pointer-events-none opacity-25"
        style={{
          background: 'radial-gradient(circle, rgba(49, 91, 64, 0.7) 0%, transparent 68%)',
        }}
      />
      <div
        className="absolute top-3/4 -right-48 w-[520px] h-[520px] rounded-full pointer-events-none opacity-20"
        style={{
          background: 'radial-gradient(circle, rgba(196, 167, 125, 0.7) 0%, transparent 68%)',
        }}
      />

      <Container>
        {/* 1. SECTION INTRODUCTION (Editorial Typography & Whitespace) */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-16 sm:mb-20 gap-8">
          <div className="max-w-3xl text-left">
            {/* Small Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#17221A] border border-white/10 text-xs font-semibold text-[#91B39A] uppercase tracking-[0.2em] mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C4A77D]" />
              <span>CURATED FOR THE CURIOUS</span>
            </div>

            {/* Main Heading with Sophisticated Typographic Combination */}
            <h2 className="font-display font-semibold text-3xl sm:text-5xl lg:text-6xl text-[#F1F3ED] tracking-tight leading-[1.12]">
              Discover places{' '}
              <span className="font-editorial italic font-normal text-[#C4A77D]">
                beyond imagination.
              </span>
            </h2>

            {/* Supporting Description */}
            <p className="text-[#A6B1A7] text-base sm:text-lg mt-5 font-sans font-light leading-relaxed max-w-2xl">
              From Himalayan mountain rails and Kashmir meadows to emerald Kerala backwaters and Andaman reefs, explore India’s most extraordinary sanctuaries.
            </p>
          </div>

          {/* Explore Collection Link with Animated Arrow */}
          <Link
            to="/destinations"
            className="group inline-flex items-center gap-2.5 text-sm font-semibold text-[#C4A77D] hover:text-[#e4cfb1] transition-colors self-start lg:self-end pb-2 cursor-pointer"
          >
            <span className="tracking-wide">Explore Collection</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
          </Link>
        </div>

        {/* 2. FEATURED DESTINATION — MAIN 3D EXPERIENCE */}
        <div className="w-full mb-16 sm:mb-24">
          <FeaturedDestination3D
            destination={featuredDestination}
            onSelect={onSelectDestination}
          />
        </div>

        {/* 3. DESTINATION CATEGORIES (Horizontal Exploration Filter) */}
        <DestinationCategories
          categories={destinationCategories}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
        />

        {/* 4. DESTINATION DISCOVERY GRID (Asymmetric Editorial Grid) */}
        <DestinationGrid
          destinations={filteredDestinations}
          onSelectDestination={onSelectDestination}
        />

        {/* 5. EXPLORE DESTINATIONS CTA (Closing Full-Width CTA) */}
        <DestinationCTA />
      </Container>
    </section>
  );
}
