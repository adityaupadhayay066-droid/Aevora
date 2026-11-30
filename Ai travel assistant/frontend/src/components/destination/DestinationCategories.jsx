import React from 'react';
import { motion } from 'framer-motion';
import { 
  Compass, Mountain, Waves, Trees, Landmark, Sparkles 
} from 'lucide-react';

const categoryIcons = {
  'All Escapes': Compass,
  'Mountain Escapes': Mountain,
  'Coastal Retreats': Waves,
  'Forest Adventures': Trees,
  'Cultural Journeys': Landmark,
  'Hidden Getaways': Sparkles,
};

export default function DestinationCategories({
  categories,
  activeCategory,
  onSelectCategory,
}) {
  return (
    <div className="w-full my-12 sm:my-16">
      {/* Category Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-3">
        <div>
          <span className="text-xs font-mono uppercase tracking-[0.22em] text-[#C4A77D] font-semibold">
            Categorical Exploration
          </span>
          <h3 className="font-display font-semibold text-xl sm:text-2xl text-[#F1F3ED] mt-1">
            Choose your kind of escape.
          </h3>
        </div>
        <span className="text-xs text-[#8F9E93]">
          Filter by terrain & travel style
        </span>
      </div>

      {/* Horizontal Category Filter Pills */}
      <div className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-2 pt-1">
        {categories.map((cat) => {
          const isActive = activeCategory === cat;
          const Icon = categoryIcons[cat] || Compass;

          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={`relative px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-300 flex items-center gap-2 whitespace-nowrap cursor-pointer select-none shrink-0 ${
                isActive
                  ? 'bg-[#1D2A21] text-[#F1F3ED] border border-[#91B39A]/60 shadow-[0_4px_16px_rgba(49,91,64,0.35)]'
                  : 'bg-[#111A14]/90 text-[#A6B1A7] hover:text-white border border-white/10 hover:border-white/20 hover:bg-[#17221A]'
              }`}
            >
              <Icon
                className={`w-4 h-4 transition-colors ${
                  isActive ? 'text-[#C4A77D]' : 'text-[#6F8D76]'
                }`}
              />
              <span>{cat}</span>

              {/* Active Underline Pill Indicator */}
              {isActive && (
                <motion.div
                  layoutId="activeCategoryPill"
                  className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#C4A77D] rounded-full"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
