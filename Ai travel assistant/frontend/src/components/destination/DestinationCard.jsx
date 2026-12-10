import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Check, MapPin } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useSavedDestinations } from '../../hooks/useSavedDestinations';

export default function DestinationCard({ destination, onSelect, className = '', heightClass = '' }) {
  const { isSaved: checkSaved, toggleSave: toggleSavedDest } = useSavedDestinations();
  const isSaved = checkSaved(destination);
  const reducedMotion = usePrefersReducedMotion();

  const toggleSave = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await toggleSavedDest(destination);
    } catch {
      // Fail gracefully without breaking card navigation
    }
  };

  const primaryCategory =
    destination.escapeCategories?.[0] || destination.categories?.[0] || 'Indian Sanctuary';

  return (
    <article
      className={`group relative h-full rounded-[6px] overflow-hidden bg-[#142019] border border-[rgba(200,173,128,0.18)] hover:border-[rgba(200,173,128,0.48)] flex flex-col justify-between select-none transition-colors duration-300 ${
        heightClass || 'min-h-[380px]'
      } ${className}`}
    >
      <Link
        to={destination.slug}
        onClick={() => onSelect && onSelect(destination)}
        className="relative flex-1 flex flex-col justify-between p-6 sm:p-7 h-full w-full"
      >
        {/* Full-Bleed Photograph with Subtle Hover Zoom */}
        <img
          src={destination.image}
          alt={`${destination.name} — ${destination.region}`}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className={`absolute inset-0 w-full h-full object-cover ${
            reducedMotion
              ? ''
              : 'transition-transform duration-1000 ease-out group-hover:scale-105'
          }`}
        />

        {/* Editorial Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080E0B] via-[#080E0B]/48 to-black/25 opacity-95 group-hover:opacity-85 transition-opacity duration-300"
        />

        {/* Top Bar: State/Region & Bookmark */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#080E0B]/70 backdrop-blur-sm border border-[rgba(200,173,128,0.2)] text-[11px] text-[#F3F1E9]">
            <MapPin className="w-3 h-3 text-[#C8AD80] shrink-0" />
            <span>{destination.region}</span>
          </span>

          <button
            type="button"
            onClick={toggleSave}
            aria-label={isSaved ? 'Saved destination' : 'Save destination'}
            className={`w-8 h-8 rounded-[4px] backdrop-blur-sm border flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80]'
                : 'bg-[#080E0B]/60 text-[#F3F1E9]/85 hover:text-[#F3F1E9] border-white/15 hover:border-[#C8AD80]/60'
            }`}
          >
            {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5 text-[#C8AD80]" />}
          </button>
        </div>

        {/* Bottom Text Overlay */}
        <div className="relative z-10 pt-20 flex flex-col">
          <span className="text-[10px] font-sans uppercase tracking-[0.22em] text-[#C8AD80] mb-1.5">
            {primaryCategory}
          </span>

          <h3 className="font-atelier text-3xl sm:text-[34px] text-[#F3F1E9] font-normal leading-tight mb-2 group-hover:text-white transition-colors">
            {destination.name}
          </h3>

          <p className="text-xs sm:text-sm text-[#A4ADA4] font-light leading-relaxed line-clamp-2 mb-5">
            {destination.description}
          </p>

          <div className="pt-3.5 border-t border-[rgba(200,173,128,0.18)] flex items-center justify-between">
            <span className="text-[11px] text-[#809587] truncate pr-2">
              {destination.bestSeason}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-sans uppercase tracking-[0.2em] text-[#C8AD80] group-hover:text-[#F3F1E9] transition-colors shrink-0">
              <span>Explore &amp; Book</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
