import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const EXPERIENCES = [
  {
    id: 'mountain-escapes',
    number: '01',
    title: 'Mountain Escapes',
    subtitle: 'High-Altitude Silence & UNESCO Ridge Rails',
    description:
      'Traverse snow-dusted cedar passes, cliffside temples, and glacial valleys where dawn light breaks first over stone peaks.',
    image:
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85',
    to: '/explore',
  },
  {
    id: 'cultural-journeys',
    number: '02',
    title: 'Cultural Journeys',
    subtitle: 'Living Craft, Kyoto Courtyards & Heritage Palaces',
    description:
      'Slow architectural walks through ancient lantern alleys, stone stepwells, and intimate tea rooms guided by local heritage curation.',
    image:
      'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1400&q=85',
    to: '/destinations',
  },
  {
    id: 'island-retreats',
    number: '03',
    title: 'Island Retreats',
    subtitle: 'Bioluminescent Lagoons & Quiet Atolls',
    description:
      'Secluded coastal pavilions framed by warm swells, coral reefs, and unobstructed stargazing over the Indian and Andaman seas.',
    image:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=85',
    to: '/destinations/andaman-islands',
  },
  {
    id: 'adventure-experiences',
    number: '04',
    title: 'Adventure Experiences',
    subtitle: 'Trans-Himalayan Highways & Fjord Trails',
    description:
      'Purposefully paced overland expeditions across volcanic plateaus, mountain bike passes, and coastal cliffs with synchronized safety telemetry.',
    image:
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1400&q=85',
    to: '/destinations/ladakh',
  },
  {
    id: 'luxury-stays',
    number: '05',
    title: 'Luxury Stays',
    subtitle: 'Architectural Ryokans, Lake Palaces & Sanctuaries',
    description:
      'Restorative sanctuaries defined by natural timber, basalt pools, panoramic windows, and stillness tailored to every hour of the day.',
    image:
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1400&q=85',
    to: '/plan',
  },
];

export default function SignatureExperiencesSection() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section
      id="experiences-section"
      className="py-24 sm:py-36 bg-[#05080D] border-t border-white/[0.10]"
    >
      <Container>
        {/* Editorial Heading */}
        <div className="max-w-3xl mb-14">
          <div className="inline-flex items-center gap-3 mb-4">
            <span className="h-px w-6 bg-[#C7AD85]" />
            <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C7AD85]">
              Signature Experiences
            </span>
          </div>
          <h2 className="font-atelier font-normal text-4xl sm:text-5xl lg:text-6xl text-white tracking-[-0.015em] leading-[1.06]">
            Experience More Than Just{' '}
            <span className="italic text-[#C7AD85]">a Destination.</span>
          </h2>
        </div>

        {/* Full-Bleed Lead Feature + 2x2 Architectural Photography Plates */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {EXPERIENCES.map((exp, idx) => {
            const colSpan = idx === 0 ? 'lg:col-span-12 min-h-[360px] sm:min-h-[440px]' : 'lg:col-span-6 min-h-[320px]';
            return (
              <motion.div
                key={exp.id}
                initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className={`${colSpan} group relative overflow-hidden rounded-[2px] bg-[#0B111A] border border-white/[0.14] hover:border-[#C7AD85]/55 transition-colors`}
              >
                <Link to={exp.to} className="block w-full h-full">
                  <img
                    src={exp.image}
                    alt={exp.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className={`absolute inset-0 w-full h-full object-cover ${
                      reducedMotion
                        ? ''
                        : 'transition-transform duration-1000 ease-out group-hover:scale-105'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#05080D] via-[#05080D]/45 to-black/25"
                  />

                  <div className="relative z-10 h-full p-7 sm:p-10 flex flex-col justify-between">
                    <span className="text-[10px] font-mono tracking-[0.24em] text-[#C7AD85]">
                      {exp.number}
                    </span>

                    <div className="pt-16 max-w-xl">
                      <p className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#B8BEC7] mb-2">
                        {exp.subtitle}
                      </p>
                      <h3 className="font-atelier text-3xl sm:text-4xl text-white font-normal mb-2.5">
                        {exp.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#B8BEC7] font-light leading-relaxed mb-5">
                        {exp.description}
                      </p>
                      <span className="inline-flex items-center gap-2 text-[10px] font-sans uppercase tracking-[0.24em] text-[#C7AD85] group-hover:text-white transition-colors">
                        <span>View Experience</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
