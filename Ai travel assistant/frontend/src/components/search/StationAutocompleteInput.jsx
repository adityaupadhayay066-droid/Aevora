import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Plane, Train } from 'lucide-react';
import { STATION_DIRECTORY } from '../../data/multiModalCatalog';
import { travelApi } from '../../services/api';

/**
 * Station / City / Hub Lookup input with live backend station search and
 * instant local directory fallback.
 */
export default function StationAutocompleteInput({
  value,
  onChange,
  onSelectStation,
  placeholder = 'e.g. New Delhi (NDLS)',
  label,
  iconColor = '#C4A77D',
  required = false,
  compact = false,
  editorial = false,
}) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    const q = String(value || '').trim();

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        if (q.length >= 2) {
          const res = await travelApi.searchStations(q);
          if (!cancelled && Array.isArray(res?.data) && res.data.length > 0) {
            setSuggestions(res.data.slice(0, 8));
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback to local station directory
      }

      if (cancelled) return;
      const lower = q.toLowerCase();
      const filtered = lower
        ? STATION_DIRECTORY.filter(
            (s) =>
              s.station_code.toLowerCase().includes(lower) ||
              s.station_name.toLowerCase().includes(lower) ||
              s.city.toLowerCase().includes(lower) ||
              s.state.toLowerCase().includes(lower)
          )
        : STATION_DIRECTORY.slice(0, 6);
      setSuggestions(filtered.slice(0, 8));
      setLoading(false);
    }, 160);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, open]);

  return (
    <div className="relative min-w-0" ref={containerRef}>
      {label && (
        <label
          className={
            editorial
              ? 'block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5'
              : 'block text-[11px] font-semibold uppercase tracking-wider text-[#91B39A] mb-1.5 ml-1'
          }
        >
          {label}
        </label>
      )}
      <div className="relative">
        <MapPin
          className={`absolute ${compact ? 'left-2.5 w-3.5 h-3.5' : 'left-3.5 w-4 h-4'} top-1/2 -translate-y-1/2 pointer-events-none`}
          style={{ color: iconColor }}
        />
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange?.(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          required={required}
          autoComplete="off"
          className={`${
            compact
              ? 'atelier-input h-9 pl-8 pr-2.5 text-xs'
              : editorial
              ? 'w-full h-12 pl-10 pr-3.5 rounded-[2px] bg-[#0B111A] border border-white/[0.18] focus:border-[#C7AD85] focus:outline-none text-sm text-white placeholder:text-[#858D99]'
              : 'glass-input h-12 pl-10 pr-3.5 text-sm font-medium rounded-xl'
          } w-full`}
        />
      </div>

      {open && (suggestions.length > 0 || loading) && (
        <div className={`absolute left-0 right-0 mt-1.5 z-50 ${compact ? 'rounded-[2px]' : 'rounded-xl'} bg-[#0B100D]/95 backdrop-blur-xl border border-[#C4A77D]/30 shadow-2xl overflow-hidden max-h-64 overflow-y-auto`}>
          {loading && suggestions.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-[#8F9E93] font-mono">
              Resolving stations & hubs...
            </div>
          ) : (
            suggestions.map((stn) => (
              <button
                key={stn.station_code}
                type="button"
                onClick={() => {
                  const formatted = `${stn.city || stn.station_name} (${stn.station_code})`;
                  onChange?.(formatted);
                  onSelectStation?.(stn);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 hover:bg-[#17221A] border-b border-white/5 last:border-b-0 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono font-bold text-[#C4A77D]">
                      {stn.station_code}
                    </span>
                    <span className="text-xs font-medium text-[#F1F3ED] truncate">
                      {stn.station_name}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#8F9E93] truncate">
                    {stn.city}{stn.state ? `, ${stn.state}` : ''}
                    {stn.platforms ? ` • ${stn.platforms} platforms` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0 text-[#91B39A]">
                  <Train className="w-3 h-3" />
                  {stn.hasAirport && <Plane className="w-3 h-3 text-[#C4A77D]" />}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
