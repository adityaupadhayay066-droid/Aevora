import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Search, X, Compass, Sparkles, Filter, 
  MapPin, SlidersHorizontal, ArrowRight 
} from 'lucide-react';
import Container from '../components/ui/Container';
import FeaturedDestination3D from '../components/destination/FeaturedDestination3D';
import DestinationCategories from '../components/destination/DestinationCategories';
import DestinationGrid from '../components/destination/DestinationGrid';
import DestinationCTA from '../components/destination/DestinationCTA';
import { 
  destinationCategories, 
  featuredDestination, 
  destinationsCollection 
} from '../data/destinationsData';

export default function DestinationsPage() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState('All Escapes');
  const [searchQuery, setSearchQuery] = useState('');

  // Combine featured destination with collection if searching across all
  const allDestinations = useMemo(() => {
    return [
      ...destinationsCollection,
      {
        id: featuredDestination.id,
        name: featuredDestination.name,
        country: featuredDestination.country,
        region: 'Sierra Nevada, California',
        categories: ['Mountain Escapes', 'Forest Adventures'],
        editorialTag: 'Granite Monolith Valley',
        description: featuredDestination.description,
        image: featuredDestination.image,
        slug: featuredDestination.slug,
        gridSpan: 'large',
        elevation: featuredDestination.elevation,
        bestSeason: featuredDestination.bestSeason,
        transitGateway: featuredDestination.transitGateway,
        startingStation: featuredDestination.startingStation,
        highlights: featuredDestination.highlights,
      }
    ];
  }, []);

  // Filtered collection based on active category and search query
  const filteredDestinations = useMemo(() => {
    return destinationsCollection.filter((item) => {
      // Category match
      const matchesCategory =
        activeCategory === 'All Escapes' ||
        (item.categories && item.categories.includes(activeCategory));

      // Query match across name, country, region, and tags
      const query = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.country.toLowerCase().includes(query) ||
        (item.region && item.region.toLowerCase().includes(query)) ||
        (item.editorialTag && item.editorialTag.toLowerCase().includes(query));

      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, searchQuery]);

  const handleSelectDestination = (dest) => {
    navigate(dest.slug || `/destinations/${dest.id}`);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setActiveCategory('All Escapes');
  };

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F1F3ED] pt-28 pb-24 overflow-x-hidden selection:bg-[#315B40] selection:text-white">
      {/* Background Ambience Layer */}
      <div className="fixed inset-0 pointer-events-none opacity-20 -z-10">
        <div className="absolute -top-40 left-1/4 w-[600px] h-[600px] rounded-full bg-[#1A3323] blur-[140px]" />
        <div className="absolute top-1/2 -right-40 w-[500px] h-[500px] rounded-full bg-[#17221A] blur-[120px]" />
      </div>

      <Container className="relative z-10">
        {/* Page Header */}
        <div className="max-w-4xl mx-auto text-center mb-12 sm:mb-16">
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#17221A]/80 border border-white/10 text-xs font-semibold uppercase tracking-wider text-[#91B39A] mb-5 backdrop-blur-md"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Curated Expeditions & Sanctuaries</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="text-4xl sm:text-6xl font-light text-[#F1F3ED] tracking-tight leading-[1.1] mb-6"
          >
            Discover places{' '}
            <span className="font-editorial italic text-[#C4A77D] block sm:inline">
              beyond imagination.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="text-base sm:text-lg text-[#A6B1A7] font-light max-w-2xl mx-auto leading-relaxed"
          >
            Explore secluded mountain retreats, coastal cliff trails, ancient biosphere reserves, 
            and heritage sanctuaries verified with multi-modal transit corridors.
          </motion.p>
        </div>

        {/* Search & Filter Control Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="max-w-4xl mx-auto mb-10"
        >
          <div className="relative flex items-center rounded-2xl bg-[#111A14]/90 border border-white/15 p-2 backdrop-blur-xl shadow-2xl focus-within:border-[#91B39A]/60 transition-colors">
            <Search className="w-5 h-5 text-[#8F9E93] ml-3 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by destination, country, or region (e.g., Shimla, Swiss Alps, Bali)..."
              className="w-full bg-transparent px-4 py-2.5 text-sm sm:text-base text-white placeholder-[#68776B] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1.5 rounded-full hover:bg-white/10 text-[#8F9E93] hover:text-white transition-colors mr-2 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <div className="hidden sm:flex items-center gap-2 pl-3 pr-2 border-l border-white/10 text-xs text-[#8F9E93] shrink-0">
              <Compass className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span>{filteredDestinations.length} Escapes</span>
            </div>
          </div>
        </motion.div>

        {/* Category Filter Pills */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.35 }}
          className="mb-14"
        >
          <DestinationCategories
            categories={destinationCategories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
          />
        </motion.div>

        {/* Featured 3D Showcase (Visible when no specific text search query is entered) */}
        {!searchQuery && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mb-20"
          >
            <FeaturedDestination3D
              destination={featuredDestination}
              onExplore={handleSelectDestination}
            />
          </motion.div>
        )}

        {/* Section Heading for Destination Grid */}
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-8">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C4A77D] font-semibold">
              Editorial Collection
            </span>
            <h2 className="text-2xl sm:text-3xl font-light text-white tracking-tight mt-1">
              {activeCategory === 'All Escapes' ? 'All Verified Sanctuaries' : activeCategory}
            </h2>
          </div>

          <span className="text-xs text-[#8F9E93]">
            {filteredDestinations.length} {filteredDestinations.length === 1 ? 'Destination' : 'Destinations'} available
          </span>
        </div>

        {/* Asymmetric Destination Grid */}
        {filteredDestinations.length > 0 ? (
          <DestinationGrid
            destinations={filteredDestinations}
            onSelectDestination={handleSelectDestination}
          />
        ) : (
          <div className="py-20 text-center rounded-3xl bg-[#111A14]/40 border border-white/10 p-8 my-8">
            <MapPin className="w-10 h-10 text-[#C4A77D] mx-auto mb-4 opacity-75" />
            <h3 className="text-lg font-medium text-white mb-2">No matching destinations found</h3>
            <p className="text-sm text-[#A6B1A7] max-w-md mx-auto mb-6">
              We couldn't find any destinations matching "{searchQuery}". Try searching for another region or clear your filter.
            </p>
            <button
              type="button"
              onClick={handleClearSearch}
              className="px-6 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3d6d4f] text-white text-xs font-semibold tracking-wider uppercase transition-colors"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Closing Journey CTA Section */}
        <div className="mt-28">
          <DestinationCTA />
        </div>
      </Container>
    </div>
  );
}
