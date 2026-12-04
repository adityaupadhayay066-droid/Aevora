import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const STORIES = [
  {
    id: 'himalayan-night-rail',
    location: 'Ladakh & Kashmir',
    readTime: '4 Min Read',
    title: 'Beneath a Quiet Canopy of High-Altitude Stars',
    excerpt:
      'Ascending past granite passes where crystalline glacier lakes hold every constellation until morning light.',
    image:
      'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1400&q=85',
    to: '/destinations/ladakh',
  },
  {
    id: 'kyoto-dawn-walk',
    location: 'Kyoto, Japan',
    readTime: '5 Min Read',
    title: 'Timber Lanterns Before the First Train Arrives',
    excerpt:
      'Following moss gardens and silent cedar pathways before daylight touches the eastern hills of Gion.',
    image:
      'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1400&q=85',
    to: '/plan',
  },
  {
    id: 'alpine-viaduct',
    location: 'Shimla & Bernina',
    readTime: '3 Min Read',
    title: 'The Architecture of Slow Mountain Railways',
    excerpt:
      'Why crossing stone masonry viaducts at dawn changes the cadence of how we measure distance.',
    image:
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=85',
    to: '/explore',
  },
];

export default function TravelStoriesSection() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section
      id="stories-section"
      className="py-24 sm:py-36 bg-[#0B111A] border-t border-white/[0.12]"
    >
      <Container>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 mb-4">
              <span className="h-px w-6 bg-[#C7AD85]" />
              <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C7AD85]">
                Editorial Journal
              </span>
            </div>
            <h2 className="font-atelier font-normal text-4xl sm:text-5xl text-white tracking-[-0.015em] leading-[1.08]">
              Stories From{' '}
              <span className="italic text-[#C7AD85]">Around the World.</span>
            </h2>
          </div>

          <Link
            to="/about"
            className="inline-flex items-center gap-2 text-[10.5px] font-sans uppercase tracking-[0.22em] text-[#B8BEC7] hover:text-[#C7AD85] transition-colors"
          >
            <span>Journal & Platform Architecture</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STORIES.map((story, idx) => (
            <motion.article
              key={story.id}
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.6, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="group flex flex-col bg-[#05080D] border border-white/[0.14] hover:border-[#C7AD85]/50 rounded-[2px] overflow-hidden transition-colors"
            >
              <Link to={story.to} className="block flex-1 flex flex-col">
                <div className="relative h-64 overflow-hidden bg-[#0B111A]">
                  <img
                    src={story.image}
                    alt={story.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className={`w-full h-full object-cover ${
                      reducedMotion
                        ? ''
                        : 'transition-transform duration-1000 ease-out group-hover:scale-105'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#05080D]/80 via-transparent to-transparent"
                  />
                </div>

                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-[0.2em] text-[#858D99]">
                      <span className="text-[#C7AD85]">{story.location}</span>
                      <span>{story.readTime}</span>
                    </div>
                    <h3 className="font-atelier text-2xl text-white font-normal leading-snug group-hover:text-[#C7AD85] transition-colors">
                      {story.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#B8BEC7] font-light leading-relaxed">
                      {story.excerpt}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/[0.1] flex items-center gap-2 text-[10px] font-sans uppercase tracking-[0.22em] text-white group-hover:text-[#C7AD85] transition-colors">
                    <span>Read Vignette</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            </motion.article>
          ))}
        </div>
      </Container>
    </section>
  );
}
