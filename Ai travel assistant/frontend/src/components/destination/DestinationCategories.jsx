import React from 'react';
import { motion } from 'framer-motion';
import { Compass, Mountain, Waves, Trees, Landmark, Sparkles } from 'lucide-react';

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
    <div className="w-full my-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-5 gap-2">
        <div>
          <span className="text-[10.5px] font-sans uppercase tracking-[0.26em] text-[#C8AD80] font-medium block">
            Explore By Experience
          </span>
          <h2 className="font-atelier font-normal text-2xl sm:text-3xl text-[#F3F1E9] mt-1">
            Choose your kind of escape.
          </h2>
        </div>
        <span className="text-xs text-[#809587]">
          Curated regional trails & atmospheres
        </span>
      </div>

      {/* Horizontal Scrollable Filter Strip */}
      <div
        role="tablist"
        aria-label="Destination escape categories"
        className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-2 pt-1"
      >
        {categories.map((cat) => {
          const isActive = activeCategory === cat;
          const Icon = categoryIcons[cat] || Compass;

          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(cat)}
              className={`relative px-4 py-2.5 rounded-[4px] text-xs font-medium transition-colors duration-200 flex items-center gap-2 whitespace-nowrap cursor-pointer select-none shrink-0 border ${
                isActive
                  ? 'bg-[#142019] text-[#F3F1E9] border-[#C8AD80]/70'
                  : 'bg-[#101A14] text-[#A4ADA4] hover:text-[#F3F1E9] border-[rgba(200,173,128,0.18)] hover:border-[rgba(200,173,128,0.42)] hover:bg-[#142019]'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                  isActive ? 'text-[#C8AD80]' : 'text-[#809587]'
                }`}
              />
              <span>{cat}</span>

              {isActive && (
                <motion.span
                  layoutId="destinationsActiveCategoryUnderline"
                  className="absolute bottom-0 left-2.5 right-2.5 h-[2px] bg-[#C8AD80]"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
