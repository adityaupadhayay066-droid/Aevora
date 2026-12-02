import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Cpu, ShieldCheck, Train } from 'lucide-react';
import Container from '../components/ui/Container';
import { AtelierEmblem } from '../features/ai-studio/components/StudioPrimitives';

const PILLARS = [
  {
    code: '01',
    title: 'Verified Multi-Modal Routing',
    body: 'Deterministic railway schedules, cluster station matching, and telescopic fare calculations grounded in SQL timetable records—never fabricated routes.',
    icon: Train,
  },
  {
    code: '02',
    title: 'PyTorch & RAG Travel Intelligence',
    body: 'FastAPI-hosted delay, fare, occupancy, and crowd estimation models paired with grounded RAG knowledge and conversational concierge tools.',
    icon: Cpu,
  },
  {
    code: '03',
    title: 'Session & Passenger Security',
    body: 'Stateful JWT + HTTP-only cookie sessions, WebAuthn passkeys, two-factor verification, and direct Emergency SOS dispatch.',
    icon: ShieldCheck,
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen pt-28 pb-20 bg-[#0B100D] atelier-grain text-[#F1F3ED] font-atelier-sans">
      <Container className="max-w-5xl mx-auto space-y-12">
        <header className="space-y-4 pb-8 border-b border-[#C4A77D]/18">
          <div className="inline-flex items-center gap-2">
            <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span className="text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
              Platform Architecture
            </span>
          </div>
          <h1 className="font-atelier font-light text-4xl sm:text-5xl text-[#F1F3ED] tracking-[-0.02em]">
            About <span className="italic text-[#C4A77D]">Aveora</span>
          </h1>
          <p className="text-sm sm:text-base text-[#8E9B90] max-w-2xl leading-relaxed">
            Aveora is an architectural multi-modal travel intelligence platform unifying deterministic
            timetable routing, 3D cartographic route exploration, predictive ML telemetry, and
            secured booking lifecycles.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.code}
                className="p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-[#C4A77D] tabular-nums">
                    {item.code}
                  </span>
                  <Icon className="w-4 h-4 text-[#91B39A]" />
                </div>
                <h2 className="font-atelier text-2xl font-normal text-[#F1F3ED]">
                  {item.title}
                </h2>
                <p className="text-xs text-[#8E9B90] leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </section>

        <div className="p-7 rounded-[2px] bg-[#111A14]/80 border border-[#C4A77D]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
              Begin Exploration
            </p>
            <p className="font-atelier text-2xl text-[#F1F3ED]">
              Launch Route Explorer or AI Studio
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/explore"
              className="atelier-btn-champagne px-5 py-2.5 inline-flex items-center gap-2"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Route Explorer</span>
            </Link>
            <Link
              to="/ai-studio"
              className="atelier-btn-brass px-5 py-2.5 inline-flex items-center gap-2"
            >
              <span>AI Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </Container>
    </div>
  );
}
