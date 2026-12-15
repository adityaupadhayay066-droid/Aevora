import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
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
  const trackRef = useRef(null);

  const items = useMemo(() => {
    if (activeCategory === 'All') return destinationsCollection;
    return destinationsCollection.filter((item) =>
      item.categories?.includes(activeCategory)
    );
  }, [activeCategory]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [lastMoved, setLastMoved] = useState(null); // { id, dir, reverse }
  const activeIndexRef = useRef(0);
  const moveTimerRef = useRef(null);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  const clearMoveTimer = useCallback(() => {
    if (moveTimerRef.current) {
      window.clearTimeout(moveTimerRef.current);
      moveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearMoveTimer();
  }, [clearMoveTimer]);

  // Reset deck & scroll progression when category changes
  useEffect(() => {
    clearMoveTimer();
    activeIndexRef.current = 0;
    setActiveIndex(0);
    setLastMoved(null);
  }, [items, clearMoveTimer]);

  const deckOrder = useMemo(() => {
    if (items.length === 0) return [];
    const idx = Math.max(0, Math.min(items.length - 1, activeIndex));
    return [...items.slice(idx), ...items.slice(0, idx)];
  }, [items, activeIndex]);

  const commitIndexChange = useCallback(
    (nextIdx, dir = 1) => {
      if (items.length <= 1) return;
      const clamped = Math.max(0, Math.min(items.length - 1, nextIdx));
      const prevIdx = activeIndexRef.current;
      if (clamped === prevIdx) return;

      const movingForward = clamped > prevIdx;
      const outgoing = movingForward ? items[prevIdx] : items[clamped];

      activeIndexRef.current = clamped;
      setActiveIndex(clamped);

      if (outgoing) {
        setLastMoved({
          id: outgoing.id,
          dir: dir || (movingForward ? 1 : -1),
          reverse: !movingForward,
        });
        clearMoveTimer();
        moveTimerRef.current = window.setTimeout(() => {
          setLastMoved(null);
        }, 420);
      }
    },
    [items, clearMoveTimer]
  );

  // Instant, zero-latency scroll-driven progression
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (items.length <= 1) return;
    const targetIdx =
      latest >= 0.995
        ? items.length - 1
        : Math.max(0, Math.min(items.length - 1, Math.floor(latest * items.length)));

    if (targetIdx !== activeIndexRef.current) {
      commitIndexChange(targetIdx, targetIdx > activeIndexRef.current ? 1 : -1);
    }
  });

  // Manual click/swipe shuffle (loops cleanly)
  const handleManualShuffle = useCallback(
    (direction = 1) => {
      if (items.length <= 1) return;
      const prevIdx = activeIndexRef.current;
      const nextIdx = (prevIdx + 1) % items.length;
      const outgoing = items[prevIdx];

      activeIndexRef.current = nextIdx;
      setActiveIndex(nextIdx);

      if (outgoing) {
        setLastMoved({
          id: outgoing.id,
          dir: direction >= 0 ? 1 : -1,
          reverse: false,
        });
        clearMoveTimer();
        moveTimerRef.current = window.setTimeout(() => {
          setLastMoved(null);
        }, 420);
      }
    },
    [items, clearMoveTimer]
  );

  const handleCategorySelect = (cat) => {
    setActiveCategory(cat);
    if (trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect();
      if (rect.top < 0) {
        trackRef.current.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    }
  };

  const frontIndexInCategory = items.length > 0 ? activeIndex + 1 : 0;

  const prevIndex =
    items.length > 1 ? (activeIndex - 1 + items.length) % items.length : -1;
  const nextIndex =
    items.length > 1 ? (activeIndex + 1) % items.length : -1;
  const prevDestination = prevIndex >= 0 ? items[prevIndex] : null;
  const nextDestination = nextIndex >= 0 ? items[nextIndex] : null;

  const handleGoToPrevious = useCallback(() => {
    if (items.length <= 1) return;
    const prevIdx = activeIndexRef.current;
    const targetIdx = (prevIdx - 1 + items.length) % items.length;
    const incoming = items[targetIdx];

    activeIndexRef.current = targetIdx;
    setActiveIndex(targetIdx);

    if (incoming) {
      setLastMoved({
        id: incoming.id,
        dir: -1,
        reverse: true,
      });
      clearMoveTimer();
      moveTimerRef.current = window.setTimeout(() => {
        setLastMoved(null);
      }, 420);
    }
  }, [items, clearMoveTimer]);

  // Build visible stack (top 4 cards + outgoing card animating to back)
  const visibleStack = useMemo(() => {
    const topFour = deckOrder.slice(0, 4).map((dest, slotIndex) => ({
      dest,
      slotIndex,
      isMovingToBack: lastMoved?.id === dest.id && !lastMoved?.reverse,
      isReturningToFront: lastMoved?.id === dest.id && Boolean(lastMoved?.reverse),
    }));

    if (deckOrder.length > 4 && lastMoved?.id && !lastMoved?.reverse) {
      const lastCard = deckOrder[deckOrder.length - 1];
      if (lastCard && lastCard.id === lastMoved.id) {
        topFour.push({
          dest: lastCard,
          slotIndex: 3,
          isMovingToBack: true,
          isReturningToFront: false,
        });
      }
    }

    return topFour;
  }, [deckOrder, lastMoved]);

  // Smooth, responsive scroll track height for all matching destinations
  const trackMinHeight =
    items.length > 1 ? `calc(100vh + ${items.length * 180}px)` : 'auto';

  return (
    <section
      id="destinations-section"
      className="bg-[#05080D] border-t border-white/[0.08] relative"
    >
      <div
        ref={trackRef}
        style={{ minHeight: trackMinHeight }}
        className="relative w-full"
      >
        <div className="sticky top-0 min-h-screen flex flex-col justify-center pt-20 pb-10 overflow-x-clip">
          <Container>
            {/* Editorial Section Header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-3 mb-2">
                  <span className="h-px w-6 bg-[#C7AD85]" />
                  <span className="font-sans text-[10px] uppercase tracking-[0.28em] text-[#C7AD85]">
                    Curated Destination Index
                  </span>
                </div>
                <h2 className="font-atelier font-normal text-3xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
                  Signature Escapes{' '}
                  <span className="italic text-[#C7AD85]">Across India</span>
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-[#A4A6AA] font-light leading-relaxed">
                  Structured destination guides with verified transit gateways, seasonal windows,
                  and local attractions across {destinationsCollection.length} regions.
                </p>
              </div>

              <div className="flex items-center gap-5 shrink-0">
                <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#858D99] tabular-nums">
                  {String(frontIndexInCategory).padStart(2, '0')} /{' '}
                  {String(items.length).padStart(2, '0')}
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
            <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-white/[0.08]">
              {destinationCategories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySelect(cat)}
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

            {/* Three-Column Destination Discovery Layout */}
            {deckOrder.length > 0 && (
              <div className="relative w-full">
                <div className="relative min-h-[450px] sm:min-h-[480px] grid grid-cols-1 md:grid-cols-[180px_minmax(0,1fr)_180px] lg:grid-cols-[230px_minmax(0,1fr)_230px] items-center gap-6 lg:gap-8 py-2">
                  {/* LEFT COLUMN – PREVIOUS DESTINATION */}
                  <div className="hidden md:flex justify-end">
                    {prevDestination && (
                      <button
                        type="button"
                        onClick={handleGoToPrevious}
                        aria-label={`Previous destination: ${prevDestination.name}`}
                        className="group w-full text-left focus:outline-none cursor-pointer"
                      >
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`prev-${prevDestination.id}`}
                            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 0.58, y: 0 }}
                            exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                            whileHover={reducedMotion ? undefined : { opacity: 0.85 }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                            className="rounded-lg overflow-hidden bg-[#0B111A]/80 border border-white/[0.08] group-hover:border-white/25 transition-colors"
                          >
                            <div className="relative h-28 lg:h-32 bg-[#070A10] overflow-hidden">
                              <img
                                src={prevDestination.image}
                                alt={prevDestination.name}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-full h-full object-cover grayscale-[25%] group-hover:grayscale-0 transition-all duration-500"
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/30 to-transparent"
                              />
                              <span className="absolute top-2.5 left-2.5 text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#A4A6AA]">
                                Prev &bull; {String(prevIndex + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <div className="p-3.5 space-y-1">
                              <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#858D99]">
                                Previous
                              </span>
                              <p className="font-atelier text-lg lg:text-xl text-[#F5F2EA] leading-tight truncate">
                                {prevDestination.name}
                              </p>
                            </div>
                          </motion.div>
                        </AnimatePresence>
                      </button>
                    )}
                  </div>

                  {/* CENTER COLUMN – ACTIVE CARD DECK */}
                  <div className="flex items-center justify-center">
                    <div className="relative z-20 w-full max-w-[330px] sm:max-w-[385px] md:max-w-[420px] h-[430px] sm:h-[460px]">
                    {visibleStack.map(
                      ({ dest, slotIndex, isMovingToBack, isReturningToFront }) => {
                        const isFront = slotIndex === 0 && !isMovingToBack;
                        const slot =
                          STACK_SLOTS[Math.min(slotIndex, STACK_SLOTS.length - 1)];
                        const itemNumber =
                          items.findIndex((d) => d.id === dest.id) + 1;

                        let animateProps;
                        if (isMovingToBack && !reducedMotion) {
                          animateProps = {
                            x: [0, (lastMoved?.dir || 1) * 165, slot.x],
                            y: [0, -10, slot.y],
                            rotate: [0, (lastMoved?.dir || 1) * 9, slot.rotate],
                            scale: [1, 0.94, slot.scale],
                            opacity: [1, 0.95, slot.opacity],
                          };
                        } else if (isReturningToFront && !reducedMotion) {
                          animateProps = {
                            x: [-24, -150, 0],
                            y: [12, -8, 0],
                            rotate: [-4, -8, 0],
                            scale: [0.9, 0.96, 1],
                            opacity: [0.85, 0.96, 1],
                          };
                        } else {
                          animateProps = {
                            x: reducedMotion ? 0 : slot.x,
                            y: reducedMotion ? 0 : slot.y,
                            rotate: reducedMotion ? 0 : slot.rotate,
                            scale: slot.scale,
                            opacity: slot.opacity,
                          };
                        }

                        return (
                          <motion.article
                            key={dest.id}
                            style={{
                              zIndex: isMovingToBack ? 5 : slot.zIndex,
                              pointerEvents: isFront ? 'auto' : 'none',
                              willChange: 'transform, opacity',
                            }}
                            initial={false}
                            animate={animateProps}
                            whileHover={
                              isFront && !reducedMotion
                                ? { y: -4, scale: 1.01 }
                                : undefined
                            }
                            transition={{
                              duration: reducedMotion ? 0 : 0.42,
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
                                      handleManualShuffle(info.offset.x < 0 ? -1 : 1);
                                    }
                                  }
                                : undefined
                            }
                            className={`group absolute inset-0 rounded-xl overflow-hidden bg-[#0B111A] border ${
                              isFront
                                ? 'border-[#C7AD85]/45 hover:border-[#C7AD85]/80 shadow-[0_20px_50px_rgba(0,0,0,0.7)]'
                                : 'border-white/[0.12] shadow-[0_12px_32px_rgba(0,0,0,0.6)]'
                            } flex flex-col justify-between transition-colors`}
                          >
                            {/* Clean Framed Destination Image */}
                            <Link
                              to={dest.slug}
                              tabIndex={isFront ? 0 : -1}
                              className="block relative h-48 sm:h-52 bg-[#070A10] overflow-hidden shrink-0"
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
                                    : 'transition-transform duration-500 ease-out group-hover:scale-105'
                                }`}
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-transparent to-black/30"
                              />
                              <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#05080D]/85 border border-white/15 text-[10px] font-sans uppercase tracking-[0.16em] text-[#F5F2EC]">
                                <MapPin className="w-3 h-3 text-[#C7AD85]" />
                                <span>{dest.region}</span>
                              </span>
                              {dest.weather && (
                                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#05080D]/85 border border-white/10 text-[10px] font-mono text-[#C7AD85]">
                                  {dest.weather.split(' ')[0]}
                                </span>
                              )}
                            </Link>

                            {/* High-Contrast Dark Editorial Content Panel */}
                            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                              <div className="space-y-1.5">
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
                      }
                    )}
                    </div>
                  </div>

                  {/* RIGHT COLUMN – UPCOMING DESTINATION */}
                  <div className="hidden md:flex justify-start">
                    {nextDestination && (
                      <button
                        type="button"
                        onClick={() => handleManualShuffle(1)}
                        aria-label={`Next destination: ${nextDestination.name}`}
                        className="group w-full text-left focus:outline-none cursor-pointer"
                      >
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={`next-${nextDestination.id}`}
                            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 0.72, y: 0 }}
                            exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                            whileHover={reducedMotion ? undefined : { opacity: 0.96 }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                            className="rounded-lg overflow-hidden bg-[#0B111A]/85 border border-[#C7AD85]/22 group-hover:border-[#C7AD85]/60 transition-colors"
                          >
                            <div className="relative h-28 lg:h-32 bg-[#070A10] overflow-hidden">
                              <img
                                src={nextDestination.image}
                                alt={nextDestination.name}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/25 to-transparent"
                              />
                              <span className="absolute top-2.5 left-2.5 text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C7AD85]">
                                Next &bull; {String(nextIndex + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <div className="p-3.5 space-y-1">
                              <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C7AD85]">
                                Up Next
                              </span>
                              <p className="font-atelier text-lg lg:text-xl text-white group-hover:text-[#C7AD85] leading-tight truncate transition-colors">
                                {nextDestination.name}
                              </p>
                            </div>
                          </motion.div>
                        </AnimatePresence>
                      </button>
                    )}
                  </div>
                </div>

                {deckOrder.length > 1 && (
                  <p className="mt-3 text-center text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#858D99]">
                    Scroll to reveal destinations &bull; Click sides or swipe to shuffle &bull;{' '}
                    {String(frontIndexInCategory).padStart(2, '0')} /{' '}
                    {String(items.length).padStart(2, '0')}
                  </p>
                )}
              </div>
            )}
          </Container>
        </div>
      </div>
    </section>
  );
}
