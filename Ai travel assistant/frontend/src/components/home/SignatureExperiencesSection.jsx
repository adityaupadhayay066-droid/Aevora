import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Compass } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const EXPERIENCES = [
  {
    id: 'mountain-escapes',
    number: '01',
    tag: 'Himachal & Kashmir',
    title: 'Mountain Escapes',
    subtitle: 'High-Altitude Passes & Heritage Ridge Rails',
    description:
      'Traverse snow-dusted cedar passes, cliffside monasteries, and glacier-fed valleys where dawn light breaks first over Himalayan peaks.',
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1600&q=85',
    to: '/destinations/srinagar',
  },
  {
    id: 'cultural-journeys',
    number: '02',
    tag: 'Varanasi & Rajasthan',
    title: 'Cultural Journeys',
    subtitle: 'Riverfront Ghats & Sandstone Courtyards',
    description:
      'Guided architectural walks across ancient Ganga ghats, carved stepwells, royal courtyards, and timeless Indian craft precincts.',
    image:
      'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=1400&q=85',
    to: '/destinations/varanasi',
  },
  {
    id: 'island-retreats',
    number: '03',
    tag: 'Andaman & Kerala',
    title: 'Island & Backwater Retreats',
    subtitle: 'Clear Coral Lagoons & Palm Canals',
    description:
      'Secluded coastal shores framed by warm tides, palm-lined lagoons, ferry islands, and unhurried coastal breezes.',
    image:
      'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1400&q=85',
    to: '/destinations/andaman-islands',
  },
  {
    id: 'adventure-experiences',
    number: '04',
    tag: 'Ladakh & Spiti',
    title: 'Overland Expeditions',
    subtitle: 'Trans-Himalayan Corridors & High Plateaus',
    description:
      'Purposefully paced high-altitude traverses linking rail corridors, mountain passes, and deep-sky plateaus.',
    image: '/images/hero-starry-lake.jpg',
    to: '/destinations/pangong-lake',
  },
  {
    id: 'heritage-stays',
    number: '05',
    tag: 'Hotels & Hostels',
    title: 'Curated Stays & Hostels',
    subtitle: 'Lake Palaces, Havelis & Backpacker Commons',
    description:
      'Restorative sanctuaries spanning heritage havelis, lakeside properties, and design-forward social hostels.',
    image:
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1400&q=85',
    to: '/plan',
  },
];

export default function SignatureExperiencesSection() {
  const reducedMotion = usePrefersReducedMotion();
  const [featured, ...rest] = EXPERIENCES;

  return (
    <section
      id="experiences-section"
      className="py-20 sm:py-28 bg-[#05080D] border-t border-white/[0.08]"
    >
      <Container>
        {/* Editorial Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 mb-3">
              <span className="h-px w-6 bg-[#C7AD85]" />
              <span className="font-sans text-[10px] uppercase tracking-[0.28em] text-[#C7AD85]">
                Curated Themes
              </span>
            </div>
            <h2 className="font-atelier font-normal text-3xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
              Experience More Than Just{' '}
              <span className="italic text-[#C7AD85]">a Destination.</span>
            </h2>
          </div>

          <Link
            to="/plan"
            className="self-start lg:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 bg-[#0B111A] hover:border-[#C7AD85]/60 text-[11px] font-sans uppercase tracking-[0.18em] text-[#C7AD85] hover:text-white transition-colors"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Open Journey Planner</span>
          </Link>
        </div>

        {/* Lead Horizontal Split Feature Card (Image Left + High-Contrast Panel Right) */}
        <motion.article
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="group rounded-xl overflow-hidden bg-[#0B111A] border border-white/[0.10] hover:border-[#C7AD85]/55 grid grid-cols-1 lg:grid-cols-12 mb-6 transition-colors shadow-xl"
        >
          <Link to={featured.to} className="lg:col-span-7 relative min-h-[240px] lg:min-h-[300px] bg-[#070A10] overflow-hidden block">
            <img
              src={featured.image}
              alt={featured.title}
              loading="lazy"
              className={`w-full h-full object-cover ${
                reducedMotion ? '' : 'transition-transform duration-700 ease-out group-hover:scale-105'
              }`}
            />
            <span className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-[#05080D]/80 backdrop-blur-sm border border-white/15 text-[10px] font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              {featured.number} &bull; {featured.tag}
            </span>
          </Link>

          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
                {featured.subtitle}
              </span>
              <Link to={featured.to} className="block">
                <h3 className="font-atelier text-3xl text-white font-normal group-hover:text-[#C7AD85] transition-colors">
                  {featured.title}
                </h3>
              </Link>
              <p className="text-xs sm:text-sm text-[#A4A6AA] font-light leading-relaxed">
                {featured.description}
              </p>
            </div>

            <Link
              to={featured.to}
              className="w-full py-2.5 px-4 rounded-lg bg-[#070B11] hover:bg-[#C7AD85] border border-white/[0.1] hover:border-[#C7AD85] text-[#F5F2EC] hover:text-[#05080D] text-[10.5px] font-sans font-medium uppercase tracking-[0.18em] inline-flex items-center justify-between transition-colors"
            >
              <span>Explore Experience</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </motion.article>

        {/* Balanced 4-Column / 2-Column Structured Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {rest.map((exp, idx) => (
            <motion.article
              key={exp.id}
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="group rounded-xl overflow-hidden bg-[#0B111A] border border-white/[0.10] hover:border-[#C7AD85]/55 flex flex-col justify-between transition-colors shadow-lg"
            >
              <Link to={exp.to} className="block relative h-44 bg-[#070A10] overflow-hidden">
                <img
                  src={exp.image}
                  alt={exp.title}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className={`w-full h-full object-cover ${
                    reducedMotion
                      ? ''
                      : 'transition-transform duration-700 ease-out group-hover:scale-105'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-transparent to-black/25"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#05080D]/80 backdrop-blur-sm border border-white/15 text-[10px] font-mono text-[#C7AD85]">
                  {exp.number} &bull; {exp.tag}
                </span>
              </Link>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C7AD85] block truncate">
                    {exp.subtitle}
                  </span>
                  <Link to={exp.to} className="block">
                    <h3 className="font-atelier text-xl text-white font-normal group-hover:text-[#C7AD85] transition-colors">
                      {exp.title}
                    </h3>
                  </Link>
                  <p className="text-xs text-[#A4A6AA] font-light leading-relaxed line-clamp-2">
                    {exp.description}
                  </p>
                </div>

                <Link
                  to={exp.to}
                  className="pt-3 border-t border-white/[0.08] inline-flex items-center justify-between text-[10.5px] font-sans uppercase tracking-[0.18em] text-[#C7AD85] group-hover:text-white transition-colors"
                >
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </motion.article>
          ))}
        </div>
      </Container>
    </section>
  );
}
