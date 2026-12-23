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
 * 04 / Transportation Discovery ("Choose how you travel." — Warm Ivory #F1EBDD)
 */
export default function TransportDiscoverySection({ activeModes, onToggleMode }) {
  return (
    <section className="bg-[#F1EBDD] text-[#14231C] py-16 sm:py-24 border-b border-[#14231C]/15">
      <Container>
        <div className="max-w-2xl mb-12">
          <span className="text-[10px] uppercase tracking-[0.28em] text-[#26352A] font-semibold block mb-2">
            Transportation Discovery
          </span>
          <h2 className="font-atelier text-4xl sm:text-5xl text-[#14231C] font-normal leading-tight">
            Choose how you <span className="italic">travel.</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#26352A]/85 font-light">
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
                className={`group text-left rounded-[2px] overflow-hidden border transition-all duration-300 cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14231C] ${
                  active
                    ? 'bg-[#14231C] text-[#F1EBDD] border-[#14231C] shadow-lg'
                    : 'bg-[#D8C9AB]/35 text-[#14231C] border-[#14231C]/15 hover:border-[#14231C]/50'
                }`}
              >
                <div className="relative h-44 w-full overflow-hidden bg-[#26352A]">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-[2px] bg-[#0C1712]/85 text-[10px] font-mono uppercase tracking-[0.2em] text-[#BDA77E] inline-flex items-center gap-1.5">
                    <Icon className="w-3 h-3" />
                    <span>{cat.eyebrow}</span>
                  </div>
                  <span
                    className={`absolute top-3 right-3 px-2 py-0.5 rounded-[2px] text-[9.5px] font-mono uppercase tracking-[0.14em] ${
                      active
                        ? 'bg-[#BDA77E] text-[#0C1712] font-semibold'
                        : 'bg-[#0C1712]/70 text-[#F1EBDD]'
                    }`}
                  >
                    {active ? 'Included' : 'Excluded'}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-atelier text-2xl font-normal mb-1.5">{cat.title}</h3>
                    <p
                      className={`text-xs font-light leading-relaxed ${
                        active ? 'text-[#D8C9AB]' : 'text-[#26352A]/85'
                      }`}
                    >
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
