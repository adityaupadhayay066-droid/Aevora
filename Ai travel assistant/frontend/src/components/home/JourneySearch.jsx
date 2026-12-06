import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  ChevronDown,
  Plus,
  Minus,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { travelApi } from '../../services/api';
import StationAutocompleteInput from '../search/StationAutocompleteInput';

const BUDGET_TIERS = ['Budget', 'Economy', 'Premium', 'Luxury'];

const TRAIN_QUOTAS = [
  { value: 'GENERAL', label: 'GENERAL' },
  { value: 'LADIES', label: 'LADIES' },
  { value: 'LOWER_BERTH_SR_CITIZEN', label: 'LOWER BERTH / SR. CITIZEN' },
  { value: 'TATKAL', label: 'TATKAL' },
  { value: 'PREMIUM_TATKAL', label: 'PREMIUM TATKAL' },
  { value: 'DIVYAANG', label: 'DIVYAANG' },
];

const TRAIN_CONCESSIONS = [
  { value: 'None', label: 'None' },
  { value: 'Senior Citizen', label: 'Senior Citizen' },
  { value: 'Student', label: 'Student' },
  { value: 'Person With Disability', label: 'Person With Disability' },
  { value: 'Railway Pass', label: 'Railway Pass' },
];

const TRANSPORT_CONFIG = {
  Train: {
    id: 'Train',
    label: 'Trains',
    plannerMode: 'rail',
    icon: Train,
    sourceLabel: 'Departure Station',
    destLabel: 'Arrival Station',
    sourcePlaceholder: 'e.g. New Delhi (NDLS)',
    destPlaceholder: 'e.g. Shimla (SML) or Mumbai (CSMT)',
    classLabel: 'Class',
    classOptions: [
      'All Classes',
      '1A First AC',
      '2A Tier AC',
      '3A Economy AC',
      'Executive Chair (EC)',
      'Chair Car (CC)',
      'Sleeper (SL)',
    ],
    travelStyles: [
      'Scenic Journey',
      'Fastest Route',
      'Comfortable Travel',
      'Most Affordable',
      'Adventure Experience',
    ],
    preferencesPlaceholder: 'Lower berth, window seat, overnight express...',
    supportsInfants: true,
  },
  Flight: {
    id: 'Flight',
    label: 'Flights',
    plannerMode: 'air',
    icon: Plane,
    sourceLabel: 'Departure Airport',
    destLabel: 'Arrival Airport',
    sourcePlaceholder: 'e.g. New Delhi (DEL)',
    destPlaceholder: 'e.g. Leh (IXL) or Goa (GOI)',
    classLabel: 'Cabin Class',
    classOptions: ['Economy', 'Premium Economy', 'Business', 'First Class'],
    travelStyles: [
      'Fastest Route',
      'Comfortable Travel',
      'Scenic Journey',
      'Most Affordable',
      'Adventure Experience',
    ],
    preferencesPlaceholder: 'Non-stop flight, window seat, extra legroom...',
    supportsInfants: true,
  },
  Bus: {
    id: 'Bus',
    label: 'Buses',
    plannerMode: 'road',
    icon: Bus,
    sourceLabel: 'Boarding Terminal',
    destLabel: 'Drop-off Terminal',
    sourcePlaceholder: 'e.g. New Delhi (NDLS)',
    destPlaceholder: 'e.g. Shimla (SML)',
    classLabel: 'Coach Type',
    classOptions: ['Volvo AC Sleeper', 'AC Seater', 'Luxury Semi-Sleeper', 'Express Non-AC'],
    travelStyles: [
      'Most Affordable',
      'Comfortable Travel',
      'Scenic Journey',
      'Fastest Route',
      'Adventure Experience',
    ],
    preferencesPlaceholder: 'Single sleeper, front row, overnight coach...',
    supportsInfants: false,
  },
  Ferry: {
    id: 'Ferry',
    label: 'Ferries',
    plannerMode: 'transit',
    icon: Ship,
    sourceLabel: 'Departure Port / Jetty',
    destLabel: 'Arrival Port / Jetty',
    sourcePlaceholder: 'e.g. Port Blair (IXZ)',
    destPlaceholder: 'e.g. Havelock Island (HVL)',
    classLabel: 'Vessel Deck',
    classOptions: ['Premium Cruise', 'High-Speed Catamaran', 'Standard Deck', 'Private Cabin'],
    travelStyles: [
      'Scenic Journey',
      'Comfortable Travel',
      'Fastest Route',
      'Adventure Experience',
      'Most Affordable',
    ],
    preferencesPlaceholder: 'Upper deck view, morning sailing, calm waters...',
    supportsInfants: true,
  },
};

const TRANSPORT_TABS = [
  TRANSPORT_CONFIG.Train,
  TRANSPORT_CONFIG.Flight,
  TRANSPORT_CONFIG.Bus,
  TRANSPORT_CONFIG.Ferry,
];

function getLocalDateISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatReadableDate(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function JourneySearch({ initialSource = '', initialDestination = '' }) {
  const navigate = useNavigate();

  const todayISO = useMemo(() => getLocalDateISO(0), []);
  const [selectedTransport, setSelectedTransport] = useState('Train');
  const [source, setSource] = useState(initialSource || '');
  const [destination, setDestination] = useState(initialDestination || '');
  const [date, setDate] = useState(() => getLocalDateISO(1));

  const [passengers, setPassengers] = useState({ adults: 1, children: 0, infants: 0 });
  const [isTravellerOpen, setIsTravellerOpen] = useState(false);

  const [budget, setBudget] = useState('Premium');
  const [travelClass, setTravelClass] = useState(TRANSPORT_CONFIG.Train.classOptions[0]);
  const [travelStyle, setTravelStyle] = useState(TRANSPORT_CONFIG.Train.travelStyles[0]);
  const [quota, setQuota] = useState('GENERAL');
  const [concession, setConcession] = useState('None');
  const [flexibleDate, setFlexibleDate] = useState(false);
  const [preferences, setPreferences] = useState('');

  const [isSearching, setIsSearching] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');

  const travellerRef = useRef(null);
  const modeConfig = TRANSPORT_CONFIG[selectedTransport];
  const totalTravellers = passengers.adults + passengers.children + passengers.infants;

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
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsTravellerOpen(false);
    };
    document.addEventListener('pointerdown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleTabChange = (modeId) => {
    const nextConfig = TRANSPORT_CONFIG[modeId];
    setSelectedTransport(modeId);
    setTravelClass(nextConfig.classOptions[0]);
    if (!nextConfig.travelStyles.includes(travelStyle)) {
      setTravelStyle(nextConfig.travelStyles[0]);
    }
    if (!nextConfig.supportsInfants && passengers.infants > 0) {
      setPassengers((prev) => ({ ...prev, infants: 0 }));
    }
    if (modeId !== 'Train') {
      setQuota('GENERAL');
      setConcession('None');
    }
    setErrorMsg('');
    setFieldErrors({});
  };

  const handleSwap = () => {
    setSource(destination);
    setDestination(source);
    setFieldErrors((prev) => ({ ...prev, source: undefined, destination: undefined }));
    setErrorMsg('');
  };

  const updatePassenger = (key, delta) => {
    setPassengers((prev) => {
      const next = { ...prev, [key]: prev[key] + delta };
      if (next.adults < 1 || next.children < 0 || next.infants < 0) return prev;
      if (next.infants > next.adults) return prev;
      const sum = next.adults + next.children + next.infants;
      if (sum < 1 || sum > 9) return prev;
      return next;
    });
  };

  const travellerSummary = useMemo(() => {
    const parts = [`${passengers.adults} ${passengers.adults === 1 ? 'Adult' : 'Adults'}`];
    if (passengers.children > 0) {
      parts.push(`${passengers.children} ${passengers.children === 1 ? 'Child' : 'Children'}`);
    }
    if (passengers.infants > 0) {
      parts.push(`${passengers.infants} ${passengers.infants === 1 ? 'Infant' : 'Infants'}`);
    }
    return parts.join(', ');
  }, [passengers]);

  const validateForm = () => {
    const errors = {};
    const trimmedSource = source.trim();
    const trimmedDest = destination.trim();

    if (!trimmedSource) {
      errors.source = `Please enter a ${modeConfig.sourceLabel.toLowerCase()}.`;
    }
    if (!trimmedDest) {
      errors.destination = `Please enter a ${modeConfig.destLabel.toLowerCase()}.`;
    }
    if (trimmedSource && trimmedDest && trimmedSource.toLowerCase() === trimmedDest.toLowerCase()) {
      errors.destination = 'Departure and destination cannot be the same.';
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      errors.date = 'Please select a valid travel date.';
    } else if (date < todayISO) {
      errors.date = 'Travel date cannot be in the past.';
    }
    if (totalTravellers < 1 || totalTravellers > 9 || passengers.adults < 1) {
      errors.travellers = 'Select between 1 and 9 travellers (at least 1 adult).';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMsg(Object.values(errors)[0]);
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (isSearching) return;
    if (!validateForm()) return;

    setIsSearching(true);
    setErrorMsg('');

    try {
      const response = await travelApi.searchRoutes({
        source: source.trim(),
        destination: destination.trim(),
        departureDate: date,
        transportMode: selectedTransport,
        passengers: totalTravellers,
      });

      const params = new URLSearchParams({
        from: source.trim(),
        to: destination.trim(),
        date,
        mode: modeConfig.plannerMode,
        passengers: String(totalTravellers),
        adults: String(passengers.adults),
        children: String(passengers.children),
        infants: String(passengers.infants),
        budget,
        class: travelClass,
        style: travelStyle,
        ...(selectedTransport === 'Train' ? { quota, concession } : {}),
        ...(flexibleDate ? { flexibleDate: 'true' } : {}),
        ...(preferences.trim() ? { notes: preferences.trim() } : {}),
      });

      navigate(`/plan?${params.toString()}`, {
        state: {
          preloadedSearch: response?.data || null,
        },
      });
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'Unable to search routes right now. Please verify your connection and try again.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const formattedDate = formatReadableDate(date);

  return (
    <div className="w-full">
      <div className="rounded-lg p-5 sm:p-7 lg:p-8 bg-[#080B11] border border-[#292E3A] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        {/* Header & Transportation Mode Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 mb-6 border-b border-[#292E3A]">
          <div
            role="tablist"
            aria-label="Transportation Mode"
            className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0"
          >
            {TRANSPORT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedTransport === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabChange(tab.id)}
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-md text-[11px] font-sans uppercase tracking-[0.16em] border transition-colors shrink-0 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#CDB58F] ${
                    isSelected
                      ? 'bg-[#CDB58F] text-[#080B11] border-[#CDB58F] font-semibold'
                      : 'bg-[#10141E] text-[#9BA3B2] hover:text-[#F5F3EF] border-[#292E3A] hover:border-[#CDB58F]/45'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <span className="text-[10px] font-sans uppercase tracking-[0.22em] text-[#9BA3B2] shrink-0">
            {modeConfig.label} Search &bull; Verified Corridors
          </span>
        </div>

        <form onSubmit={handleSearchSubmit} noValidate className="space-y-4">
          {/* Primary Row: Departure, Swap, Destination, Date, Travellers */}
          <div className="grid grid-cols-1 md:grid-cols-12 xl:grid-cols-[minmax(0,1.25fr)_40px_minmax(0,1.25fr)_minmax(185px,0.95fr)_minmax(195px,1fr)] gap-3 items-start">
            <div className="md:col-span-5 xl:col-span-1 min-w-0">
              <StationAutocompleteInput
                id="journey-source"
                label={modeConfig.sourceLabel}
                value={source}
                onChange={(val) => {
                  setSource(val);
                  if (fieldErrors.source) {
                    setFieldErrors((prev) => ({ ...prev, source: undefined }));
                  }
                  setErrorMsg('');
                }}
                placeholder={modeConfig.sourcePlaceholder}
                iconColor="#CDB58F"
                transportMode={selectedTransport}
                hasError={Boolean(fieldErrors.source)}
                required
                editorial
              />
            </div>

            <div className="md:col-span-2 xl:col-span-1 flex justify-center md:mt-[22px]">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap departure and destination"
                title="Swap locations"
                className="w-10 h-10 xl:h-12 xl:w-10 rounded-md bg-[#10141E] hover:border-[#CDB58F] border border-[#292E3A] flex items-center justify-center text-[#9BA3B2] hover:text-[#F5F3EF] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#CDB58F]"
              >
                <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0 transition-transform" />
              </button>
            </div>

            <div className="md:col-span-5 xl:col-span-1 min-w-0">
              <StationAutocompleteInput
                id="journey-destination"
                label={modeConfig.destLabel}
                value={destination}
                onChange={(val) => {
                  setDestination(val);
                  if (fieldErrors.destination) {
                    setFieldErrors((prev) => ({ ...prev, destination: undefined }));
                  }
                  setErrorMsg('');
                }}
                placeholder={modeConfig.destPlaceholder}
                iconColor="#CDB58F"
                transportMode={selectedTransport}
                hasError={Boolean(fieldErrors.destination)}
                required
                editorial
              />
            </div>

            {/* Travel Date */}
            <div className="md:col-span-6 xl:col-span-1 min-w-0">
              <label
                htmlFor="journey-date"
                className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
              >
                Travel Date
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#CDB58F] pointer-events-none" />
                <input
                  id="journey-date"
                  type="date"
                  min={todayISO}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (fieldErrors.date) {
                      setFieldErrors((prev) => ({ ...prev, date: undefined }));
                    }
                    setErrorMsg('');
                  }}
                  aria-invalid={Boolean(fieldErrors.date)}
                  className={`w-full h-12 pl-10 pr-3 rounded-md bg-[#10141E] border ${
                    fieldErrors.date ? 'border-red-500/80' : 'border-[#292E3A] focus:border-[#CDB58F]'
                  } focus:outline-none text-sm text-[#F5F3EF] [color-scheme:dark] transition-colors`}
                  required
                />
              </div>
              {formattedDate && (
                <p className="mt-1 text-[11px] font-mono text-[#CDB58F]/90 truncate">
                  {formattedDate}
                </p>
              )}
            </div>

            {/* Travellers Selector */}
            <div className="md:col-span-6 xl:col-span-1 min-w-0 relative" ref={travellerRef}>
              <label
                htmlFor="journey-travellers-btn"
                className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
              >
                Travellers
              </label>
              <button
                id="journey-travellers-btn"
                type="button"
                aria-expanded={isTravellerOpen}
                aria-haspopup="dialog"
                onClick={() => setIsTravellerOpen((v) => !v)}
                className={`w-full h-12 px-3.5 rounded-md bg-[#10141E] border ${
                  isTravellerOpen ? 'border-[#CDB58F]' : 'border-[#292E3A] hover:border-[#CDB58F]/50'
                } text-sm text-[#F5F3EF] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#CDB58F]`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-[#CDB58F] shrink-0" />
                  <span className="truncate">{travellerSummary}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#9BA3B2] shrink-0 transition-transform duration-200 ${
                    isTravellerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isTravellerOpen && (
                <div
                  role="dialog"
                  aria-label="Select travellers"
                  className="absolute top-full left-0 right-0 sm:min-w-[270px] sm:left-auto mt-2 p-4 rounded-md bg-[#0D1018] border border-[#292E3A] shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-40 space-y-3"
                >
                  {[
                    { key: 'adults', label: 'Adults', sub: '12+ yrs', min: 1 },
                    { key: 'children', label: 'Children', sub: '2–11 yrs', min: 0 },
                    ...(modeConfig.supportsInfants
                      ? [{ key: 'infants', label: 'Infants', sub: 'Under 2 yrs', min: 0 }]
                      : []),
                  ].map((cat) => {
                    const count = passengers[cat.key];
                    const disableMinus =
                      count <= cat.min || (cat.key === 'adults' && count <= passengers.infants);
                    const disablePlus =
                      totalTravellers >= 9 ||
                      (cat.key === 'infants' && count >= passengers.adults);

                    return (
                      <div key={cat.key} className="flex items-center justify-between gap-3">
                        <div>
                          <span className="text-xs font-medium text-[#F5F3EF] block">
                            {cat.label}
                          </span>
                          <span className="text-[11px] text-[#9BA3B2]">{cat.sub}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            aria-label={`Decrease ${cat.label}`}
                            onClick={() => updatePassenger(cat.key, -1)}
                            disabled={disableMinus}
                            className="w-7 h-7 rounded-md bg-[#10141E] border border-[#292E3A] hover:border-[#CDB58F] flex items-center justify-center text-[#F5F3EF] disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono text-xs font-semibold text-[#F5F3EF] w-4 text-center">
                            {count}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${cat.label}`}
                            onClick={() => updatePassenger(cat.key, 1)}
                            disabled={disablePlus}
                            className="w-7 h-7 rounded-md bg-[#10141E] border border-[#292E3A] hover:border-[#CDB58F] flex items-center justify-center text-[#F5F3EF] disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-2.5 border-t border-[#292E3A] flex items-center justify-between">
                    <span className="text-[11px] text-[#9BA3B2]">
                      {totalTravellers} of 9 max
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsTravellerOpen(false)}
                      className="px-3 py-1 rounded-md bg-[#CDB58F] hover:bg-[#D8C3A0] text-[#080B11] text-[10.5px] font-semibold uppercase tracking-[0.14em] cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Secondary Row: Budget Tier, Mode Class/Type, Travel Style, Preferences & Submit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 xl:grid-cols-[140px_175px_185px_minmax(0,1fr)_215px] gap-3 items-end pt-1">
            <div className="md:col-span-2 xl:col-span-1">
              <label
                htmlFor="journey-budget"
                className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
              >
                Budget Tier
              </label>
              <div className="relative">
                <select
                  id="journey-budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full h-12 pl-3.5 pr-9 rounded-md bg-[#10141E] border border-[#292E3A] focus:border-[#CDB58F] focus:outline-none text-sm text-[#F5F3EF] appearance-none cursor-pointer transition-colors"
                >
                  {BUDGET_TIERS.map((tier) => (
                    <option key={tier} value={tier} className="bg-[#0D1018] text-[#F5F3EF]">
                      {tier}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B2] pointer-events-none" />
              </div>
            </div>

            <div className="md:col-span-2 xl:col-span-1">
              <label
                htmlFor="journey-class"
                className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
              >
                {modeConfig.classLabel}
              </label>
              <div className="relative">
                <select
                  id="journey-class"
                  value={travelClass}
                  onChange={(e) => setTravelClass(e.target.value)}
                  className="w-full h-12 pl-3.5 pr-9 rounded-md bg-[#10141E] border border-[#292E3A] focus:border-[#CDB58F] focus:outline-none text-sm text-[#F5F3EF] appearance-none cursor-pointer transition-colors"
                >
                  {modeConfig.classOptions.map((opt) => (
                    <option key={opt} value={opt} className="bg-[#0D1018] text-[#F5F3EF]">
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B2] pointer-events-none" />
              </div>
            </div>

            <div className="md:col-span-2 xl:col-span-1">
              <label
                htmlFor="journey-style"
                className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
              >
                Travel Style
              </label>
              <div className="relative">
                <select
                  id="journey-style"
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value)}
                  className="w-full h-12 pl-3.5 pr-9 rounded-md bg-[#10141E] border border-[#292E3A] focus:border-[#CDB58F] focus:outline-none text-sm text-[#F5F3EF] appearance-none cursor-pointer transition-colors"
                >
                  {modeConfig.travelStyles.map((style) => (
                    <option key={style} value={style} className="bg-[#0D1018] text-[#F5F3EF]">
                      {style}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B2] pointer-events-none" />
              </div>
            </div>

            <div className="sm:col-span-2 md:col-span-3 xl:col-span-1">
              <label
                htmlFor="journey-preferences"
                className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
              >
                Preferences (Optional)
              </label>
              <input
                id="journey-preferences"
                type="text"
                maxLength={140}
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder={modeConfig.preferencesPlaceholder}
                className="w-full h-12 px-3.5 rounded-md bg-[#10141E] border border-[#292E3A] focus:border-[#CDB58F] focus:outline-none text-sm text-[#F5F3EF] placeholder:text-[#9BA3B2]/60 transition-colors"
              />
            </div>

            <div className="sm:col-span-2 md:col-span-3 xl:col-span-1">
              <button
                type="submit"
                disabled={isSearching}
                className="w-full h-12 px-5 rounded-md bg-[#CDB58F] hover:bg-[#D8C3A0] text-[#080B11] font-sans text-[11px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CDB58F]/60"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Searching Routes...</span>
                  </>
                ) : (
                  <>
                    <span>Create My Journey</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Rail Quota, Concession Type & Flexible Date Options */}
          <div className="pt-1 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            {selectedTransport === 'Train' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
                <div>
                  <label
                    htmlFor="journey-quota"
                    className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
                  >
                    Quota
                  </label>
                  <div className="relative">
                    <select
                      id="journey-quota"
                      value={quota}
                      onChange={(e) => setQuota(e.target.value)}
                      className="w-full h-12 pl-3.5 pr-9 rounded-md bg-[#10141E] border border-[#292E3A] focus:border-[#CDB58F] focus:outline-none text-sm text-[#F5F3EF] appearance-none cursor-pointer transition-colors"
                    >
                      {TRAIN_QUOTAS.map((q) => (
                        <option key={q.value} value={q.value} className="bg-[#0D1018] text-[#F5F3EF]">
                          {q.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B2] pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="journey-concession"
                    className="block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate"
                  >
                    Concession Type
                  </label>
                  <div className="relative">
                    <select
                      id="journey-concession"
                      value={concession}
                      onChange={(e) => setConcession(e.target.value)}
                      className="w-full h-12 pl-3.5 pr-9 rounded-md bg-[#10141E] border border-[#292E3A] focus:border-[#CDB58F] focus:outline-none text-sm text-[#F5F3EF] appearance-none cursor-pointer transition-colors"
                    >
                      {TRAIN_CONCESSIONS.map((c) => (
                        <option key={c.value} value={c.value} className="bg-[#0D1018] text-[#F5F3EF]">
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B2] pointer-events-none" />
                  </div>
                </div>
              </div>
            )}

            <label
              htmlFor="journey-flexible-date"
              className="inline-flex items-center gap-2.5 h-12 px-3.5 rounded-md bg-[#10141E] border border-[#292E3A] hover:border-[#CDB58F]/50 cursor-pointer select-none transition-colors self-start lg:self-end"
            >
              <input
                id="journey-flexible-date"
                type="checkbox"
                checked={flexibleDate}
                onChange={(e) => setFlexibleDate(e.target.checked)}
                className="w-4 h-4 rounded border-[#292E3A] bg-[#080B11] accent-[#CDB58F] cursor-pointer"
              />
              <span className="text-xs font-medium text-[#F5F3EF] whitespace-nowrap">
                Flexible With Date
              </span>
              <span className="text-[10px] font-mono text-[#9BA3B2] whitespace-nowrap">
                &plusmn;3 days
              </span>
            </label>
          </div>
        </form>

        {/* Validation / API Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mt-4 px-4 py-3 rounded-md bg-[#1D0B0E] border border-red-500/40 text-red-200 text-xs flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
