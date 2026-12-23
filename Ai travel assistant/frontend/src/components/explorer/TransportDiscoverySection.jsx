import React from 'react';
import { Bus, Plane, Ship, Train } from 'lucide-react';
import Container from '../ui/Container';

const CATEGORIES = [
  {
    id: 'rail',
    eyebrow: 'RAIL',
    title: 'Railway Corridors',
    description: 'Discover railway connections and express train journeys across India.',
    image:
      'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=900&q=80',
    icon: Train,
  },
  {
    id: 'air',
    eyebrow: 'AIR',
    title: 'Aviation Links',
    description: 'Explore available flights and rapid domestic airport connections.',
    image:
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=900&q=80',
    icon: Plane,
  },
  {
    id: 'road',
    eyebrow: 'ROAD',
    title: 'Coach & Highway',
    description: 'Discover intercity coach routes and scenic mountain road transportation.',
    image:
      'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=900&q=80',
    icon: Bus,
  },
  {
    id: 'transit',
    eyebrow: 'LOCAL',
    title: 'Local & Ferry',
    description: 'Explore local transit transfers, harbor boats and ferry connections.',
    image:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
    icon: Ship,
  },
];

/**
 * 04 / Transportation Discovery ("Choose how you travel." — #0B111A Nocturnal)
 */
export default function TransportDiscoverySection({ activeModes, onToggleMode }) {
  return (
    <section className="bg-[#0B111A] text-[#F1F3ED] py-16 sm:py-24 border-b border-white/[0.12]">
      <Container>
        <div className="max-w-2xl mb-12">
          <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] font-medium block mb-2">
            Transportation Discovery
          </span>
          <h2 className="font-atelier text-4xl sm:text-5xl text-white font-normal leading-tight">
            Choose how you <span className="italic text-[#C7AD85]">travel.</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#B8BEC7] font-light">
            Different journeys, different ways to experience the world.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = activeModes.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onToggleMode?.(cat.id)}
                aria-pressed={active}
                className={`group text-left rounded-[2px] overflow-hidden border transition-all duration-300 cursor-pointer flex flex-col focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] ${
                  active
                    ? 'bg-[#05080D] text-white border-[#C7AD85]/70'
                    : 'bg-[#05080D]/60 text-[#B8BEC7] border-white/[0.1] hover:border-white/25'
                }`}
              >
                <div className="relative h-44 w-full overflow-hidden bg-[#05080D]">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#05080D] via-black/25 to-transparent" />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-[2px] bg-[#05080D]/85 border border-white/10 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] inline-flex items-center gap-1.5">
                    <Icon className="w-3 h-3" />
                    <span>{cat.eyebrow}</span>
                  </div>
                  <span
                    className={`absolute top-3 right-3 px-2 py-0.5 rounded-[2px] text-[9.5px] font-mono uppercase tracking-[0.14em] ${
                      active
                        ? 'bg-[#C7AD85] text-[#05080D] font-semibold'
                        : 'bg-[#05080D]/80 text-[#858D99] border border-white/10'
                    }`}
                  >
                    {active ? 'Included' : 'Excluded'}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-atelier text-2xl font-normal text-white mb-1.5">{cat.title}</h3>
                    <p className="text-xs font-light leading-relaxed text-[#B8BEC7]">
                      {cat.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
