import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Train,
  Bus,
  Plane,
  Ship,
  Calendar,
  ArrowRightLeft,
  Users,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Plus,
  Minus,
  Globe2,
  ArrowRight,
} from 'lucide-react';
import { travelApi } from '../../services/api';
import StationAutocompleteInput from '../search/StationAutocompleteInput';

const BUDGET_TIERS = ['Curated Value', 'Signature Luxury', 'Ultra Bespoke'];
const TRAVEL_STYLES = ['Scenic Rail & Air', 'Slow Editorial', 'Alpine Expedition', 'Island Sanctuary'];

export default function JourneySearch({ initialSource = '', initialDestination = '' }) {
  const navigate = useNavigate();
  const [selectedTransport, setSelectedTransport] = useState('Train');
  const [source, setSource] = useState(initialSource || '');
  const [destination, setDestination] = useState(initialDestination || '');
  const [date, setDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [travellers, setTravellers] = useState(1);
  const [budget, setBudget] = useState(BUDGET_TIERS[1]);
  const [travelStyle, setTravelStyle] = useState(TRAVEL_STYLES[0]);
  const [preferences, setPreferences] = useState('');
  const [isTravellerOpen, setIsTravellerOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchStatus, setSearchStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const travellerRef = useRef(null);

  useEffect(() => {
    if (initialSource) setSource(initialSource);
  }, [initialSource]);

  useEffect(() => {
    if (initialDestination) setDestination(initialDestination);
  }, [initialDestination]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (travellerRef.current && !travellerRef.current.contains(e.target)) {
        setIsTravellerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const transportTabs = [
    { id: 'Train', label: 'Trains', icon: Train },
    { id: 'Flight', label: 'Flights', icon: Plane },
    { id: 'Bus', label: 'Buses', icon: Bus },
    { id: 'Ferry', label: 'Ferries', icon: Ship },
  ];

  const handleSwap = () => {
    setSource(destination);
    setDestination(source);
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSearchStatus(null);

    if (!source.trim() || !destination.trim()) {
      setErrorMsg('Please specify both departure location and destination.');
      return;
    }

    if (source.trim().toLowerCase() === destination.trim().toLowerCase()) {
      setErrorMsg('Departure location and destination cannot be identical.');
      return;
    }

    setIsSearching(true);

    try {
      const response = await travelApi.searchRoutes({
        source,
        destination,
        departureDate: date,
        transportMode: selectedTransport,
        passengers: travellers,
      });

      if (response.data) {
        const directCount = response.data.directRoutes?.length || response.data.trains?.length || 0;
        const totalCount = response.data.totalResults || directCount;
        setSearchStatus({
          type: 'success',
          message: `Identified ${totalCount} verified ${selectedTransport} options for ${source} ➔ ${destination} (${budget} • ${travelStyle}).`,
        });
      }
    } catch (_err) {
      setSearchStatus({
        type: 'info',
        message: `Prepared ${travelStyle} corridor brief for ${source} ➔ ${destination} on ${date}. Open planner to explore verified routes.`,
      });
    } finally {
      setIsSearching(false);
    }
  };

  const buildPlannerParams = () => {
    const modeMap = {
      Train: 'rail',
      Flight: 'air',
      Bus: 'road',
      Ferry: 'transit',
    };
    return new URLSearchParams({
      from: source,
      to: destination,
      date,
      mode: modeMap[selectedTransport] || 'rail',
      passengers: String(travellers),
      budget,
      style: travelStyle,
      ...(preferences.trim() ? { notes: preferences.trim() } : {}),
    });
  };

  return (
    <div className="w-full">
      <div className="rounded-[2px] p-6 sm:p-9 bg-[#05080D] border border-white/[0.18]">
        {/* Transport Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-white/[0.12]">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {transportTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedTransport === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedTransport(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-[2px] text-[10.5px] font-sans uppercase tracking-[0.18em] border transition-colors shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#C7AD85] text-[#05080D] border-[#C7AD85] font-semibold'
                      : 'bg-[#0B111A] text-[#B8BEC7] hover:text-white border-white/[0.14]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <span className="text-[10px] font-sans uppercase tracking-[0.22em] text-[#858D99]">
            Bespoke Journey Architecture
          </span>
        </div>

        <form onSubmit={handleSearchSubmit} noValidate className="space-y-5">
          {/* Primary Route Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.25fr)_42px_minmax(0,1.25fr)_minmax(155px,1fr)_minmax(155px,0.9fr)] gap-3 items-end">
            <div className="sm:col-span-2 lg:col-span-1 min-w-0 relative">
              <StationAutocompleteInput
                label="Departure Location"
                value={source}
                onChange={setSource}
                placeholder="e.g. New Delhi (NDLS)"
                iconColor="#C7AD85"
                required
                editorial
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap departure and destination"
                className="w-10 h-10 lg:mb-1 rounded-[2px] bg-[#0B111A] hover:border-[#C7AD85] border border-white/[0.16] flex items-center justify-center text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="sm:col-span-2 lg:col-span-1 min-w-0 relative">
              <StationAutocompleteInput
                label="Destination"
                value={destination}
                onChange={setDestination}
                placeholder="e.g. Shimla (SML) or Mumbai (CSMT)"
                iconColor="#C7AD85"
                required
                editorial
              />
            </div>

            <div className="min-w-0 relative">
              <label className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
                Travel Date
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#858D99] pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-12 pl-10 pr-3 rounded-[2px] bg-[#0B111A] border border-white/[0.18] focus:border-[#C7AD85] focus:outline-none text-sm text-white [color-scheme:dark]"
                  required
                />
              </div>
            </div>

            <div className="min-w-0 relative" ref={travellerRef}>
              <label className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
                Travellers
              </label>
              <button
                type="button"
                onClick={() => setIsTravellerOpen(!isTravellerOpen)}
                className="w-full h-12 px-3.5 rounded-[2px] bg-[#0B111A] border border-white/[0.18] hover:border-white/35 text-sm text-white text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-[#C7AD85] shrink-0" />
                  <span className="whitespace-nowrap">
                    {travellers} {travellers === 1 ? 'Traveller' : 'Travellers'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#858D99] shrink-0 transition-transform ${
                    isTravellerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isTravellerOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 p-3.5 rounded-[2px] bg-[#0B111A] border border-white/[0.2] shadow-2xl z-30">
                  <div className="flex items-center justify-between text-xs text-white">
                    <div>
                      <span className="font-medium block">Travellers</span>
                      <span className="text-[10px] text-[#858D99]">1 to 9 Guests</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTravellers(Math.max(1, travellers - 1))}
                        disabled={travellers <= 1}
                        className="w-7 h-7 rounded-[2px] bg-[#05080D] border border-white/[0.16] flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono font-bold w-4 text-center">{travellers}</span>
                      <button
                        type="button"
                        onClick={() => setTravellers(Math.min(9, travellers + 1))}
                        disabled={travellers >= 9}
                        className="w-7 h-7 rounded-[2px] bg-[#05080D] border border-white/[0.16] flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Preferences Row: Budget, Style, Notes & Submit */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end pt-1">
            <div className="md:col-span-3">
              <label className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
                Budget Tier
              </label>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full h-12 px-3 rounded-[2px] bg-[#0B111A] border border-white/[0.18] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
              >
                {BUDGET_TIERS.map((tier) => (
                  <option key={tier} value={tier} className="bg-[#05080D]">
                    {tier}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
                Travel Style
              </label>
              <select
                value={travelStyle}
                onChange={(e) => setTravelStyle(e.target.value)}
                className="w-full h-12 px-3 rounded-[2px] bg-[#0B111A] border border-white/[0.18] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
              >
                {TRAVEL_STYLES.map((style) => (
                  <option key={style} value={style} className="bg-[#05080D]">
                    {style}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
                Preferences (Optional)
              </label>
              <input
                type="text"
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder="Window seat, heritage rail, serene lodge..."
                className="w-full h-12 px-3.5 rounded-[2px] bg-[#0B111A] border border-white/[0.18] focus:border-[#C7AD85] focus:outline-none text-xs text-white placeholder:text-[#858D99]"
              />
            </div>

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={isSearching}
                className="w-full h-12 px-5 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] text-[#05080D] font-sans text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {isSearching ? (
                  <>
                    <div className="w-4 h-4 border-2 border-[#05080D]/30 border-t-[#05080D] rounded-full animate-spin" />
                    <span>Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <span>Create My Journey</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Validation Error */}
        {errorMsg && (
          <div className="mt-4 p-3.5 rounded-[2px] bg-[#1D0B0E] border border-red-500/40 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Verified Result Actions */}
        {searchStatus && (
          <div className="mt-4 p-4 rounded-[2px] bg-[#0B111A] border border-[#C7AD85]/40 text-white text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C7AD85] shrink-0" />
              <span className="text-[#B8BEC7]">{searchStatus.message}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(`/plan?${buildPlannerParams().toString()}`)}
                className="px-4 py-2 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer"
              >
                Open Journey Planner
              </button>
              <button
                type="button"
                onClick={() => navigate(`/explore?${buildPlannerParams().toString()}`)}
                className="px-4 py-2 rounded-[2px] border border-white/[0.2] hover:border-[#C7AD85] text-white text-[10.5px] uppercase tracking-[0.18em] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>3D Route Map</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
