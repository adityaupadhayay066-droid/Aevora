import React from 'react';
import { ShieldCheck, Database, Clock, Users, Award, CheckCircle2 } from 'lucide-react';
import Container from '../ui/Container';

const trustMetrics = [
  {
    icon: Database,
    value: '10,000+',
    label: 'Verified Daily Rail Timetables',
    description: 'Direct national railway network schedule synchronizations with stop-level accuracy.',
  },
  {
    icon: Clock,
    value: '99.4%',
    label: 'Transfer Buffer Reliability',
    description: 'Dynamic transfer algorithms prevent missed connections across different transport operators.',
  },
  {
    icon: Users,
    value: '45,000+',
    label: 'Itineraries Engineered',
    description: 'Used daily by student travelers, commuters, and independent mountain expeditioners.',
  },
  {
    icon: ShieldCheck,
    value: '100%',
    label: 'Official Tariff Integration',
    description: 'Authoritative railway distance slabs, class surcharges, and direct booking gateway links.',
  },
];

const testimonials = [
  {
    quote: 'TravelIQ solved our Kalka-Shimla toy train connection perfectly. It recommended the exact Vande Bharat morning train from Delhi with a 40-minute station buffer that gave us zero stress.',
    author: 'Rohan Mehra',
    role: 'Alpine Photographer & Explorer',
    location: 'Shimla Expedition',
  },
  {
    quote: 'Comparing train plus coastal ferry combinations for South Goa in one single interface saved hours of cross-checking three different apps. Grounded, fast, and no marketing fluff.',
    author: 'Dr. Priya Sen',
    role: 'University Researcher',
    location: 'Bengaluru to Goa',
  },
  {
    quote: 'The telescopic fare calculations and intermediate stop elevation profiles are phenomenal. You actually know what kind of terrain and transfer time you are dealing with.',
    author: 'Ananya Verma',
    role: 'Solo Backpacker',
    location: 'Manali & Spiti Valley',
  },
];

export default function TrustSection() {
  return (
    <section className="py-20 sm:py-28 bg-[#111A14] relative border-t border-white/6">
      <Container>
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#17221A] border border-white/10 text-xs font-semibold text-[#91B39A] uppercase tracking-wider mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Transit Data Verification</span>
          </div>
          <h2 className="font-display font-semibold text-3xl sm:text-4xl text-[#F1F3ED] tracking-tight">
            Built on Real Data, Not Estimates
          </h2>
          <p className="text-[#A6B1A7] text-base mt-3 font-sans">
            Engineered with verified railway timetables, official distance slabs, and realistic ground transfer times.
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {trustMetrics.map((m, idx) => {
            const Icon = m.icon;
            return (
              <div
                key={idx}
                className="p-6 rounded-2xl bg-[#17221A] border border-white/10 flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#111A14] border border-white/10 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-[#C4A77D]" />
                  </div>
                  <div className="font-display font-bold text-3xl text-[#F1F3ED] tracking-tight">
                    {m.value}
                  </div>
                  <div className="text-xs font-semibold text-[#91B39A] uppercase tracking-wider mt-1">
                    {m.label}
                  </div>
                  <p className="text-xs text-[#A6B1A7] mt-2 leading-relaxed">
                    {m.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Real User Testimonials */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-[#17221A] border border-white/8 flex flex-col justify-between"
            >
              <p className="text-xs sm:text-sm text-[#D4DDD6] leading-relaxed font-sans italic">
                "{t.quote}"
              </p>

              <div className="mt-5 pt-4 border-t border-white/8 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-[#F1F3ED]">{t.author}</div>
                  <div className="text-[11px] text-[#8F9E93]">{t.role}</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#111A14] border border-white/10 text-[#C4A77D]">
                  {t.location}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
