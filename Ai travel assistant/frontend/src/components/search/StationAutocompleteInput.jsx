import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Bus, MapPin, Plane, Ship, Train } from 'lucide-react';
import { STATION_DIRECTORY } from '../../data/multiModalCatalog';
import { ALL_DESTINATION_GUIDES } from '../../data/destinationGuidesCatalog';
import { travelApi } from '../../services/api';

const FERRY_HUB_CODES = new Set(['IXZ', 'HVL', 'ERS', 'CSMT', 'MAO', 'MAA', 'HWH']);

function getModeHubScore(station, transportMode) {
  if (transportMode === 'Flight') return station.hasAirport ? 0 : 1;
  if (transportMode === 'Ferry') return FERRY_HUB_CODES.has(station.station_code) ? 0 : 1;
  return 0;
}

function formatSelectedLabel(station, transportMode, includeDestinations) {
  if (includeDestinations && station.isDestinationGuide) {
    return station.city || station.station_name;
  }
  if (transportMode === 'Flight' && station.hasAirport && station.airportCode) {
    return `${station.city || station.station_name} (${station.airportCode})`;
  }
  return `${station.city || station.station_name} (${station.station_code})`;
}

/**
 * Station / City / Airport / Terminal Lookup input with live backend search
 * and transport-mode-aware directory fallback.
 */
export default function StationAutocompleteInput({
  id,
  value,
  onChange,
  onSelectStation,
  placeholder = 'e.g. New Delhi (NDLS)',
  label,
  iconColor = '#CDB58F',
  required = false,
  compact = false,
  editorial = false,
  surface = 'default',
  transportMode = 'Train',
  includeDestinations = false,
  hasError = false,
  errorText = '',
}) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const ModeIcon = useMemo(() => {
    if (transportMode === 'Flight') return Plane;
    if (transportMode === 'Bus') return Bus;
    if (transportMode === 'Ferry') return Ship;
    return Train;
  }, [transportMode]);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setActiveIndex(-1);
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
            const sorted = [...res.data].sort(
              (a, b) => getModeHubScore(a, transportMode) - getModeHubScore(b, transportMode)
            );
            setSuggestions(sorted.slice(0, 8));
            setActiveIndex(-1);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback to local station directory
      }

      if (cancelled) return;
      const lower = q.toLowerCase();
      let pool = STATION_DIRECTORY;

      if (includeDestinations) {
        const destEntries = ALL_DESTINATION_GUIDES.map((g) => ({
          station_code: (g.id || g.name).slice(0, 4).toUpperCase(),
          station_name: g.name,
          city: g.name,
          state: g.region,
          isDestinationGuide: true,
        }));
        const seenNames = new Set();
        pool = [...destEntries, ...STATION_DIRECTORY].filter((item) => {
          const key = `${(item.city || '').toLowerCase()}-${item.station_code}`;
          if (seenNames.has(key)) return false;
          seenNames.add(key);
          return true;
        });
      } else if (transportMode === 'Flight') {
        pool = STATION_DIRECTORY.filter((s) => s.hasAirport);
      } else if (transportMode === 'Ferry') {
        pool = [...STATION_DIRECTORY].sort(
          (a, b) => getModeHubScore(a, 'Ferry') - getModeHubScore(b, 'Ferry')
        );
      }

      const filtered = lower
        ? pool.filter(
            (s) =>
              s.station_code.toLowerCase().includes(lower) ||
              s.station_name.toLowerCase().includes(lower) ||
              s.city.toLowerCase().includes(lower) ||
              (s.state && s.state.toLowerCase().includes(lower)) ||
              (s.airportCode && s.airportCode.toLowerCase().includes(lower))
          )
        : pool.slice(0, 7);

      setSuggestions(filtered.slice(0, 8));
      setActiveIndex(-1);
      setLoading(false);
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, open, transportMode, includeDestinations]);

  const handleSelect = (stn) => {
    const formatted = formatSelectedLabel(stn, transportMode, includeDestinations);
    onChange?.(formatted);
    onSelectStation?.(stn);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      handleSelect(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const inputId = id || (label ? `loc-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);

  return (
    <div className="relative min-w-0" ref={containerRef}>
      {label && (
        <label
          htmlFor={inputId}
          className={
            surface === 'command'
              ? 'block h-4 leading-4 text-[10px] font-mono font-medium uppercase tracking-[0.18em] text-[#B8BEC7] mb-1.5 truncate'
              : editorial
              ? 'block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate'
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
          id={inputId}
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange?.(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-invalid={hasError}
          className={`${
            compact
              ? 'atelier-input h-9 pl-8 pr-2.5 text-xs'
              : surface === 'command'
              ? `w-full h-11 pl-10 pr-3.5 rounded-md bg-[#060A10] border ${
                  hasError ? 'border-red-500/80' : 'border-white/[0.14] focus:border-[#C7AD85]'
                } focus:outline-none text-sm text-[#F5F3EF] placeholder:text-[#858D99] transition-colors`
              : editorial
              ? `w-full h-12 pl-10 pr-3.5 rounded-md bg-[#10141E] border ${
                  hasError ? 'border-red-500/80' : 'border-[#292E3A] focus:border-[#CDB58F]'
                } focus:outline-none text-sm text-[#F5F3EF] placeholder:text-[#9BA3B2]/60 transition-colors`
              : 'glass-input h-12 pl-10 pr-3.5 text-sm font-medium rounded-xl'
          } w-full`}
        />
      </div>

      {errorText && (
        <p className="mt-1 text-[11px] text-red-400" role="alert">
          {errorText}
        </p>
      )}

      {open && (suggestions.length > 0 || loading) && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 mt-1.5 z-50 ${
            compact ? 'rounded-[2px]' : surface === 'command' ? 'rounded-md' : editorial ? 'rounded-md' : 'rounded-xl'
          } bg-[#0B111A] border border-white/[0.16] shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden max-h-64 overflow-y-auto`}
        >
          {loading && suggestions.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-[#858D99] font-mono">
              Searching {transportMode.toLowerCase()} hubs...
            </div>
          ) : (
            suggestions.map((stn, idx) => {
              const displayCode =
                transportMode === 'Flight' && stn.airportCode ? stn.airportCode : stn.station_code;
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={`${stn.station_code}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onClick={() => handleSelect(stn)}
                  className={`w-full text-left px-3.5 py-2.5 border-b border-white/[0.06] last:border-b-0 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isHighlighted ? 'bg-[#131C2A]' : 'hover:bg-[#101824]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-semibold text-[#C7AD85]">
                        {displayCode}
                      </span>
                      <span className="text-xs font-medium text-[#F5F3EF] truncate">
                        {transportMode === 'Bus'
                          ? `${stn.city} Bus Terminal`
                          : transportMode === 'Ferry'
                          ? stn.station_name.includes('Jetty')
                            ? stn.station_name
                            : `${stn.city} Port / Jetty`
                          : stn.station_name}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#858D99] truncate mt-0.5">
                      {stn.city}
                      {stn.state ? `, ${stn.state}` : ''}
                      {transportMode === 'Train' && stn.platforms
                        ? ` • ${stn.platforms} platforms`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[#C7AD85]/80">
                    <ModeIcon className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
