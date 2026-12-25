import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import BackgroundImage from '../components/home/BackgroundImage';
import HeroSection from '../components/home/HeroSection';
import Container from '../components/ui/Container';
import { SkeletonBlock } from '../components/ui/Skeleton';
import { useInViewport } from '../hooks/useInViewport';

const EditorialDestinationsSection = lazy(() => import('../components/home/EditorialDestinationsSection'));
const AIConciergePreview = lazy(() => import('../components/home/AIConciergePreview'));
const SignatureExperiencesSection = lazy(() => import('../components/home/SignatureExperiencesSection'));
const HowAveoraWorksSection = lazy(() => import('../components/home/HowAveoraWorksSection'));
const JourneySearch = lazy(() => import('../components/home/JourneySearch'));
const TravelStoriesSection = lazy(() => import('../components/home/TravelStoriesSection'));
const NewsletterSection = lazy(() => import('../components/home/NewsletterSection'));
const LandingAIChatWidget = lazy(() => import('../components/home/LandingAIChatWidget'));
const Globe3DSection = lazy(() => import('../components/3d/Globe3DSection'));

function DeferredGlobeSection() {
  const hostRef = useRef(null);
  const inView = useInViewport(hostRef, '500px');
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (inView && !activated) {
      setActivated(true);
    }
  }, [inView, activated]);

  return (
    <div ref={hostRef} className="min-h-[680px] bg-[#0E1611]">
      {activated && (
        <Suspense
          fallback={
            <div className="min-h-[680px] flex items-center justify-center bg-[#0E1611] px-6">
              <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <SkeletonBlock className="h-3 w-32" />
                  <SkeletonBlock className="h-10 w-3/4" />
                  <SkeletonBlock className="h-4 w-full" />
                  <SkeletonBlock className="h-4 w-5/6" />
                </div>
                <div className="lg:col-span-7 flex justify-center">
                  <SkeletonBlock className="h-[360px] w-[360px] rounded-full" />
                </div>
              </div>
            </div>
          }
        >
          <Globe3DSection />
        </Suspense>
      )}
    </div>
  );
}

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

    if (
      location.hash === '#planner-section' ||
      location.hash === '#search-section' ||
      fromParam ||
      toParam
    ) {
      window.setTimeout(() => {
        const el =
          document.getElementById('planner-section') ||
          document.getElementById('search-section');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [searchParams, location.hash]);

  const handleSelectDestination = (dest) => {
    const nextDest = dest?.name || dest?.title || (typeof dest === 'string' ? dest : '');
    if (nextDest) setSelectedDest(nextDest);
    const el =
      document.getElementById('planner-section') ||
      document.getElementById('search-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
    },
  };

  return (
    <main id="top" className="relative w-full bg-[#05080D] overflow-x-clip min-h-screen">
      {/* 0. Full-Bleed Starry Milky Way Mountain-Lake Hero Backdrop */}
      <BackgroundImage
        fixed={true}
        imageSrc="/images/hero-starry-lake.jpg"
        alt="Milky Way starry night over serene icy mountain lake"
      />

      {/* 1. Full-Screen Cinematic Hero (100vh) */}
      <div className="relative z-10">
        <HeroSection />
      </div>

      {/* Seamless Dark Abyssal Transition into Editorial Chapters */}
      <div className="relative z-10 bg-gradient-to-b from-transparent via-[#05080D]/88 to-[#05080D]">
        {/* 2. Indian Destination Collection ("The World Is Yours To Discover") */}
        <Suspense fallback={<div className="min-h-[420px]" />}>
          <EditorialDestinationsSection />
        </Suspense>
      </div>

      <div className="relative z-10 bg-[#05080D]">
        {/* 3. Interactive AI Travel Assistant ("Your Next Journey Starts With a Conversation.") */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.08 }}
          variants={sectionVariants}
        >
          <Suspense fallback={<div className="min-h-[320px]" />}>
            <AIConciergePreview onPickDestination={handleSelectDestination} />
          </Suspense>
        </motion.div>

        {/* 4. Signature Experiences ("Experience More Than Just a Destination.") */}
        <Suspense fallback={null}>
          <SignatureExperiencesSection />
        </Suspense>

        {/* 5. How Aveora Works (Discover -> Plan -> Experience) */}
        <Suspense fallback={null}>
          <HowAveoraWorksSection />
        </Suspense>

        {/* 6. Personalized Trip Planner ("Create My Journey") */}
        <section
          id="planner-section"
          className="py-24 sm:py-36 bg-[#0B111A] border-t border-white/[0.12]"
        >
          <div id="search-section" />
          <Container>
            <motion.div
              className="max-w-6xl mx-auto"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.1 }}
              variants={sectionVariants}
            >
              <div className="max-w-2xl mb-12">
                <div className="inline-flex items-center gap-3 mb-4">
                  <span className="h-px w-6 bg-[#C7AD85]" />
                  <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C7AD85]">
                    AI Travel Guide
                  </span>
                </div>
                <h2 className="font-atelier font-normal text-4xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
                  Plan Your <span className="italic text-[#C7AD85]">Next Destination.</span>
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#B8BEC7] font-light">
                  Enter your departure city, destination, and travel dates to discover attractions, activities, and a personalized itinerary.
                </p>
              </div>
              <Suspense fallback={<div className="min-h-[240px]" />}>
                <JourneySearch
                  initialSource={selectedSource}
                  initialDestination={selectedDest}
                />
              </Suspense>
            </motion.div>
          </Container>
        </section>

        {/* 6. Interactive 3D Planetary Transit Grid (Lazy-loaded near viewport) */}
        <DeferredGlobeSection />

        {/* 8. Travel Stories ("Stories From Around the World.") */}
        <Suspense fallback={null}>
          <TravelStoriesSection />
        </Suspense>

        {/* 9. Newsletter / Travel Updates */}
        <Suspense fallback={null}>
          <NewsletterSection />
        </Suspense>
      </div>

      {/* Floating Landing Page AI Assistant Chat */}
      <Suspense fallback={null}>
        <LandingAIChatWidget />
      </Suspense>
    </main>
  );
}
