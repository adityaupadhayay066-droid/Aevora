import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const STEPS = [
  {
    number: '01',
    title: 'Discover',
    kicker: 'Curated Geography',
    description:
      'Explore iconic Indian rail corridors, coastal sanctuaries, and high-altitude valleys. Uncover verified local highlights, seasonal timing, and off-the-beaten-path places worth lingering in.',
    image:
      'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1400&q=85',
    alt: 'High-altitude mountain pass and glacial valley in Ladakh',
    ctaLabel: 'Browse Destinations',
    to: '/destinations',
  },
  {
    number: '02',
    title: 'Plan',
    kicker: 'AI Travel Assistant',
    description:
      'Converse with Aveora’s AI travel assistant to shape personalized day-by-day itineraries, compare multi-modal rail and transit routes, and pair your journey with vetted hotel & hostel stays.',
    image:
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1400&q=85',
    alt: 'Sandstone palace courtyard and heritage architecture in Jaipur',
    ctaLabel: 'Book & Plan Trip',
    to: '/book',
  },
  {
    number: '03',
    title: 'Experience',
    kicker: 'Seamless Execution',
    description:
      'Keep tickets, stay reservations, live train telemetry, and emergency SOS safety tools organized in one calm traveler dossier—so you can focus entirely on the journey ahead.',
    image: '/images/varanasi-ganga-aarti.webp',
    alt: 'Evening lamps along the historic riverfront ghats of Varanasi',
    ctaLabel: 'Explore Route Grid',
    to: '/explore',
  },
];

export default function HowAveoraWorksSection() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section
      id="how-aveora-works"
      className="py-24 sm:py-32 bg-[#0B0D10] border-t border-white/[0.08]"
    >
      <Container>
        <div className="max-w-3xl mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-3 mb-4">
            <span className="h-px w-6 bg-[#C6A76A]" />
            <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C6A76A]">
              The Aveora Method
            </span>
          </div>
          <h2 className="font-atelier font-normal text-4xl sm:text-5xl text-[#F5F2EA] tracking-[-0.015em] leading-[1.08]">
            How Aveora <span className="italic text-[#C6A76A]">Works.</span>
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#A5A8AD] font-light max-w-xl leading-relaxed">
            Three deliberate stages designed to take you from first inspiration to a calm, well-organized journey.
          </p>
        </div>

        <div className="space-y-12 sm:space-y-16">
          {STEPS.map((step, idx) => {
            const isReversed = idx % 2 === 1;
            return (
              <motion.article
                key={step.number}
                initial={reducedMotion ? false : { opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-[#12161B] border border-white/[0.08] rounded-[2px] overflow-hidden"
              >
                <div
                  className={`lg:col-span-6 relative h-64 sm:h-80 lg:h-[360px] overflow-hidden bg-[#191E24] ${
                    isReversed ? 'lg:order-2' : ''
                  }`}
                >
                  <img
                    src={step.image}
                    alt={step.alt}
                    loading="lazy"
                    className={`w-full h-full object-cover ${
                      reducedMotion ? '' : 'transition-transform duration-1000 ease-out hover:scale-[1.03]'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0B0D10]/70 via-transparent to-transparent"
                  />
                  <span className="absolute top-5 left-5 px-3 py-1 bg-[#0B0D10]/85 border border-[#C6A76A]/40 font-mono text-[11px] tracking-[0.2em] text-[#C6A76A]">
                    STEP {step.number}
                  </span>
                </div>

                <div
                  className={`lg:col-span-6 p-7 sm:p-10 lg:p-12 space-y-5 ${
                    isReversed ? 'lg:order-1' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-atelier text-3xl text-[#C6A76A] leading-none">
                      {step.number}
                    </span>
                    <span className="h-px w-8 bg-[#C6A76A]/45" />
                    <span className="font-sans text-[10px] uppercase tracking-[0.26em] text-[#A5A8AD]">
                      {step.kicker}
                    </span>
                  </div>

                  <h3 className="font-atelier text-3xl sm:text-4xl text-[#F5F2EA] font-normal tracking-[-0.01em]">
                    {step.title}
                  </h3>

                  <p className="text-sm sm:text-base text-[#A5A8AD] font-light leading-relaxed">
                    {step.description}
                  </p>

                  <div className="pt-2">
                    <Link
                      to={step.to}
                      className="inline-flex items-center gap-2 text-[10.5px] font-sans uppercase tracking-[0.22em] text-[#F5F2EA] hover:text-[#C6A76A] transition-colors group"
                    >
                      <span>{step.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C6A76A] group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
