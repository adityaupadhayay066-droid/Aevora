import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Compass, ArrowRight, MapPin, Calendar, Train, Plane, Bus, Search, 
  Sparkles, ShieldCheck, CheckCircle2 
} from 'lucide-react';
import InteractiveRouteCard from './InteractiveRouteCard';

export default function HeroSection({ onSearchSelect }) {
  const [source, setSource] = useState('New Delhi (NDLS)');
  const [destination, setDestination] = useState('Shimla (SML)');
  const [date, setDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [mode, setMode] = useState('Train');

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onSearchSelect) {
      onSearchSelect({ title: destination, source, mode, date });
    } else {
      const el = document.getElementById('search-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative w-full min-h-[92vh] flex items-center pt-24 pb-16 lg:py-28 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          
          {/* LEFT COLUMN: 48% (5.75 cols) */}
          <div className="lg:col-span-6 xl:col-span-6 flex flex-col justify-center text-left">
            {/* Grounded Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#17221A] border border-white/10 text-xs font-medium text-[#91B39A] mb-5 w-fit">
              <span className="w-2 h-2 rounded-full bg-[#C4A77D]" />
              <span className="tracking-wide">INTELLIGENT MULTI-MODAL TRAVEL</span>
            </div>

            {/* Clear, Well-Proportioned Headline */}
            <h1 className="font-display font-semibold text-3xl sm:text-4xl lg:text-5xl tracking-tight text-[#F1F3ED] leading-[1.15]">
              Plan seamless journeys across{' '}
              <span className="text-[#C4A77D]">rail, air, and road</span>.
            </h1>

            {/* Human, Grounded Supporting Copy */}
            <p className="mt-4 text-base sm:text-lg text-[#D4DDD6] font-sans font-normal leading-relaxed max-w-xl">
              Compare transit schedules, scenic mountain railways, and smart connection layovers in a single unified route plan.
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 mt-7">
              <a
                href="#search-section"
                className="btn-forest px-6 py-3 text-sm font-medium flex items-center gap-2 rounded-xl transition-all shadow-md cursor-pointer"
              >
                <span>Plan Your Journey</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <Link
                to="/explore"
                className="btn-ghost-dark px-5 py-3 text-sm font-medium flex items-center gap-2 rounded-xl transition-all cursor-pointer"
              >
                <span>Explore Routes</span>
              </Link>
            </div>

            {/* Compact Integrated Quick-Search Form */}
            <div className="mt-8 p-4 sm:p-5 rounded-2xl bg-[#111A14]/95 border border-white/12 shadow-xl backdrop-blur-md max-w-xl">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/8 text-xs text-[#A6B1A7]">
                <span className="font-medium text-[#F1F3ED]">Quick Route Search</span>
                <div className="flex items-center gap-2 text-xs">
                  {['Train', 'Flight', 'Bus'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        mode === m 
                          ? 'bg-[#315B40] text-white border border-[#91B39A]/40' 
                          : 'bg-white/5 text-[#A6B1A7] hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSearchSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="relative">
                    <label className="text-[11px] font-medium text-[#8F9E93] mb-1 block">Origin</label>
                    <div className="relative flex items-center">
                      <MapPin className="w-4 h-4 text-[#C4A77D] absolute left-3 pointer-events-none" />
                      <input
                        type="text"
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        placeholder="Origin station/city"
                        className="glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl"
                        required
                      />
                    </div>
                  </div>

                  <div className="relative">
                    <label className="text-[11px] font-medium text-[#8F9E93] mb-1 block">Destination</label>
                    <div className="relative flex items-center">
                      <MapPin className="w-4 h-4 text-[#91B39A] absolute left-3 pointer-events-none" />
                      <input
                        type="text"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        placeholder="Destination city"
                        className="glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-medium text-[#8F9E93] mb-1 block">Departure Date</label>
                    <div className="relative flex items-center">
                      <Calendar className="w-4 h-4 text-[#8F9E93] absolute left-3 pointer-events-none" />
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn-forest w-full py-2 px-4 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 h-[34px] cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search</span>
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* RIGHT COLUMN: 52% (6.25 cols) -> Interactive Route Showcase Card */}
          <div className="lg:col-span-6 xl:col-span-6 w-full flex justify-center lg:justify-end">
            <InteractiveRouteCard />
          </div>

        </div>
      </div>
    </section>
  );
}
