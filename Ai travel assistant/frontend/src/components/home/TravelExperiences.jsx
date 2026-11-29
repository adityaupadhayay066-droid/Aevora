import React from 'react';
import { Link } from 'react-router-dom';
import { Train, Mountain, Navigation, Compass, ArrowRight } from 'lucide-react';
import Container from '../ui/Container';

const experiences = [
  {
    id: 'scenic-rail',
    title: 'Scenic Heritage Rail Journeys',
    subtitle: 'UNESCO mountain corridors & panoramic routes',
    description: 'Traverse cedar gorges, high-altitude loops, and historic narrow-gauge lines including Kalka-Shimla, Darjeeling Himalayan, and Nilgiri Mountain Railway.',
    badge: 'Heritage Rail',
    icon: Train,
    image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80',
    stat: '4 UNESCO Corridors',
  },
  {
    id: 'alpine-escapes',
    title: 'Alpine & Mountain Escapes',
    subtitle: 'High pass transits & valley connectivity',
    description: 'High-altitude journeys combining fast intercity rail with mountain coaches and passes across Himachal, Uttarakhand, and Kashmir.',
    badge: 'Mountain Trails',
    icon: Mountain,
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    stat: '2,000m+ Elevations',
  },
  {
    id: 'multi-city',
    title: 'Multi-City Express Corridors',
    subtitle: 'Vande Bharat & high-speed transit clusters',
    description: 'Streamlined city-to-city corridors linking metropolitan hubs with same-day return convenience, optimal transfer buffers, and dynamic fare sync.',
    badge: 'Express Corridors',
    icon: Navigation,
    image: 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=800&q=80',
    stat: '160 km/h Peak Speed',
  },
  {
    id: 'coastal-ferry',
    title: 'Coastal Passages & Water Metro',
    subtitle: 'Arabian Sea coastal links & island transits',
    description: 'Scenic journeys along the Konkan coast and Kerala lagoons combining coastal passenger express trains with modern electric water ferries.',
    badge: 'Water Transit',
    icon: Compass,
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    stat: 'Integrated Sea Link',
  },
];

export default function TravelExperiences() {
  return (
    <section className="py-20 sm:py-28 bg-[#0B100D] relative border-t border-white/6">
      <Container>
        {/* Section Header */}
        <div className="max-w-2xl mx-auto text-center mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#17221A] border border-white/10 text-xs font-semibold text-[#91B39A] uppercase tracking-wider mb-4">
            <Compass className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Curated Travel Styles</span>
          </div>
          <h2 className="font-display font-semibold text-3xl sm:text-4xl text-[#F1F3ED] tracking-tight">
            Journeys Designed for Discovery
          </h2>
          <p className="text-[#A6B1A7] text-base mt-3 font-sans">
            Whether climbing high alpine passes or cruising coastal waterways, experience multimodal journeys engineered with real-world precision.
          </p>
        </div>

        {/* 4 Experience Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {experiences.map((exp) => {
            const Icon = exp.icon;
            return (
              <div
                key={exp.id}
                className="group rounded-2xl bg-[#17221A] border border-white/10 overflow-hidden flex flex-col justify-between hover:border-[#91B39A]/40 transition-all duration-300 shadow-lg"
              >
                {/* Image Header with Badge */}
                <div className="relative h-44 w-full overflow-hidden">
                  <img
                    src={exp.image}
                    alt={exp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#17221A] via-transparent to-black/30" />
                  
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#111A14]/85 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-[#91B39A] flex items-center gap-1.5">
                    <Icon className="w-3 h-3 text-[#C4A77D]" />
                    <span>{exp.badge}</span>
                  </div>

                  <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-black/60 text-[10px] font-mono text-[#D4DDD6]">
                    {exp.stat}
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display font-semibold text-lg text-[#F1F3ED] group-hover:text-[#C4A77D] transition-colors">
                      {exp.title}
                    </h3>
                    <p className="text-xs text-[#8F9E93] mt-1 font-medium">{exp.subtitle}</p>
                    <p className="text-xs text-[#A6B1A7] mt-3 leading-relaxed font-sans line-clamp-3">
                      {exp.description}
                    </p>
                  </div>

                  {/* Explore Link */}
                  <Link
                    to="/explore"
                    className="mt-5 pt-3 border-t border-white/8 text-xs font-semibold text-[#91B39A] hover:text-white flex items-center justify-between transition-colors"
                  >
                    <span>View Itineraries</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
