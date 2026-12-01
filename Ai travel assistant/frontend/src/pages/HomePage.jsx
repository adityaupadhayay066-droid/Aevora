import React, { useState, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import BackgroundImage from '../components/home/BackgroundImage';
import HeroSection from '../components/home/HeroSection';
import JourneySearch from '../components/home/JourneySearch';
import DestinationSection from '../components/home/DestinationSection';
import Globe3DSection from '../components/3d/Globe3DSection';
import AIConciergePreview from '../components/home/AIConciergePreview';
import FeaturesSection from '../components/home/FeaturesSection';
import CTASection from '../components/home/CTASection';
import Container from '../components/ui/Container';

export default function HomePage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [selectedSource, setSelectedSource] = useState(() => searchParams.get('from') || '');
  const [selectedDest, setSelectedDest] = useState(
    () => searchParams.get('destination') || searchParams.get('to') || ''
  );

  useEffect(() => {
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('destination') || searchParams.get('to');
    if (fromParam) setSelectedSource(fromParam);
    if (toParam) setSelectedDest(toParam);

    if (location.hash === '#search-section' || fromParam || toParam) {
      setTimeout(() => {
        const el = document.getElementById('search-section');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [searchParams, location.hash]);

  const handleSelectDestination = (dest) => {
    setSelectedDest(dest?.name || dest?.title || (typeof dest === 'string' ? dest : ''));
    const el = document.getElementById('search-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Reusable scroll animation settings
  const sectionVariants = {
    hidden: { opacity: 0, y: 28 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <main className="relative w-full bg-[#0B100D] overflow-x-hidden min-h-screen">
      {/* 0. Full-bleed Animated Background Image Layer (Fixed behind the Landing Page, moves with cursor) */}
      <BackgroundImage
        fixed={true}
        imageSrc="https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90"
        alt="Alpine mountain valley and pine forest backdrop"
      />

      {/* 1. Cinematic Clean Hero Section Directly Over Background (No Dark Box) */}
      <div className="relative z-10">
        <HeroSection onSearchSelect={handleSelectDestination} />
      </div>

      {/* 2. Precision Multimodal Search Section with Seamless Gradient Transition (No Blur Seam) */}
      <section
        id="search-section"
        className="pt-16 pb-20 sm:pt-24 sm:pb-28 relative z-10 bg-gradient-to-b from-transparent via-[#0B100D]/80 to-[#0B100D]"
      >
        <Container>
          <motion.div
            className="max-w-6xl mx-auto"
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
            <JourneySearch
              initialSource={selectedSource}
              initialDestination={selectedDest}
            />
          </motion.div>
        </Container>
      </section>

      {/* Solid #0B100D Lower Surface prevents fixed backdrop peeking between animated sections */}
      <div className="relative z-10 bg-[#0B100D]">
        {/* 3. Curated Destinations with 3D Spring-Physics Perspective Tilt Cards */}
        <motion.div
          id="destinations-section"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.08 }}
          variants={sectionVariants}
        >
          <DestinationSection onSelectDestination={handleSelectDestination} />
        </motion.div>

        {/* 4. Interactive 3D Multimodal Globe Section with Live Transit Telemetry */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={sectionVariants}
        >
          <Globe3DSection />
        </motion.div>

        {/* 5. TravelIQ AI Concierge Interactive Chat Preview */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={sectionVariants}
        >
          <AIConciergePreview />
        </motion.div>

        {/* 6. Core Platform Architecture Capabilities */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={sectionVariants}
        >
          <FeaturesSection />
        </motion.div>

        {/* 7. Closing Call to Action Section */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          variants={sectionVariants}
        >
          <CTASection />
        </motion.div>
      </div>
    </main>
  );
}
