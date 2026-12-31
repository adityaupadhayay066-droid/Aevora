import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Compass, MapPin, Search, X } from 'lucide-react';
import Container from '../components/ui/Container';
import { DestinationGridSkeleton } from '../components/ui/Skeleton';
import FeaturedDestination3D from '../components/destination/FeaturedDestination3D';
import DestinationCategories from '../components/destination/DestinationCategories';
import DestinationGrid from '../components/destination/DestinationGrid';
import DestinationCTA from '../components/destination/DestinationCTA';
import { dashboardApi } from '../services/api/dashboardApi';
import { mapDbDestination } from '../data/mapDbDestination';
import { findDestinationGuide } from '../data/destinationGuidesCatalog';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const stripStationSuffix = (text) =>
  String(text || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\b(?:halt|jn|junction|term|terminal|cantt|central)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

const QUICK_SUGGESTIONS = [
  'Srinagar',
  'Kashmir',
  'Ladakh',
  'Kerala',
  'Meghalaya',
  'Rajasthan',
  'Goa',
];

export default function DestinationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reducedMotion = usePrefersReducedMotion();

  const routeFrom = (searchParams.get('from') || '').trim();
  const routeToRaw = (
    searchParams.get('to') ||
    searchParams.get('destination') ||
    searchParams.get('search') ||
    ''
  ).trim();
  const routeToClean = routeToRaw.replace(/\s*\([A-Z0-9]{2,6}\)\s*$/, '').trim();
  const routeDate = (searchParams.get('date') || '').trim();

  const [activeCategory, setActiveCategory] = useState('All Escapes');
  const [searchQuery, setSearchQuery] = useState(() => routeToClean);
  const [debouncedQuery, setDebouncedQuery] = useState(() => routeToClean);

  useEffect(() => {
    if (routeToClean) {
      setSearchQuery(routeToClean);
      setDebouncedQuery(routeToClean);
    }
  }, [routeToClean]);
  const [destinations, setDestinations] = useState([]);
  const [allCategories, setAllCategories] = useState(['All Escapes']);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);

  const searchBoxRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setActiveSuggestionIdx(-1);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadDestinations = async () => {
      setIsLoading(true);
      setApiError('');
      try {
        const params = { limit: 50 };
        if (debouncedQuery) params.search = debouncedQuery;
        if (activeCategory && activeCategory !== 'All Escapes') params.category = activeCategory;

        const res = await dashboardApi.getDestinations(params);
        if (cancelled) return;

        let mapped = (Array.isArray(res?.destinations) ? res.destinations : [])
          .map(mapDbDestination)
          .filter(Boolean);

        // If user searched a railway station name like "Manali Halt", retry with stripped city name ("Manali")
        const strippedQuery = stripStationSuffix(debouncedQuery);
        if (mapped.length === 0 && strippedQuery && strippedQuery.toLowerCase() !== debouncedQuery.toLowerCase()) {
          const retryRes = await dashboardApi.getDestinations({ ...params, search: strippedQuery });
          if (cancelled) return;
          mapped = (Array.isArray(retryRes?.destinations) ? retryRes.destinations : [])
            .map(mapDbDestination)
            .filter(Boolean);
        }

        // Fallback to curated destination guide catalog (e.g. Manali) when DB search returns empty
        if (mapped.length === 0 && debouncedQuery) {
          const guide = findDestinationGuide(debouncedQuery, strippedQuery);
          if (guide) {
            mapped = [
              {
                id: guide.id,
                slug: `/destinations/${guide.id}`,
                name: guide.name,
                region: guide.region || 'Himalayas',
                tagline: guide.overview?.tagline || '',
                summary: guide.overview?.description || '',
                image: guide.heroImage || '/images/hero-starry-lake.jpg',
                tags: guide.tags || ['Mountain'],
                escapeCategories: guide.tags || ['Mountain'],
                bestTime: guide.overview?.bestTime || 'Mar – Jun, Oct – Feb',
                idealDuration: guide.overview?.idealDuration || '4–5 Days',
              },
            ];
          }
        }

        if (
          routeToClean &&
          debouncedQuery.toLowerCase() === routeToClean.toLowerCase() &&
          mapped.length > 0
        ) {
          const needle = routeToClean.toLowerCase();
          const matched =
            mapped.find((d) => String(d.name || '').toLowerCase() === needle) ||
            mapped.find((d) => String(d.name || '').toLowerCase().includes(needle)) ||
            (mapped.length === 1 ? mapped[0] : null);
          if (matched) {
            const qs = searchParams.toString();
            navigate(`/destinations/${matched.slug || matched.id}${qs ? `?${qs}` : ''}`, {
              replace: true,
            });
            return;
          }
        }

        setDestinations(mapped);

        if (!debouncedQuery && activeCategory === 'All Escapes' && mapped.length > 0) {
          const tags = new Set();
          mapped.forEach((d) => d.tags?.forEach((t) => tags.add(t)) || d.escapeCategories?.forEach((t) => tags.add(t)));
          setAllCategories(['All Escapes', ...Array.from(tags)]);
        }
      } catch (err) {
        if (cancelled) return;
        setDestinations([]);
        setApiError(
          err?.response?.data?.message ||
            'Unable to load destinations right now. Please try again shortly.'
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    loadDestinations();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, activeCategory, reloadToken]);

  const filteredDestinations = destinations;
  const featuredDestination = destinations[0] || null;

  const matchingDestinations = useMemo(() => {
    return destinations.slice(0, 6);
  }, [destinations]);

  const dropdownItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const regionItems = QUICK_SUGGESTIONS.filter(
      (label) => !q || label.toLowerCase().includes(q)
    ).map((label) => ({ kind: 'query', value: label }));

    const destItems = matchingDestinations.map((dest) => ({
      kind: 'dest',
      value: dest.name,
      dest,
    }));
    return [...regionItems, ...destItems];
  }, [searchQuery, matchingDestinations]);

  const handleSelectDestination = (dest) => {
    navigate(dest.slug || `/destinations/${dest.id}`);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setActiveCategory('All Escapes');
    setActiveSuggestionIdx(-1);
  };

  const handleSearchKeyDown = (e) => {
    if (!dropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDropdownOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      setActiveSuggestionIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev < dropdownItems.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev > 0 ? prev - 1 : dropdownItems.length - 1
      );
    } else if (e.key === 'Enter' && dropdownOpen && activeSuggestionIdx >= 0) {
      e.preventDefault();
      const chosen = dropdownItems[activeSuggestionIdx];
      if (!chosen) return;
      if (chosen.kind === 'dest') {
        handleSelectDestination(chosen.dest);
      } else {
        setSearchQuery(chosen.value);
        setDropdownOpen(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#080E0B] text-[#F3F1E9] pt-24 sm:pt-28 pb-20 overflow-x-clip selection:bg-[#C8AD80]/30 selection:text-white">
      <Container className="relative z-10">
        {/* 1. Compact Editorial Hero */}
        <header className="max-w-3xl mx-auto text-center mb-10 sm:mb-12">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2.5 text-[10.5px] font-sans uppercase tracking-[0.28em] text-[#C8AD80] mb-4"
          >
            <span className="h-px w-5 bg-[#C8AD80]/60" />
            <span>Curated Expeditions &amp; Sanctuaries</span>
            <span className="h-px w-5 bg-[#C8AD80]/60" />
          </motion.div>

          <motion.h1
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="font-sans font-light text-4xl sm:text-5xl lg:text-[54px] text-[#F3F1E9] tracking-[-0.02em] leading-[1.12] mb-4"
          >
            Discover places{' '}
            <span className="font-atelier italic font-normal text-[#C8AD80] block sm:inline">
              beyond imagination.
            </span>
          </motion.h1>

          <motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            className="text-sm sm:text-base text-[#A4ADA4] font-light max-w-xl mx-auto leading-relaxed"
          >
            From the majestic Himalayas to serene coastal escapes, discover India&apos;s most
            extraordinary destinations.
          </motion.p>
        </header>

        {/* Route Search Context Banner when arriving from From → To search */}
        {routeFrom && routeToRaw && (
          <div className="max-w-4xl mx-auto mb-5 px-4 py-3 rounded-[6px] bg-[#101A14]/90 border border-[#C8AD80]/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#F3F1E9]">
              <span className="font-mono uppercase tracking-[0.18em] text-[#C8AD80]">
                Route Search
              </span>
              <span className="text-[#809587]">&bull;</span>
              <span className="font-medium">
                {routeFrom} &rarr; {routeToRaw}
              </span>
              {routeDate && (
                <span className="text-[#A4ADA4] font-mono">({routeDate})</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate(`/book?${searchParams.toString()}`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d8be92] text-[#0B120E] text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer"
            >
              <span>Book Route</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 2. Wide Destination Search Bar with Suggested Destinations Dropdown */}
        <motion.div
          ref={searchBoxRef}
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="max-w-4xl mx-auto mb-8 relative z-30"
        >
          <div className="relative flex items-center rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.22)] focus-within:border-[#C8AD80]/70 transition-colors p-1.5 shadow-xl">
            <Search className="w-4 h-4 text-[#809587] ml-3.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDropdownOpen(true);
                setActiveSuggestionIdx(-1);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search destinations, experiences, or regions..."
              aria-label="Search Indian destinations"
              className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#F3F1E9] placeholder-[#809587] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveSuggestionIdx(-1);
                }}
                aria-label="Clear search query"
                className="p-1.5 rounded-[4px] hover:bg-white/10 text-[#A4ADA4] hover:text-[#F3F1E9] transition-colors mr-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <div className="hidden sm:flex items-center gap-2 pl-3 pr-3 border-l border-[rgba(200,173,128,0.18)] text-xs text-[#A4ADA4] shrink-0 font-mono tabular-nums">
              <Compass className="w-3.5 h-3.5 text-[#C8AD80]" />
              <span>{filteredDestinations.length} Escapes</span>
            </div>
          </div>

          {/* Suggested Destinations Dropdown */}
          {dropdownOpen && dropdownItems.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.24)] shadow-2xl overflow-hidden z-40">
              <div className="px-4 py-2.5 border-b border-[rgba(200,173,128,0.14)] flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[#809587] mr-1">
                  Suggested Regions:
                </span>
                {dropdownItems
                  .filter((it) => it.kind === 'query')
                  .map((item) => {
                    const globalIdx = dropdownItems.indexOf(item);
                    const isActiveItem = activeSuggestionIdx === globalIdx;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setSearchQuery(item.value);
                          setDropdownOpen(false);
                        }}
                        className={`px-2.5 py-1 rounded-[4px] text-[11px] border transition-colors cursor-pointer ${
                          isActiveItem || searchQuery.toLowerCase() === item.value.toLowerCase()
                            ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-medium'
                            : 'bg-[#142019] text-[#A4ADA4] hover:text-[#F3F1E9] border-[rgba(200,173,128,0.18)]'
                        }`}
                      >
                        {item.value}
                      </button>
                    );
                  })}
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-[rgba(200,173,128,0.1)]">
                {matchingDestinations.map((dest) => {
                  const globalIdx = dropdownItems.findIndex(
                    (it) => it.kind === 'dest' && it.dest?.id === dest.id
                  );
                  const isActiveItem = activeSuggestionIdx === globalIdx;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        handleSelectDestination(dest);
                      }}
                      className={`w-full px-4 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                        isActiveItem ? 'bg-[#1a2b21]' : 'hover:bg-[#142019]'
                      }`}
                    >
                    <div className="flex items-center gap-3 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[#C8AD80] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-sm text-[#F3F1E9] font-medium">
                          {dest.name}
                        </span>
                        <span className="text-xs text-[#809587] ml-2">
                          {dest.region}
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-[#C8AD80] shrink-0">
                      <span>Explore</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>

        {/* 3. Experience Category Filters */}
        <DestinationCategories
          categories={allCategories}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
        />

        {/* 4. Visually Dominant Featured Campaign */}
        {!searchQuery && activeCategory === 'All Escapes' && featuredDestination && (
          <motion.section
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.25 }}
            className="mb-14"
            aria-label="Featured Destination"
          >
            <FeaturedDestination3D
              destination={featuredDestination}
              onExplore={handleSelectDestination}
            />
          </motion.section>
        )}

        {/* 5. Main Editorial Destination Gallery */}
        <section aria-label="Indian Destination Collection">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
            <div>
              <span className="text-[10.5px] font-sans uppercase tracking-[0.26em] text-[#C8AD80] font-medium">
                Curated Destination Collection
              </span>
              <h2 className="font-atelier text-3xl text-[#F3F1E9] font-normal mt-1">
                {activeCategory === 'All Escapes'
                  ? 'All Verified Destinations'
                  : activeCategory}
              </h2>
            </div>

            <span className="text-xs text-[#809587] font-mono tabular-nums">
              {filteredDestinations.length}{' '}
              {filteredDestinations.length === 1 ? 'Destination' : 'Destinations'}
            </span>
          </div>

          {isLoading ? (
            <DestinationGridSkeleton count={6} />
          ) : apiError ? (
            <div className="py-16 text-center rounded-[6px] bg-[#101A14] border border-red-400/30 p-8 my-6">
              <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-[#F3F1E9] mb-2">
                Unable to load destinations
              </h3>
              <p className="text-sm text-[#A4ADA4] max-w-md mx-auto mb-6">{apiError}</p>
              <button
                type="button"
                onClick={() => setReloadToken((t) => t + 1)}
                className="px-5 py-2.5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold tracking-[0.18em] uppercase transition-colors cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : filteredDestinations.length > 0 ? (
            <DestinationGrid
              destinations={filteredDestinations}
              onSelectDestination={handleSelectDestination}
            />
          ) : (
            <div className="py-16 text-center rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-8 my-6">
              <MapPin className="w-8 h-8 text-[#C8AD80] mx-auto mb-3 opacity-80" />
              <h3 className="text-lg font-medium text-[#F3F1E9] mb-2">
                No matching destinations found
              </h3>
              <p className="text-sm text-[#A4ADA4] max-w-md mx-auto mb-6">
                No destinations matched &ldquo;{searchQuery}&rdquo; in {activeCategory}.
              </p>
              <button
                type="button"
                onClick={handleClearSearch}
                className="px-5 py-2.5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold tracking-[0.18em] uppercase transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}
        </section>

        {/* 6. Closing Route CTA */}
        <DestinationCTA />
      </Container>
    </div>
  );
}
