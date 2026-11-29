import React, { useState } from 'react';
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

  return (
    <main className="relative w-full bg-[#0B100D] overflow-x-hidden min-h-screen">
      {/* 0. Full-bleed Living Background Video Layer (Fixed behind the Landing Page) */}
      <BackgroundVideo 
        fixed={true} 
        videoSrc="/videos/video_1.mp4" 
        poster="https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90"
      />

      {/* 1. Luminous 3D Alpine Hero Floating Frame (Yosemite Reference) */}
      <div className="relative z-10">
        <HeroSection onSearchSelect={handleSelectDestination} />
      </div>

      {/* 2. Precision Multimodal Search Section */}
      <section id="search-section" className="py-12 sm:py-16 bg-[#0B100D]/92 backdrop-blur-md relative z-10 border-t border-white/10">
        <Container>
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-8">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#91B39A]">
                TravelIQ Multimodal Engine
              </span>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white mt-1">
                Plan Your Synchronized Journey
              </h2>
            </div>
            <JourneySearch initialDestination={selectedDest} />
          </div>
        </Container>
      </section>

      {/* 3. Curated Destinations with 3D Spring-Physics Perspective Tilt Cards */}
      <div className="relative z-10 bg-[#0B100D]/85 backdrop-blur-md">
        <DestinationSection onSelectDestination={handleSelectDestination} />
      </div>

      {/* 4. Interactive 3D Multimodal Globe Section with Live Transit Telemetry */}
      <div className="relative z-10 bg-[#0B100D]/90 backdrop-blur-md">
        <Globe3DSection />
      </div>

      {/* 5. TravelIQ AI Concierge Interactive Chat Preview */}
      <div className="relative z-10 bg-[#0B100D]/85 backdrop-blur-md">
        <AIConciergePreview />
      </div>

      {/* 6. Core Platform Architecture Capabilities */}
      <div className="relative z-10 bg-[#0B100D]/90 backdrop-blur-md">
        <FeaturesSection />
      </div>

      {/* 7. Closing Call to Action Section */}
      <div className="relative z-10 bg-[#0B100D]/95 backdrop-blur-md">
        <CTASection />
      </div>
    </main>
  );
}
