import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, Compass, MapPin } from 'lucide-react';
import Container from '../ui/Container';
import {
  destinationCategories,
  destinationsCollection,
} from '../../data/destinationsData';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const STACK_SLOTS = [
  { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, zIndex: 40 },
  { x: 24, y: 10, rotate: 4, scale: 0.95, opacity: 0.92, zIndex: 30 },
  { x: -22, y: 16, rotate: -4.5, scale: 0.9, opacity: 0.82, zIndex: 20 },
  { x: 14, y: 22, rotate: 2.5, scale: 0.85, opacity: 0.7, zIndex: 10 },
];

export default function EditorialDestinationsSection() {
  const [activeCategory, setActiveCategory] = useState('All');
  const reducedMotion = usePrefersReducedMotion();

  const items = useMemo(() => {
    if (activeCategory === 'All') return destinationsCollection;
    return destinationsCollection.filter((item) =>
      item.categories?.includes(activeCategory)
    );
  }, [activeCategory]);

  const [deckOrder, setDeckOrder] = useState(items);
  const [lastMoved, setLastMoved] = useState(null); // { id, dir }
  const moveTimerRef = useRef(null);

  useEffect(() => {
    setDeckOrder(items);
    setLastMoved(null);
    if (moveTimerRef.current) {
      window.clearTimeout(moveTimerRef.current);
      moveTimerRef.current = null;
    }
  }, [items]);

  useEffect(() => {
    return () => {
      if (moveTimerRef.current) {
        window.clearTimeout(moveTimerRef.current);
      }
    };
  }, []);

  const handleShuffle = useCallback((direction = 1) => {
    setDeckOrder((prev) => {
      if (prev.length <= 1) return prev;
      const [front, ...rest] = prev;
      setLastMoved({ id: front.id, dir: direction >= 0 ? 1 : -1 });
      if (moveTimerRef.current) {
        window.clearTimeout(moveTimerRef.current);
      }
      moveTimerRef.current = window.setTimeout(() => {
        setLastMoved(null);
      }, 650);
      return [...rest, front];
    });
  }, []);

  const frontDestination = deckOrder[0] || null;
  const frontIndexInCategory = frontDestination
    ? items.findIndex((d) => d.id === frontDestination.id) + 1
    : 0;

  // Build visible stack (top 4 cards + exiting front card if deck > 4)
  const visibleStack = useMemo(() => {
    const topFour = deckOrder.slice(0, 4).map((dest, slotIndex) => ({
      dest,
      slotIndex,
      isMovingToBack: lastMoved?.id === dest.id,
    }));

    if (deckOrder.length > 4 && lastMoved?.id) {
      const lastCard = deckOrder[deckOrder.length - 1];
      if (lastCard && lastCard.id === lastMoved.id) {
        topFour.push({
          dest: lastCard,
          slotIndex: 3,
          isMovingToBack: true,
        });
      }
    }

    return topFour;
  }, [deckOrder, lastMoved]);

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
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#858D99] tabular-nums">
              {frontIndexInCategory} of {items.length} shown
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
        <div className="flex flex-wrap items-center gap-2 mb-10 pb-5 border-b border-white/[0.08]">
          {destinationCategories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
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

        {/* Stacked Playing-Card Deck Stage with Clickable Left & Right Empty Areas */}
        {deckOrder.length > 0 && (
          <div className="relative w-full">
            <div className="relative min-h-[470px] sm:min-h-[510px] flex items-center justify-center py-4">
              {/* Clickable Empty Left Area */}
              <div
                role="button"
                tabIndex={0}
                aria-label="Shuffle to next destination from left"
                onClick={() => handleShuffle(-1)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleShuffle(-1);
                  }
                }}
                className="hidden md:block absolute inset-y-0 left-0 right-1/2 z-10 cursor-pointer focus:outline-none"
              />

              {/* Clickable Empty Right Area */}
              <div
                role="button"
                tabIndex={0}
                aria-label="Shuffle to next destination from right"
                onClick={() => handleShuffle(1)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleShuffle(1);
                  }
                }}
                className="hidden md:block absolute inset-y-0 right-0 left-1/2 z-10 cursor-pointer focus:outline-none"
              />

              {/* Centered Overlapping Card Deck */}
              <div className="relative z-20 w-full max-w-[340px] sm:max-w-[390px] md:max-w-[420px] h-[440px] sm:h-[470px]">
                {visibleStack.map(({ dest, slotIndex, isMovingToBack }) => {
                  const isFront = slotIndex === 0 && !isMovingToBack;
                  const slot = STACK_SLOTS[Math.min(slotIndex, STACK_SLOTS.length - 1)];
                  const itemNumber =
                    items.findIndex((d) => d.id === dest.id) + 1;

                  const animateProps =
                    isMovingToBack && !reducedMotion
                      ? {
                          x: [0, (lastMoved?.dir || 1) * 185, slot.x],
                          y: [0, -10, slot.y],
                          rotate: [0, (lastMoved?.dir || 1) * 11, slot.rotate],
                          scale: [1, 0.93, slot.scale],
                          opacity: [1, 0.95, slot.opacity],
                        }
                      : {
                          x: reducedMotion ? 0 : slot.x,
                          y: reducedMotion ? 0 : slot.y,
                          rotate: reducedMotion ? 0 : slot.rotate,
                          scale: slot.scale,
                          opacity: slot.opacity,
                        };

                  return (
                    <motion.article
                      key={dest.id}
                      style={{
                        zIndex: isMovingToBack ? 5 : slot.zIndex,
                        pointerEvents: isFront ? 'auto' : 'none',
                      }}
                      initial={false}
                      animate={animateProps}
                      whileHover={
                        isFront && !reducedMotion
                          ? { y: -4, scale: 1.01 }
                          : undefined
                      }
                      transition={{
                        duration: reducedMotion ? 0 : 0.62,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      drag={isFront && deckOrder.length > 1 ? 'x' : false}
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.22}
                      onDragEnd={
                        isFront && deckOrder.length > 1
                          ? (_, info) => {
                              if (
                                Math.abs(info.offset.x) > 50 ||
                                Math.abs(info.velocity.x) > 300
                              ) {
                                handleShuffle(info.offset.x < 0 ? -1 : 1);
                              }
                            }
                          : undefined
                      }
                      className={`group absolute inset-0 rounded-xl overflow-hidden bg-[#0B111A] border ${
                        isFront
                          ? 'border-[#C7AD85]/45 hover:border-[#C7AD85]/80 shadow-[0_24px_60px_rgba(0,0,0,0.75)]'
                          : 'border-white/[0.12] shadow-[0_16px_40px_rgba(0,0,0,0.65)]'
                      } flex flex-col justify-between transition-colors`}
                    >
                      {/* Clean Framed Destination Image */}
                      <Link
                        to={dest.slug}
                        tabIndex={isFront ? 0 : -1}
                        className="block relative h-52 bg-[#070A10] overflow-hidden shrink-0"
                      >
                        <img
                          src={dest.image}
                          alt={`${dest.name} — ${dest.region}`}
                          loading={slotIndex < 2 ? 'eager' : 'lazy'}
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
                              {String(itemNumber).padStart(2, '0')}
                            </span>
                          </div>

                          <Link
                            to={dest.slug}
                            tabIndex={isFront ? 0 : -1}
                            className="block"
                          >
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
                            tabIndex={isFront ? 0 : -1}
                            className="w-full py-2.5 px-3 rounded-lg bg-[#070B11] hover:bg-[#C7AD85] border border-white/[0.1] hover:border-[#C7AD85] text-[#F5F2EC] hover:text-[#05080D] text-[10.5px] font-sans font-medium uppercase tracking-[0.18em] inline-flex items-center justify-between transition-colors"
                          >
                            <span>Explore Travel Guide</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </div>

            {deckOrder.length > 1 && (
              <p className="mt-4 text-center text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#858D99]">
                Click either side of the deck or swipe to shuffle &bull;{' '}
                {String(frontIndexInCategory).padStart(2, '0')} /{' '}
                {String(items.length).padStart(2, '0')}
              </p>
            )}
          </div>
        )}
      </Container>
    </section>
  );
}
