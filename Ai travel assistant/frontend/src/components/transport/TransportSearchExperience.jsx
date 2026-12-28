import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  Bus,
  Calendar,
  Car,
  Clock,
  Compass,
  ExternalLink,
  GitBranch,
  MapPin,
  Plane,
  Search,
  ShieldCheck,
  Sparkles,
  Train,
  Users,
  Zap,
} from 'lucide-react';
import { transportApi } from '../../services/api';
import { SkeletonBlock } from '../ui/Skeleton';
import InteractiveRouteMapTimeline from './InteractiveRouteMapTimeline';

const MODE_TABS = [
  { id: 'all', label: 'All Modes', icon: Compass },
  { id: 'bus', label: 'Buses', icon: Bus },
  { id: 'train', label: 'Trains & Connections', icon: Train },
  { id: 'flight', label: 'Flights + Road', icon: Plane },
  { id: 'cab', label: 'Private Cabs', icon: Car },
];

function ModeBadgeIcon({ type }) {
  if (type === 'bus') return <Bus className="w-4 h-4 text-[#C7AD85]" />;
  if (type === 'flight') return <Plane className="w-4 h-4 text-[#C7AD85]" />;
  if (type === 'cab') return <Car className="w-4 h-4 text-[#C7AD85]" />;
  return <Train className="w-4 h-4 text-[#C7AD85]" />;
}

function formatDuration(mins) {
  const m = Number(mins) || 0;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function TransportSearchExperience({
  defaultOrigin = 'Delhi',
  defaultDestination = 'Manali',
  defaultDate = '',
  defaultPassengers = 2,
  extraRoutes = [],
  onBookRailRoute,
  onSelectAndContinueToHotels,
}) {
  const todayISO = new Date().toISOString().slice(0, 10);

  const [origin, setOrigin] = useState(defaultOrigin);
  const [destination, setDestination] = useState(defaultDestination);
  const [departureDate, setDepartureDate] = useState(defaultDate || todayISO);
  const [passengers, setPassengers] = useState(Math.max(1, Number(defaultPassengers) || 1));
  const [transportType, setTransportType] = useState('all');
  const [maxPrice, setMaxPrice] = useState(12000);
  const [sortBy, setSortBy] = useState('price_low');

  const [cities, setCities] = useState([]);
  const [originCity, setOriginCity] = useState(null);
  const [destinationCity, setDestinationCity] = useState(null);
  const [originOpen, setOriginOpen] = useState(false);
  const [destOpen, setDestOpen] = useState(false);

  const [results, setResults] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  // Sync with parent TravelBookingPage search inputs when they change
  useEffect(() => {
    if (defaultOrigin) setOrigin(defaultOrigin);
  }, [defaultOrigin]);

  useEffect(() => {
    if (defaultDestination) setDestination(defaultDestination);
  }, [defaultDestination]);

  useEffect(() => {
    if (defaultDate) setDepartureDate(defaultDate);
  }, [defaultDate]);

  useEffect(() => {
    if (defaultPassengers) setPassengers(Math.max(1, Number(defaultPassengers) || 1));
  }, [defaultPassengers]);

  useEffect(() => {
    let active = true;
    transportApi
      .getCities('')
      .then((res) => {
        if (active && Array.isArray(res?.cities)) {
          setCities(res.cities);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const executeSearch = useCallback(
    async (overrides = {}) => {
      const qOrigin = (overrides.origin ?? origin).trim();
      const qDest = (overrides.destination ?? destination).trim();
      if (!qOrigin || !qDest) {
        setErrorMsg('Please enter both origin and destination cities.');
        return;
      }

      setIsLoading(true);
      setErrorMsg('');
      setHasSearched(true);

      try {
        const res = await transportApi.search({
          origin: qOrigin,
          destination: qDest,
          departure_date: overrides.departureDate ?? departureDate,
          transport_type: overrides.transportType ?? transportType,
          passengers: overrides.passengers ?? passengers,
          max_price: (overrides.maxPrice ?? maxPrice) < 12000 ? overrides.maxPrice ?? maxPrice : undefined,
          sort_by: overrides.sortBy ?? sortBy,
        });
        const list = Array.isArray(res?.results) ? res.results : [];
        setResults(list);
        setOriginCity(res?.originCity || null);
        setDestinationCity(res?.destinationCity || null);
        setTotalCount(Number(res?.totalCount ?? list.length ?? 0));
      } catch (err) {
        setResults([]);
        setOriginCity(null);
        setDestinationCity(null);
        setTotalCount(0);
        setErrorMsg(
          err?.response?.data?.message || 'Unable to fetch transport services from the backend.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [origin, destination, departureDate, transportType, passengers, maxPrice, sortBy]
  );

  useEffect(() => {
    executeSearch();
  }, [transportType, sortBy, defaultOrigin, defaultDestination, defaultDate]);

  // Merge any extra backend routes (e.g., direct IRCTC trains from /api/travel/routes) without duplicating
  const unifiedResults = useMemo(() => {
    const base = Array.isArray(results) ? [...results] : [];
    if (Array.isArray(extraRoutes) && extraRoutes.length > 0 && transportType === 'all') {
      const existingNames = new Set(base.map((b) => String(b.service_name || '').toLowerCase()));
      extraRoutes.forEach((rt) => {
        const nameKey = String(rt.name || '').toLowerCase();
        if (existingNames.has(nameKey)) return;
        const mappedType =
          rt.mode === 'air' ? 'flight' : rt.mode === 'road' ? 'bus' : rt.mode === 'rail' ? 'train' : 'train';
        const price = Number(rt.estimatedCostInr || 0);
        if (maxPrice < 12000 && price > maxPrice) return;
        base.push({
          id: `travel-${rt.id}`,
          isTravelRoute: true,
          rawRoute: rt,
          service_name: rt.name,
          transport_type: mappedType,
          operator: { operator_name: rt.carrier || 'Aveora Rail' },
          departure_location: origin,
          arrival_location: destination,
          departure_time: rt.depTime || '—',
          arrival_time: rt.arrTime || '—',
          duration_minutes: Number(rt.durationMin || 0),
          base_fare: price,
          taxes: 0,
          total_price: price,
          available_seats: null,
          is_bookable: Boolean(rt.isBookableTrain),
          availability_status: rt.availabilityLabel || 'Schedule Verified',
          cancellation_policy: `Schedule: ${rt.runningDays || 'Check provider'}`,
          legs: null,
          stops: [],
        });
      });
    }
    return base;
  }, [results, extraRoutes, transportType, maxPrice, origin, destination]);

  // Compute authoritative backend-grounded badges (only when supported by actual data)
  const badgeStats = useMemo(() => {
    if (unifiedResults.length === 0) {
      return { fastestId: null, cheapestId: null, recommendedId: null, hasDirectTrain: false };
    }
    const validDur = unifiedResults.filter((r) => Number(r.duration_minutes) > 0);
    const validPrice = unifiedResults.filter((r) => Number(r.total_price) > 0);

    const fastestId =
      validDur.length > 1
        ? validDur.reduce((min, cur) => (cur.duration_minutes < min.duration_minutes ? cur : min), validDur[0]).id
        : null;

    const cheapestId =
      validPrice.length > 1
        ? validPrice.reduce((min, cur) => (cur.total_price < min.total_price ? cur : min), validPrice[0]).id
        : null;

    // Balanced score for Recommended (fewer transfers + reasonable duration + price)
    const scored = unifiedResults.map((r) => {
      const transfers = Array.isArray(r.legs) && r.legs.length > 1 ? r.legs.length - 1 : 0;
      const durScore = Number(r.duration_minutes) || 9999;
      const priceScore = (Number(r.total_price) || 99999) / 10;
      return { id: r.id, score: transfers * 300 + durScore + priceScore };
    });
    const recommendedId =
      scored.length > 1
        ? scored.reduce((best, cur) => (cur.score < best.score ? cur : best), scored[0]).id
        : unifiedResults[0]?.id;

    const hasDirectTrain = unifiedResults.some(
      (r) => r.transport_type === 'train' && (!Array.isArray(r.legs) || r.legs.length <= 1)
    );

    return { fastestId, cheapestId, recommendedId, hasDirectTrain };
  }, [unifiedResults]);

  // Keep selectedServiceId synced to a valid result
  useEffect(() => {
    if (unifiedResults.length === 0) {
      setSelectedServiceId(null);
      return;
    }
    const stillExists = unifiedResults.some((r) => r.id === selectedServiceId);
    if (!stillExists) {
      setSelectedServiceId(unifiedResults[0].id);
    }
  }, [unifiedResults, selectedServiceId]);

  const selectedService = useMemo(
    () => unifiedResults.find((r) => r.id === selectedServiceId) || unifiedResults[0] || null,
    [unifiedResults, selectedServiceId]
  );

  const filterCitySuggestions = (query) => {
    const clean = String(query || '').trim().toLowerCase();
    if (!clean) return cities.slice(0, 7);
    return cities
      .filter(
        (c) =>
          c.city_name.toLowerCase().includes(clean) ||
          (c.state || '').toLowerCase().includes(clean) ||
          (c.airport_code || '').toLowerCase().includes(clean) ||
          (c.railway_station_code || '').toLowerCase().includes(clean)
      )
      .slice(0, 7);
  };

  return (
    <section className="rounded-xl bg-[#0B111A] border border-white/[0.12] p-5 sm:p-7 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85] block mb-1">
            PostgreSQL Transport Directory · Corridor Search
          </span>
          <h2 className="font-atelier text-2xl sm:text-3xl text-white font-normal">
            Multimodal Corridor Explorer
          </h2>
          <p className="text-xs text-[#9BA3B2] mt-1">
            Live database search for Volvo buses, sleepers, train+bus connections, flights, and cabs (e.g. Delhi ↔ Manali).
          </p>
        </div>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeSearch();
        }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        {/* Origin Autocomplete */}
        <div className="lg:col-span-3 relative">
          <label htmlFor="ts-origin" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] mb-1.5">
            From City
          </label>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="ts-origin"
              type="text"
              value={origin}
              onFocus={() => setOriginOpen(true)}
              onBlur={() => setTimeout(() => setOriginOpen(false), 180)}
              onChange={(e) => {
                setOrigin(e.target.value);
                setOriginOpen(true);
              }}
              placeholder="e.g. Delhi"
              className="w-full h-11 pl-9 pr-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
            />
          </div>
          {originOpen && filterCitySuggestions(origin).length > 0 && (
            <ul className="absolute z-30 mt-1 w-full rounded-md bg-[#0B111A] border border-white/[0.14] shadow-xl max-h-52 overflow-y-auto">
              {filterCitySuggestions(origin).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onMouseDown={() => {
                      setOrigin(c.city_name);
                      setOriginOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-white hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
                  >
                    <span>
                      {c.city_name} <span className="text-[#858D99]">· {c.state}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#C7AD85]">
                      {c.railway_station_code || c.airport_code || ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Swap */}
        <div className="lg:col-span-1 flex justify-center">
          <button
            type="button"
            aria-label="Swap origin and destination"
            onClick={() => {
              const prevOrigin = origin;
              const prevDest = destination;
              setOrigin(prevDest);
              setDestination(prevOrigin);
              executeSearch({ origin: prevDest, destination: prevOrigin });
            }}
            className="h-11 w-11 rounded-md bg-[#060A10] border border-white/[0.14] hover:border-[#C7AD85] text-[#C7AD85] flex items-center justify-center cursor-pointer"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Destination Autocomplete */}
        <div className="lg:col-span-3 relative">
          <label htmlFor="ts-dest" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] mb-1.5">
            To City
          </label>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="ts-dest"
              type="text"
              value={destination}
              onFocus={() => setDestOpen(true)}
              onBlur={() => setTimeout(() => setDestOpen(false), 180)}
              onChange={(e) => {
                setDestination(e.target.value);
                setDestOpen(true);
              }}
              placeholder="e.g. Manali"
              className="w-full h-11 pl-9 pr-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
            />
          </div>
          {destOpen && filterCitySuggestions(destination).length > 0 && (
            <ul className="absolute z-30 mt-1 w-full rounded-md bg-[#0B111A] border border-white/[0.14] shadow-xl max-h-52 overflow-y-auto">
              {filterCitySuggestions(destination).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onMouseDown={() => {
                      setDestination(c.city_name);
                      setDestOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-white hover:bg-white/[0.06] flex items-center justify-between cursor-pointer"
                  >
                    <span>
                      {c.city_name} <span className="text-[#858D99]">· {c.state}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#C7AD85]">
                      {c.railway_station_code || c.airport_code || ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Date */}
        <div className="lg:col-span-2">
          <label htmlFor="ts-date" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] mb-1.5">
            Departure Date
          </label>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="ts-date"
              type="date"
              min={todayISO}
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="aveora-date-input w-full h-11 pl-9 pr-2 rounded-md bg-[#060A10] border border-white/[0.14] text-xs font-mono text-white"
            />
          </div>
        </div>

        {/* Passengers */}
        <div className="lg:col-span-1">
          <label htmlFor="ts-pax" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] mb-1.5">
            Pax
          </label>
          <div className="relative">
            <Users className="w-3.5 h-3.5 text-[#C7AD85] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="ts-pax"
              value={passengers}
              onChange={(e) => setPassengers(Number(e.target.value))}
              className="w-full h-11 pl-8 pr-1 rounded-md bg-[#060A10] border border-white/[0.14] text-xs font-mono text-white"
            >
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Search CTA */}
        <div className="lg:col-span-2">
          <button
            type="submit"
            className="w-full h-11 px-4 rounded-md bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </button>
        </div>
      </form>

      {/* Filters & Sort Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-1.5">
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = transportType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTransportType(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C7AD85] text-[#05080D] font-semibold'
                    : 'bg-[#060A10] border border-white/[0.12] text-[#B8BEC7] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-[#9BA3B2]">
              Max ₹{maxPrice.toLocaleString('en-IN')}
            </span>
            <input
              type="range"
              aria-label="Maximum transport price"
              min={800}
              max={12000}
              step={200}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              onMouseUp={() => executeSearch()}
              onTouchEnd={() => executeSearch()}
              className="w-28 accent-[#C7AD85] cursor-pointer"
            />
          </div>

          <select
            aria-label="Sort transport services"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-9 px-3 rounded-[4px] bg-[#060A10] border border-white/[0.14] text-xs text-white"
          >
            <option value="price_low">Sort: Price Low to High</option>
            <option value="price_high">Sort: Price High to Low</option>
            <option value="duration">Sort: Shortest Duration</option>
            <option value="departure_time">Sort: Earliest Departure</option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3.5 rounded-md bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Results: Hybrid Two-Column A + C Layout */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="p-5 rounded-xl bg-[#060A10] border border-white/[0.08] space-y-3">
                <SkeletonBlock className="h-5 w-1/3" />
                <SkeletonBlock className="h-4 w-2/3" />
                <SkeletonBlock className="h-8 w-full" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-5">
            <div className="p-5 rounded-xl bg-[#060A10] border border-white/[0.08] space-y-3">
              <SkeletonBlock className="h-60 w-full" />
              <SkeletonBlock className="h-24 w-full" />
            </div>
          </div>
        </div>
      ) : hasSearched && unifiedResults.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#060A10] border border-white/[0.1] text-center space-y-2">
          <p className="text-sm text-white">
            No transport services matched {origin} → {destination}.
          </p>
          <p className="text-xs text-[#9BA3B2]">
            Try searching Delhi → Manali or Manali → Delhi, or adjusting your price and mode filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Intelligent Direct-Rail Advisory Banner when no direct train exists */}
          {hasSearched && !badgeStats.hasDirectTrain && (
            <div className="p-3.5 rounded-lg bg-[#101A14] border border-[#C7AD85]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#E5E7EB]">
                <GitBranch className="w-4 h-4 text-[#C7AD85] shrink-0" />
                <span>
                  No direct train corridor returned between <strong className="text-white">{origin}</strong> and{' '}
                  <strong className="text-white">{destination}</strong>. Showing verified connecting trains, flights,
                  Volvo buses, and multimodal combinations ranked by duration, price &amp; transfers.
                </span>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
                {unifiedResults.length} Verified Options
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs font-mono text-[#9BA3B2]">
            <span>
              Showing {unifiedResults.length} of {Math.max(totalCount, unifiedResults.length)} journeys · Click any card to inspect route map &amp; timeline
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN (58%): Premium Journey Cards */}
            <div className="lg:col-span-7 space-y-3.5">
              {unifiedResults.map((svc) => {
                const isSelected = selectedService?.id === svc.id;
                const transferCount = Array.isArray(svc.legs) && svc.legs.length > 1 ? svc.legs.length - 1 : 0;
                const stopNames = Array.isArray(svc.stops) && svc.stops.length > 2
                  ? svc.stops.slice(1, -1).map((s) => s.stop_city || s.stop_name)
                  : [];

                return (
                  <article
                    key={svc.id}
                    onClick={() => setSelectedServiceId(svc.id)}
                    className={`p-5 rounded-xl border transition-all cursor-pointer space-y-4 ${
                      isSelected
                        ? 'bg-[#101820] border-[#C7AD85] shadow-[0_0_0_1px_rgba(199,173,133,0.25)]'
                        : 'bg-[#060A10] border-white/[0.12] hover:border-[#C7AD85]/45'
                    }`}
                  >
                    {/* Top Badges Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#0B111A] border border-white/[0.12] text-[10px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                          <ModeBadgeIcon type={svc.transport_type} />
                          {svc.operator?.operator_name || svc.transport_type}
                        </span>

                        {badgeStats.recommendedId === svc.id && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#C7AD85]/15 border border-[#C7AD85]/40 text-[10px] font-mono text-[#C7AD85]">
                            <Sparkles className="w-2.5 h-2.5" /> Recommended
                          </span>
                        )}
                        {badgeStats.fastestId === svc.id && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-[10px] font-mono text-sky-300">
                            <Zap className="w-2.5 h-2.5" /> Fastest
                          </span>
                        )}
                        {badgeStats.cheapestId === svc.id && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-mono text-emerald-300">
                            Lowest Price
                          </span>
                        )}
                        {transferCount === 0 && (
                          <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.1] text-[10px] font-mono text-[#B8BEC7]">
                            Direct Route
                          </span>
                        )}
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                          svc.is_bookable
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-[#101A14] text-[#C7AD85] border border-[#C7AD85]/30'
                        }`}
                      >
                        {svc.availability_status}
                      </span>
                    </div>

                    {/* Title + Timings + Price */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-2 min-w-0 flex-1">
                        <h3 className="font-atelier text-xl sm:text-2xl text-white leading-snug">
                          {svc.service_name}
                        </h3>

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <div>
                            <div className="font-mono text-base font-semibold text-white">{svc.departure_time}</div>
                            <div className="text-[#9BA3B2] max-w-[170px] truncate">{svc.departure_location}</div>
                          </div>
                          <div className="text-center px-2">
                            <div className="text-[10px] font-mono text-[#C7AD85] flex items-center gap-1 justify-center">
                              <Clock className="w-3 h-3" />
                              {formatDuration(svc.duration_minutes)}
                            </div>
                            <div className="text-[10px] font-mono text-[#858D99]">
                              {transferCount === 0 ? 'Non-stop' : `${transferCount} Transfer`}
                              {svc.distance_km ? ` · ${svc.distance_km} km` : ''}
                            </div>
                          </div>
                          <div>
                            <div className="font-mono text-base font-semibold text-white">{svc.arrival_time}</div>
                            <div className="text-[#9BA3B2] max-w-[170px] truncate">{svc.arrival_location}</div>
                          </div>
                        </div>

                        {stopNames.length > 0 && (
                          <p className="text-[11px] text-[#858D99] truncate">
                            Via: <span className="text-[#C7D0C7]">{stopNames.join(' · ')}</span>
                          </p>
                        )}
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-2xl font-mono font-semibold text-[#C7AD85] tabular-nums">
                          {svc.total_price > 0
                            ? `₹${Math.round(svc.total_price).toLocaleString('en-IN')}`
                            : 'Provider Fare'}
                        </div>
                        {svc.total_price > 0 && (
                          <div className="text-[10.5px] font-mono text-[#858D99]">
                            Base ₹{Math.round(svc.base_fare || svc.total_price).toLocaleString('en-IN')}
                            {svc.taxes > 0 ? ` + ₹${Math.round(svc.taxes)} tax` : ' · Incl. taxes'}
                          </div>
                        )}
                        {svc.available_seats !== null && svc.available_seats !== undefined && (
                          <div className="text-[11px] text-emerald-400 font-mono">
                            {svc.available_seats} seats available
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div
                      className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="text-[11px] text-[#858D99] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
                        <span className="truncate max-w-[230px]">
                          {svc.cancellation_policy || 'Check operator terms before booking'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {svc.isTravelRoute ? (
                          <>
                            {svc.is_bookable && onBookRailRoute && (
                              <button
                                type="button"
                                onClick={() => onBookRailRoute(svc.rawRoute)}
                                className="h-9 px-4 rounded-[4px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                              >
                                Book Rail &amp; Continue
                              </button>
                            )}
                            {onSelectAndContinueToHotels && (
                              <button
                                type="button"
                                onClick={() => onSelectAndContinueToHotels(svc.rawRoute)}
                                className="h-9 px-3.5 rounded-[4px] bg-[#0B111A] hover:border-[#C7AD85] border border-white/[0.16] text-xs text-[#C7AD85] cursor-pointer"
                              >
                                Select &rarr; Hotels
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <Link
                              to={`/transport/${svc.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}`}
                              className="h-9 px-3.5 rounded-[4px] bg-[#0B111A] hover:border-[#C7AD85] border border-white/[0.16] text-xs text-white inline-flex items-center gap-1.5"
                            >
                              <span>View Details</span>
                              <ArrowRight className="w-3.5 h-3.5 text-[#C7AD85]" />
                            </Link>

                            {svc.is_bookable ? (
                              <Link
                                to={`/transport/${svc.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}&book=1`}
                                className="h-9 px-4 rounded-[4px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5"
                              >
                                <span>Book Now</span>
                              </Link>
                            ) : svc.operator?.website ? (
                              <a
                                href={svc.operator.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="h-9 px-3.5 rounded-[4px] bg-[#142019] border border-[#C7AD85]/30 text-[11px] text-[#C7AD85] hover:text-white inline-flex items-center gap-1.5"
                              >
                                <span>Operator Portal</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : null}

                            {onSelectAndContinueToHotels && (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectAndContinueToHotels({
                                    id: svc.id,
                                    name: svc.service_name,
                                    carrier: svc.operator?.operator_name,
                                    mode: svc.transport_type,
                                    depTime: svc.departure_time,
                                    arrTime: svc.arrival_time,
                                    estimatedCostInr: svc.total_price,
                                  })
                                }
                                className="h-9 px-3 rounded-[4px] bg-[#0B111A] hover:border-[#C7AD85] border border-white/[0.14] text-[11px] font-mono text-[#C7AD85] cursor-pointer"
                              >
                                Hotels &rarr;
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* RIGHT COLUMN (42%): Interactive Route Map + Journey Timeline */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <InteractiveRouteMapTimeline
                service={selectedService}
                originCity={originCity}
                destinationCity={destinationCity}
                cities={cities}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
