import React, { useState } from 'react';
import { motion } from 'framer-motion';
import BackgroundVideo from '../components/home/BackgroundVideo';
import HeroSection from '../components/home/HeroSection';
import JourneySearch from '../components/home/JourneySearch';
import DestinationSection from '../components/home/DestinationSection';
import Globe3DSection from '../components/3d/Globe3DSection';
import AIConciergePreview from '../components/home/AIConciergePreview';
import FeaturesSection from '../components/home/FeaturesSection';
import CTASection from '../components/home/CTASection';
import Container from '../components/ui/Container';

export default function HomePage() {
  const [selectedDest, setSelectedDest] = useState('');

  const handleSelectDestination = (dest) => {
    setSelectedDest(dest.title || dest);
    const el = document.getElementById('search-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Reusable scroll animation settings
  const sectionVariants = {
    hidden: { opacity: 0, y: 36 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] }
    }
  };

  return (
    <main className="relative w-full bg-[#0B100D] overflow-x-hidden min-h-screen">
      {/* 0. Full-bleed Living Background Video Layer (Fixed behind the Landing Page with Cursor Parallax) */}
      <BackgroundVideo 
        fixed={true} 
        videoSrc="/videos/video_1.mp4" 
        poster="https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90"
      />

      {/* 1. Cinematic Clean Hero Section Directly Over Video (No Dark Box) */}
      <div className="relative z-10">
        <HeroSection onSearchSelect={handleSelectDestination} />
      </div>

      {/* 2. Precision Multimodal Search Section with Seamless Soft Transition (No Hard Seam) */}
      <section 
        id="search-section" 
        className="py-16 sm:py-24 relative z-10 bg-gradient-to-b from-transparent via-[#0B100D]/80 to-[#0B100D]/95 backdrop-blur-md"
      >
        <Container>
          <motion.div 
            className="max-w-5xl mx-auto"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            variants={sectionVariants}
          >
            <div className="text-center mb-8">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#91B39A]">
                TravelIQ Multimodal Engine
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white mt-1">
                Plan Your Synchronized Journey
              </h2>
            </div>
            <JourneySearch initialDestination={selectedDest} />
          </motion.div>
        </Container>
      </section>

      {/* 3. Curated Destinations with 3D Spring-Physics Perspective Tilt Cards */}
      <motion.div 
        id="destinations-section"
        className="relative z-10 bg-[#0B100D]/90 backdrop-blur-md"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        variants={sectionVariants}
      >
        <DestinationSection onSelectDestination={handleSelectDestination} />
      </motion.div>

      {/* 4. Interactive 3D Multimodal Globe Section with Live Transit Telemetry */}
      <motion.div 
        className="relative z-10 bg-[#0B100D]/92 backdrop-blur-md"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        variants={sectionVariants}
      >
        <Globe3DSection />
      </motion.div>

      {/* 5. TravelIQ AI Concierge Interactive Chat Preview */}
      <motion.div 
        className="relative z-10 bg-[#0B100D]/90 backdrop-blur-md"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        variants={sectionVariants}
      >
        <AIConciergePreview />
      </motion.div>

      {/* 6. Core Platform Architecture Capabilities */}
      <motion.div 
        className="relative z-10 bg-[#0B100D]/92 backdrop-blur-md"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        variants={sectionVariants}
      >
        <FeaturesSection />
      </motion.div>

      {/* 7. Closing Call to Action Section */}
      <motion.div 
        className="relative z-10 bg-[#0B100D]/95 backdrop-blur-md"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        variants={sectionVariants}
      >
        <CTASection />
      </motion.div>
    </main>
  );
}
