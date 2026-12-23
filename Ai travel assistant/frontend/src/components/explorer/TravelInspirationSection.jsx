import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Container from '../ui/Container';

const INSPIRATIONS = [
  {
    id: 'spiti-valley',
    title: 'Spiti Valley',
    subtitle: 'Shimla–Kinnaur & Manali–Kunzum',
    image:
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1000&q=80',
    to: '/destinations/spiti-valley',
  },
  {
    id: 'srinagar',
    title: 'Srinagar & Dal Lake',
    subtitle: 'Chenab Rail & Alpine Basin',
    image:
      'https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1000&q=80',
    to: '/destinations/srinagar',
  },
  {
    id: 'udaipur',
    title: 'Udaipur',
    subtitle: 'Aravalli Lakes & Heritage Rail',
    image:
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1000&q=80',
    to: '/destinations/udaipur',
  },
];

/**
 * 08 / Travel Inspiration Section (Warm Ivory #F1EBDD)
 */
export default function TravelInspirationSection() {
  return (
    <section className="bg-[#0B111A] text-[#F1F3ED] py-16 sm:py-24 border-b border-white/[0.12]">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] font-medium block mb-2">
              Editorial Curations
            </span>
            <h2 className="font-atelier text-3xl sm:text-5xl text-white font-normal">
              Travel <span className="italic text-[#C7AD85]">Inspiration.</span>
            </h2>
          </div>

          <Link
            to="/destinations"
            className="text-xs uppercase tracking-[0.2em] text-[#C7AD85] border-b border-[#C7AD85]/40 pb-0.5 inline-flex items-center gap-1 hover:text-white"
          >
            <span>All Destinations</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {INSPIRATIONS.map((item) => (
            <Link
              key={item.id}
              to={item.to}
              className="group block rounded-[2px] overflow-hidden border border-white/[0.12] hover:border-[#C7AD85]/60 bg-[#05080D] transition-colors"
            >
              <div className="h-56 w-full overflow-hidden bg-[#05080D]">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="p-5 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-atelier text-2xl text-white">{item.title}</h3>
                  <p className="text-xs text-[#B8BEC7] mt-0.5">{item.subtitle}</p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#C7AD85] shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
