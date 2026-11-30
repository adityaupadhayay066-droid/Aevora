import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Compass, MapPin, Train, Plane, Bus, Sparkles, 
  ArrowRight, ShieldCheck, Clock, Navigation 
} from 'lucide-react';
import Container from '../components/ui/Container';
import InteractiveRouteCard, { verifiedCorridors } from '../components/home/InteractiveRouteCard';

export default function ExplorePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCorridor = searchParams.get('corridor') || 'delhi-shimla';
  const [selectedCorridor, setSelectedCorridor] = useState(initialCorridor);

  const handleSelectRoute = (corridor) => {
    navigate(`/?from=${encodeURIComponent(corridor.origin.city)}&to=${encodeURIComponent(corridor.destination.city)}#search-section`);
  };

  return (
    <div className="min-h-screen bg-[#0B100D] text-[#F1F3ED] pt-28 pb-24 overflow-x-hidden selection:bg-[#315B40] selection:text-white">
      {/* Background Ambience Layer */}
      <div className="fixed inset-0 pointer-events-none opacity-20 -z-10">
        <div className="absolute top-10 left-1/3 w-[600px] h-[600px] rounded-full bg-[#1A3323] blur-[150px]" />
        <div className="absolute top-1/2 right-10 w-[500px] h-[500px] rounded-full bg-[#17221A] blur-[130px]" />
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
            <span>Multimodal Transit Corridors</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="text-4xl sm:text-6xl font-light text-[#F1F3ED] tracking-tight leading-[1.1] mb-6"
          >
            Synchronized routes{' '}
            <span className="font-editorial italic text-[#C4A77D] block sm:inline">
              without friction.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="text-base sm:text-lg text-[#A6B1A7] font-light max-w-2xl mx-auto leading-relaxed"
          >
            Explore live railway networks, alpine mountain tracks, and coastal corridors verified with real timetable schedules.
          </motion.p>
        </div>

        {/* Interactive Route Card & Visual Map */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="max-w-5xl mx-auto mb-16"
        >
          <InteractiveRouteCard
            activeId={selectedCorridor}
            onSelectRoute={handleSelectRoute}
          />
        </motion.div>

        {/* Corridor Quick Cards */}
        <div className="max-w-5xl mx-auto">
          <div className="flex items-baseline justify-between mb-6">
            <h3 className="text-xl font-light text-white">Verified Corridor Network</h3>
            <span className="text-xs text-[#8F9E93]">3 Active Corridors Available</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {verifiedCorridors.map((corridor) => (
              <div
                key={corridor.id}
                onClick={() => setSelectedCorridor(corridor.id)}
                className={`p-6 rounded-2xl border transition-all cursor-pointer backdrop-blur-md ${
                  selectedCorridor === corridor.id
                    ? 'bg-[#17221A] border-[#91B39A] shadow-[0_0_20px_rgba(49,91,64,0.4)]'
                    : 'bg-[#111A14]/70 border-white/10 hover:border-white/25 hover:bg-[#111A14]'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#C4A77D] font-bold">
                    {corridor.badge}
                  </span>
                  <span className="text-xs text-[#8F9E93]">{corridor.duration}</span>
                </div>

                <h4 className="text-base font-semibold text-white mb-2 leading-snug">
                  {corridor.name}
                </h4>

                <div className="flex items-center gap-2 text-xs text-[#A6B1A7] mb-5">
                  <span>{corridor.origin.city}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#91B39A]" />
                  <span>{corridor.destination.city}</span>
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-xs text-[#8F9E93] font-mono">{corridor.distance}</span>
                  <Link
                    to={`/?from=${encodeURIComponent(corridor.origin.city)}&to=${encodeURIComponent(corridor.destination.city)}#search-section`}
                    className="text-xs font-semibold text-[#91B39A] hover:text-white flex items-center gap-1 transition-colors"
                  >
                    <span>Plan Route</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
