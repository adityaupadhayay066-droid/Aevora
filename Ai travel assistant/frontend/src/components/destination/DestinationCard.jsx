import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, Calendar, Check, Compass, MapPin } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useSavedDestinations } from '../../hooks/useSavedDestinations';

export default function DestinationCard({ destination, onSelect, className = '' }) {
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
      className={`group h-full rounded-xl overflow-hidden bg-[#0B111A] border border-white/[0.10] hover:border-[#C8AD80]/55 flex flex-col justify-between select-none transition-colors duration-300 shadow-lg ${className}`}
    >
      {/* Clean Framed Destination Photograph */}
      <div className="relative h-52 bg-[#070A10] overflow-hidden">
        <Link
          to={destination.slug}
          onClick={() => onSelect && onSelect(destination)}
          className="block w-full h-full"
        >
          <img
            src={destination.image}
            alt={`${destination.name} — ${destination.region}`}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className={`w-full h-full object-cover ${
              reducedMotion
                ? ''
                : 'transition-transform duration-700 ease-out group-hover:scale-105'
            }`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-transparent to-black/30"
          />
        </Link>

        <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#05080D]/80 backdrop-blur-sm border border-white/15 text-[10px] uppercase tracking-[0.15em] text-[#F3F1E9]">
          <MapPin className="w-3 h-3 text-[#C8AD80] shrink-0" />
          <span>{destination.region}</span>
        </span>

        <button
          type="button"
          onClick={toggleSave}
          aria-label={isSaved ? 'Saved destination' : 'Save destination'}
          className={`absolute top-3 right-3 w-8 h-8 rounded-full backdrop-blur-sm border flex items-center justify-center transition-colors cursor-pointer ${
            isSaved
              ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80]'
              : 'bg-[#05080D]/75 text-[#F3F1E9] border-white/15 hover:border-[#C8AD80]'
          }`}
        >
          {isSaved ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <Bookmark className="w-3.5 h-3.5 text-[#C8AD80]" />
          )}
        </button>
      </div>

      {/* Structured High-Contrast Editorial Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] block">
            {primaryCategory}
          </span>

          <Link
            to={destination.slug}
            onClick={() => onSelect && onSelect(destination)}
            className="block"
          >
            <h3 className="font-atelier text-2xl text-[#F3F1E9] font-normal leading-tight group-hover:text-[#C8AD80] transition-colors">
              {destination.name}
            </h3>
          </Link>

          <p className="text-xs text-[#A4A6AA] font-light leading-relaxed line-clamp-2">
            {destination.description}
          </p>
        </div>

        <div className="space-y-3 pt-3 border-t border-white/[0.08]">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E95A2]">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] shrink-0" />
              <span className="truncate">{destination.bestSeason}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 truncate max-w-[46%]">
              <Compass className="w-3.5 h-3.5 text-[#C8AD80] shrink-0" />
              <span className="truncate">{destination.duration}</span>
            </span>
          </div>

          <Link
            to={destination.slug}
            onClick={() => onSelect && onSelect(destination)}
            className="w-full py-2.5 px-3 rounded-lg bg-[#070B11] hover:bg-[#C8AD80] border border-white/[0.10] hover:border-[#C8AD80] text-[#F3F1E9] hover:text-[#080E0B] text-[10.5px] font-sans font-medium uppercase tracking-[0.18em] inline-flex items-center justify-between transition-colors"
          >
            <span>Explore &amp; Book</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
