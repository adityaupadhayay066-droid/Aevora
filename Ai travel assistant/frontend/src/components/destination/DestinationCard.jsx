import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Check, MapPin } from 'lucide-react';

export default function DestinationCard({ destination, onSelect, className = '', heightClass = '' }) {
  const cardRef = useRef(null);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    // Subtle restrained perspective tilt (-6.5deg to +6.5deg)
    const rX = -((y - centerY) / centerY) * 6.5;
    const rY = ((x - centerX) / centerX) * 6.5;

    setRotateX(rX);
    setRotateY(rY);
    setGlare({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
      opacity: 0.14,
    });
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
    setGlare({ x: 50, y: 50, opacity: 0 });
  };

  const toggleSave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsSaved(!isSaved);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(0)`,
        transition: rotateX === 0 ? 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)' : 'transform 0.08s ease-out',
      }}
      className={`group relative rounded-3xl overflow-hidden bg-[#17221A] border border-white/10 hover:border-[#91B39A]/45 flex flex-col justify-between p-6 sm:p-7 select-none shadow-xl transition-all duration-300 ${heightClass || 'min-h-[380px]'} ${className}`}
    >
      {/* High-Resolution Scenic Image Background with Slow Hover Zoom */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 ease-out group-hover:scale-108"
        style={{ backgroundImage: `url('${destination.image}')` }}
      />

      {/* Deep Natural Vignette Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-[#0B100D]/55 to-[#0B100D]/15 opacity-90 group-hover:opacity-85 transition-opacity" />

      {/* Gentle Specular Glare Tracking Cursor */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255, 255, 255, ${glare.opacity}), transparent 65%)`,
        }}
      />

      {/* Top Meta: Region Pill & Save Button */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111A14]/85 backdrop-blur-md border border-white/10 text-xs text-[#91B39A] font-medium">
          <MapPin className="w-3.5 h-3.5 text-[#C4A77D]" />
          <span>{destination.country}</span>
        </div>

        {/* Save Bookmark Toggle */}
        <button
          type="button"
          onClick={toggleSave}
          aria-label={isSaved ? 'Saved to bookmarks' : 'Save destination'}
          className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all cursor-pointer ${
            isSaved
              ? 'bg-[#315B40] text-white border-[#91B39A]/60 shadow-[0_0_12px_rgba(49,91,64,0.6)]'
              : 'bg-black/40 text-white/80 hover:text-white border-white/15 hover:bg-black/60'
          }`}
        >
          {isSaved ? <Check className="w-4 h-4 text-white" /> : <Bookmark className="w-4 h-4 text-[#C4A77D]" />}
        </button>
      </div>

      {/* Bottom Content Area */}
      <div className="relative z-10 flex flex-col pt-16">
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C4A77D] font-semibold mb-1">
          {destination.editorialTag}
        </span>

        <h4 className="font-editorial italic text-2xl sm:text-3xl text-[#F1F3ED] mb-2 leading-tight group-hover:text-white transition-colors">
          {destination.name}
        </h4>

        <p className="text-xs sm:text-sm text-[#A6B1A7] font-sans font-light leading-relaxed line-clamp-2 mb-4 group-hover:text-[#D4DDD6] transition-colors">
          {destination.description}
        </p>

        {/* Explore Interaction Footer */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between">
          <span className="text-xs text-[#8F9E93]">{destination.region}</span>

          <Link
            to={destination.slug}
            onClick={() => onSelect && onSelect(destination)}
            className="text-xs font-semibold text-[#91B39A] group-hover:text-white flex items-center gap-1 transition-colors"
          >
            <span>Explore</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </div>
  );
}
