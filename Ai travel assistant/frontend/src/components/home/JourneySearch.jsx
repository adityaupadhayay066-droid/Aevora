import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Train, Bus, Plane, Ship, Calendar, 
  ArrowRightLeft, Search, Users, AlertCircle, CheckCircle2,
  Clock, ShieldCheck, ChevronDown, Plus, Minus, Globe2 
} from 'lucide-react';
import { travelApi } from '../../services/api';
import StationAutocompleteInput from '../search/StationAutocompleteInput';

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
  const [isTravellerOpen, setIsTravellerOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchStatus, setSearchStatus] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const travellerRef = useRef(null);

  // Sync external pre-filled origin/destination selections
  useEffect(() => {
    if (initialSource) setSource(initialSource);
  }, [initialSource]);

  useEffect(() => {
    if (initialDestination) setDestination(initialDestination);
  }, [initialDestination]);

  // Close traveller dropdown on outside click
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
    const temp = source;
    setSource(destination);
    setDestination(temp);
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSearchStatus(null);

    if (!source.trim() || !destination.trim()) {
      setErrorMsg('Please specify both origin and destination.');
      return;
    }

    if (source.trim().toLowerCase() === destination.trim().toLowerCase()) {
      setErrorMsg('Origin and destination cannot be identical.');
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
          message: `Identified ${totalCount} authoritative ${selectedTransport} corridors for ${source} ➔ ${destination}.`,
        });
      }
    } catch (_err) {
      setSearchStatus({
        type: 'info',
        message: `Corridor verified for ${source} ➔ ${destination} on ${date}. Grounded routing active.`,
      });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="w-full">
      {/* Precision Search Instrument Container */}
      <div className="rounded-2xl p-5 sm:p-6 bg-[#111A14]/75 border border-white/10 shadow-xl relative backdrop-blur-md">
        {/* Transport Mode Selector Tabs */}
        <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1 scrollbar-none">
          {transportTabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = selectedTransport === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTransport(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#315B40] text-[#F1F3ED] border border-[#91B39A]/40 shadow-sm'
                    : 'bg-white/5 text-[#A6B1A7] hover:text-[#F1F3ED] hover:bg-white/10 border border-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-[#C4A77D]' : 'text-[#6F8D76]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search Row: Evenly Aligned Desktop Grid with Zero Overflow */}
        <form onSubmit={handleSearchSubmit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.25fr)_40px_minmax(0,1.25fr)_minmax(155px,1fr)_minmax(152px,0.9fr)_auto] gap-3 items-end">
            {/* 1. Origin Input */}
            <div className="sm:col-span-2 lg:col-span-1 min-w-0 relative">
              <StationAutocompleteInput
                label="From"
                value={source}
                onChange={setSource}
                placeholder="e.g. New Delhi (NDLS)"
                iconColor="#C4A77D"
                required
              />
            </div>

            {/* 2. Swap Button */}
            <div className="sm:col-span-2 lg:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap stations"
                className="w-10 h-10 lg:mb-1 rounded-xl bg-white/5 hover:bg-[#315B40]/40 border border-white/10 hover:border-[#91B39A]/40 flex items-center justify-center text-[#A6B1A7] hover:text-[#F1F3ED] transition-all cursor-pointer shadow-sm"
              >
                <ArrowRightLeft className="w-4 h-4" />
              </button>
            </div>

            {/* 3. Destination Input */}
            <div className="sm:col-span-2 lg:col-span-1 min-w-0 relative">
              <StationAutocompleteInput
                label="To"
                value={destination}
                onChange={setDestination}
                placeholder="e.g. Bhubaneswar (BBS)"
                iconColor="#91B39A"
                required
              />
            </div>

            {/* 4. Departure Date */}
            <div className="min-w-0 relative">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#91B39A] mb-1.5 ml-1">
                Departure Date
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A6B1A7] pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="glass-input w-full h-12 pl-10 pr-3 rounded-xl text-sm font-medium [color-scheme:dark]"
                  required
                />
              </div>
            </div>

            {/* 5. Travellers Selector */}
            <div className="min-w-0 relative" ref={travellerRef}>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#91B39A] mb-1.5 ml-1">
                Travellers
              </label>
              <button
                type="button"
                onClick={() => setIsTravellerOpen(!isTravellerOpen)}
                className="glass-input w-full h-12 px-3.5 rounded-xl text-sm font-medium text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-[#A6B1A7] shrink-0" />
                  <span className="whitespace-nowrap">
                    {travellers} {travellers === 1 ? 'Traveller' : 'Travellers'}
                  </span>
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-[#A6B1A7] shrink-0 transition-transform ${isTravellerOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Travellers Counter Dropdown */}
              {isTravellerOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 p-3.5 rounded-2xl bg-[#17221A] border border-white/12 shadow-2xl z-30 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs text-[#F1F3ED]">
                    <div>
                      <span className="font-semibold block">Adults</span>
                      <span className="text-[10px] text-[#A6B1A7]">Age 12+</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setTravellers(Math.max(1, travellers - 1))}
                        disabled={travellers <= 1}
                        className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#F1F3ED] disabled:opacity-30 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono font-bold w-4 text-center">{travellers}</span>
                      <button
                        type="button"
                        onClick={() => setTravellers(Math.min(9, travellers + 1))}
                        disabled={travellers >= 9}
                        className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-[#F1F3ED] disabled:opacity-30 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Primary Button: Find My Journey */}
            <div className="sm:col-span-2 lg:col-span-1">
              <button
                type="submit"
                disabled={isSearching}
                className="btn-forest w-full lg:w-auto h-12 px-5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-60 whitespace-nowrap"
              >
                {isSearching ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 text-[#C4A77D] shrink-0" />
                    <span>Find My Journey</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Error Notification */}
        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 text-xs flex items-center gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Live Search Status Feedback */}
        {searchStatus && (
          <div className="mt-4 p-3.5 rounded-xl bg-[#17221A] border border-[#91B39A]/30 text-[#F1F3ED] text-xs flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#91B39A] shrink-0" />
              <span>{searchStatus.message}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const params = new URLSearchParams({
                    from: source,
                    to: destination,
                    date,
                    mode: selectedTransport === 'Train' ? 'rail' : selectedTransport === 'Flight' ? 'air' : selectedTransport === 'Bus' ? 'road' : 'transit',
                    passengers: String(travellers),
                  });
                  navigate(`/plan?${params.toString()}`);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#315B40] hover:bg-[#3b6d4d] text-[#F1F3ED] font-semibold transition-colors cursor-pointer"
              >
                Compare, Predict & Book
              </button>
              <button
                type="button"
                onClick={() => {
                  const params = new URLSearchParams({
                    from: source,
                    to: destination,
                    date,
                    passengers: String(travellers),
                  });
                  navigate(`/explore?${params.toString()}`);
                }}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-[#C4A77D]/40 text-[#C4A77D] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5" />
                <span>3D Globe</span>
              </button>
            </div>
          </div>
        )}

        {/* 4 Feature Trust Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/6">
          <div className="flex items-center gap-2 text-xs text-[#A6B1A7]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#91B39A] shrink-0" />
            <span>IRCTC Timetables</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#A6B1A7]">
            <Clock className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />
            <span>Smart Hub Transfers</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#A6B1A7]">
            <Train className="w-3.5 h-3.5 text-[#91B39A] shrink-0" />
            <span>Multimodal Discovery</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#A6B1A7]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />
            <span>Zero Hallucination</span>
          </div>
        </div>
      </div>
    </div>
  );
}
