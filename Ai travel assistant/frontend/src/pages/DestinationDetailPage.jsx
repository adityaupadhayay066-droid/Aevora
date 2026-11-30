import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, MapPin, Compass, Train, Clock, 
  Calendar, Mountain, ArrowUpRight, Check, 
  Bookmark, Sparkles, Navigation, ShieldCheck, Sun
} from 'lucide-react';
import Container from '../components/ui/Container';
import GlassCard from '../components/ui/GlassCard';
import { featuredDestination, destinationsCollection } from '../data/destinationsData';

export default function DestinationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(false);

  // Combine featured destination with collection to locate by id or slug
  const allDestinations = [
    featuredDestination,
    ...destinationsCollection
  ];

  const destination = allDestinations.find(
    (d) => d.id === id || d.slug === `/destinations/${id}`
  );

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);

  if (!destination) {
    return (
      <div className="min-h-[80vh] pt-32 pb-20 flex items-center justify-center bg-[#0B100D] text-white">
        <Container>
          <div className="max-w-lg mx-auto text-center">
            <Compass className="w-12 h-12 text-[#C4A77D] mx-auto mb-4 opacity-80" />
            <h1 className="text-3xl font-light text-white mb-3">Destination Not Found</h1>
            <p className="text-sm text-[#A6B1A7] mb-8">
              The sanctuary you're looking for does not exist or has been relocated.
            </p>
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#315B40] text-white font-medium hover:bg-[#3d6d4f] transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to All Destinations</span>
            </Link>
          </div>
        </Container>
      </div>
    );
  }

  // Related destinations (excluding current)
  const relatedDestinations = destinationsCollection
    .filter((d) => d.id !== destination.id)
    .slice(0, 3);

  const routeStops = destination.routeStops || [
    { name: destination.startingStation || 'Regional Gateway', elevation: 'Sea Level', role: 'Transit Feeder' },
    { name: destination.name, elevation: destination.elevation || 'Destination', role: 'Final Sanctuary' }
  ];

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F1F3ED] pt-24 pb-28 selection:bg-[#315B40] selection:text-white">
      {/* 1. Cinematic Hero Section */}
      <section className="relative min-h-[70vh] lg:min-h-[80vh] flex items-end pb-16 overflow-hidden">
        {/* Full-Bleed Scenic Background Image */}
        <div 
          className="absolute inset-0 bg-cover bg-center scale-105 transition-transform duration-1000"
          style={{ backgroundImage: `url('${destination.image}')` }}
        />

        {/* Ambient Dark Overlays & Gradients for Crisp Readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-[#0B100D]/65 to-black/35" />
        <div className="absolute inset-0 bg-radial-vignette opacity-80 pointer-events-none" />

        <Container className="relative z-10 w-full">
          {/* Back Navigation Breadcrumb */}
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-8"
          >
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#A6B1A7] hover:text-white bg-[#111A14]/75 px-3.5 py-1.5 rounded-full border border-white/10 backdrop-blur-md transition-all group"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
              <span>Back to Curated Destinations</span>
            </Link>
          </motion.div>

          <div className="max-w-4xl">
            {/* Meta Tags Row */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="flex flex-wrap items-center gap-3 mb-4"
            >
              <span className="px-3.5 py-1 rounded-full bg-[#315B40]/70 border border-[#91B39A]/30 text-xs text-[#91B39A] font-medium backdrop-blur-md">
                {destination.country}
              </span>
              <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#C4A77D] font-semibold">
                {destination.editorialTag || 'Natural Sanctuary'}
              </span>
            </motion.div>

            {/* Destination Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="font-editorial italic text-5xl sm:text-7xl lg:text-8xl text-white tracking-tight leading-[1.05] drop-shadow-2xl mb-4"
            >
              {destination.name}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="text-base sm:text-xl text-[#D4DDD6] font-light max-w-2xl leading-relaxed drop-shadow mb-8"
            >
              {destination.description}
            </motion.p>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.4 }}
              className="flex flex-wrap items-center gap-4"
            >
              <Link
                to={`/?destination=${encodeURIComponent(destination.name)}#search-section`}
                className="btn-forest px-8 py-3.5 text-sm sm:text-base font-semibold rounded-xl flex items-center gap-2.5 shadow-[0_8px_24px_rgba(49,91,64,0.45)] hover:shadow-[0_12px_32px_rgba(49,91,64,0.6)] transition-all cursor-pointer group"
              >
                <span>Plan Your Journey</span>
                <Navigation className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>

              <button
                type="button"
                onClick={() => setIsSaved(!isSaved)}
                className={`px-5 py-3.5 text-sm font-medium rounded-xl border backdrop-blur-md transition-all flex items-center gap-2 cursor-pointer ${
                  isSaved
                    ? 'bg-[#315B40] text-white border-[#91B39A]'
                    : 'bg-[#111A14]/75 text-white/90 hover:text-white border-white/15 hover:bg-[#111A14]'
                }`}
              >
                {isSaved ? <Check className="w-4 h-4 text-[#91B39A]" /> : <Bookmark className="w-4 h-4 text-[#C4A77D]" />}
                <span>{isSaved ? 'Saved to Wishlist' : 'Bookmark Destination'}</span>
              </button>
            </motion.div>
          </div>
        </Container>
      </section>

      {/* 2. Key Specs & Transit Intelligence Strip */}
      <section className="relative z-20 -mt-6">
        <Container>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-5 sm:p-6 rounded-2xl bg-[#142018]/90 border border-white/10 backdrop-blur-xl shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Mountain className="w-5 h-5 text-[#C4A77D]" />
              </div>
              <div>
                <span className="block text-[11px] font-mono uppercase tracking-wider text-[#8F9E93]">Elevation</span>
                <span className="text-sm sm:text-base font-medium text-white">{destination.elevation}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Sun className="w-5 h-5 text-[#C4A77D]" />
              </div>
              <div>
                <span className="block text-[11px] font-mono uppercase tracking-wider text-[#8F9E93]">Climate</span>
                <span className="text-sm sm:text-base font-medium text-white">{destination.weather || 'Temperate'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5 text-[#C4A77D]" />
              </div>
              <div>
                <span className="block text-[11px] font-mono uppercase tracking-wider text-[#8F9E93]">Optimal Season</span>
                <span className="text-sm sm:text-base font-medium text-white">{destination.bestSeason}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-[#C4A77D]" />
              </div>
              <div>
                <span className="block text-[11px] font-mono uppercase tracking-wider text-[#8F9E93]">Transit Time</span>
                <span className="text-sm sm:text-base font-medium text-white">{destination.duration || '~4h - 6h'}</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 3. Deep Expedition Details & Interactive Route Schematic */}
      <section className="py-20 relative">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left 7 Columns: Route Schematic & Mission */}
            <div className="lg:col-span-7 space-y-8">
              {/* Multimodal Transit Gateway Card */}
              <div className="rounded-3xl bg-[#111A14]/80 border border-white/10 p-6 sm:p-8 backdrop-blur-md">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <Train className="w-5 h-5 text-[#91B39A]" />
                    <h2 className="text-lg font-medium text-white">Transit Corridor Routing</h2>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/5 text-[11px] text-[#8F9E93] border border-white/10">
                    Verified Timetable
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-[#0B100D]/80 border border-white/10 mb-8">
                  <span className="text-[11px] font-mono uppercase tracking-widest text-[#C4A77D] block mb-1">
                    Gateway & Arterial Link
                  </span>
                  <p className="text-sm text-[#D4DDD6] font-medium leading-relaxed">
                    {destination.transitGateway}
                  </p>
                </div>

                {/* Visual Route Stops Diagram (Cockpit Style) */}
                <div className="relative py-4 px-2 sm:px-6">
                  <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-0.5 border-t-2 border-dashed border-[#91B39A]/40 z-0 hidden sm:block" />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 relative z-10">
                    {routeStops.map((stop, idx) => (
                      <div key={idx} className="flex sm:flex-col items-center text-left sm:text-center gap-4 sm:gap-2">
                        <div className="w-8 h-8 rounded-full bg-[#1A3323] border-2 border-[#91B39A] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-[0_0_12px_rgba(145,179,154,0.3)]">
                          {idx + 1}
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-white">{stop.name}</h4>
                          <span className="text-xs text-[#C4A77D] block font-mono">{stop.elevation}</span>
                          <span className="text-[11px] text-[#8F9E93]">{stop.role}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Mission & Vision Telemetry */}
                {(destination.mission || destination.vision) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8 pt-8 border-t border-white/10">
                    {destination.mission && (
                      <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-[#91B39A] font-bold block mb-1">
                          Mission Strategy
                        </span>
                        <p className="text-xs text-[#A6B1A7] leading-relaxed">
                          {destination.mission}
                        </p>
                      </div>
                    )}
                    {destination.vision && (
                      <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-[#C4A77D] font-bold block mb-1">
                          Vision Telemetry
                        </span>
                        <p className="text-xs text-[#A6B1A7] leading-relaxed">
                          {destination.vision}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right 5 Columns: Highlights & Booking Card */}
            <div className="lg:col-span-5 space-y-6">
              {/* Highlights Card */}
              <div className="rounded-3xl bg-[#111A14]/80 border border-white/10 p-6 sm:p-8 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-6">
                  <Sparkles className="w-5 h-5 text-[#C4A77D]" />
                  <h3 className="text-lg font-medium text-white">Curated Highlights</h3>
                </div>

                <div className="space-y-4">
                  {destination.highlights?.map((highlight, idx) => (
                    <div key={idx} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/5 hover:border-white/15 transition-all">
                      <div className="w-6 h-6 rounded-full bg-[#315B40]/60 border border-[#91B39A]/40 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5 text-[#91B39A]" />
                      </div>
                      <span className="text-sm text-[#F1F3ED] font-light leading-relaxed">
                        {highlight}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-8 pt-6 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs text-[#8F9E93] mb-4">
                    <span>Verified Departure Station</span>
                    <span className="font-mono text-[#D4DDD6]">{destination.startingStation}</span>
                  </div>

                  <Link
                    to={`/?destination=${encodeURIComponent(destination.name)}#search-section`}
                    className="w-full py-3.5 rounded-xl bg-[#315B40] hover:bg-[#3d6d4f] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-lg"
                  >
                    <span>Check Real-Time Seat Availability</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 4. Related Sanctuaries */}
      {relatedDestinations.length > 0 && (
        <section className="py-16 border-t border-white/10">
          <Container>
            <div className="flex items-baseline justify-between mb-8">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C4A77D] font-semibold">
                  Continue Exploring
                </span>
                <h3 className="text-2xl font-light text-white mt-1">Nearby & Related Sanctuaries</h3>
              </div>

              <Link
                to="/destinations"
                className="text-xs font-semibold text-[#91B39A] hover:text-white flex items-center gap-1 transition-colors"
              >
                <span>View All</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {relatedDestinations.map((rel) => (
                <Link
                  key={rel.id}
                  to={rel.slug}
                  className="group relative rounded-2xl overflow-hidden bg-[#17221A] border border-white/10 hover:border-[#91B39A]/40 p-6 flex flex-col justify-end min-h-[300px] transition-all"
                >
                  <div 
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                    style={{ backgroundImage: `url('${rel.image}')` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-[#0B100D]/60 to-transparent" />
                  <div className="relative z-10">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#C4A77D] font-semibold mb-1 block">
                      {rel.editorialTag}
                    </span>
                    <h4 className="font-editorial italic text-2xl text-white group-hover:text-[#91B39A] transition-colors mb-1">
                      {rel.name}
                    </h4>
                    <p className="text-xs text-[#A6B1A7] line-clamp-1">
                      {rel.country} • {rel.elevation}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}
    </div>
  );
}
