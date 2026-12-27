import React, { useCallback, useEffect, useState } from 'react';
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
  MapPin,
  Plane,
  Search,
  ShieldCheck,
  Train,
  Users,
} from 'lucide-react';
import { transportApi } from '../../services/api';
import { SkeletonBlock } from '../ui/Skeleton';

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
  const [originOpen, setOriginOpen] = useState(false);
  const [destOpen, setDestOpen] = useState(false);

  const [results, setResults] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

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
        setResults(Array.isArray(res?.results) ? res.results : []);
        setTotalCount(Number(res?.totalCount ?? res?.results?.length ?? 0));
      } catch (err) {
        setResults([]);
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
  }, [transportType, sortBy]);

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

      {/* Results */}
      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="p-5 rounded-xl bg-[#060A10] border border-white/[0.08] space-y-3">
              <SkeletonBlock className="h-5 w-1/3" />
              <SkeletonBlock className="h-4 w-2/3" />
              <SkeletonBlock className="h-8 w-full" />
            </div>
          ))}
        </div>
      ) : hasSearched && results.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#060A10] border border-white/[0.1] text-center space-y-2">
          <p className="text-sm text-white">
            No transport services matched {origin} → {destination}.
          </p>
          <p className="text-xs text-[#9BA3B2]">
            Try searching Delhi → Manali or Manali → Delhi, or adjusting your price and mode filters.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-xs font-mono text-[#9BA3B2]">
            Showing {results.length} of {totalCount} matching services
          </div>
          {results.map((svc) => (
            <article
              key={svc.id}
              className="p-5 rounded-xl bg-[#060A10] border border-white/[0.12] hover:border-[#C7AD85]/45 transition-colors space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Operator & Service */}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#0B111A] border border-white/[0.12] text-[10px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                      <ModeBadgeIcon type={svc.transport_type} />
                      {svc.operator?.operator_name || svc.transport_type}
                    </span>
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
                  <h3 className="font-atelier text-xl sm:text-2xl text-white">
                    {svc.service_name}
                  </h3>
                </div>

                {/* Timings */}
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <div className="font-mono text-base font-semibold text-white">{svc.departure_time}</div>
                    <div className="text-[#9BA3B2] max-w-[160px] truncate">{svc.departure_location}</div>
                  </div>
                  <div className="text-center px-2">
                    <div className="text-[10px] font-mono text-[#C7AD85] flex items-center gap-1 justify-center">
                      <Clock className="w-3 h-3" />
                      {formatDuration(svc.duration_minutes)}
                    </div>
                    {svc.distance_km && (
                      <div className="text-[10px] font-mono text-[#858D99]">{svc.distance_km} km</div>
                    )}
                  </div>
                  <div>
                    <div className="font-mono text-base font-semibold text-white">{svc.arrival_time}</div>
                    <div className="text-[#9BA3B2] max-w-[160px] truncate">{svc.arrival_location}</div>
                  </div>
                </div>

                {/* Price */}
                <div className="text-left lg:text-right shrink-0">
                  <div className="text-xl font-mono font-semibold text-white">
                    ₹{Math.round(svc.total_price).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10.5px] font-mono text-[#858D99]">
                    Base ₹{Math.round(svc.base_fare).toLocaleString('en-IN')}
                    {svc.taxes > 0 ? ` + ₹${Math.round(svc.taxes)} tax` : ' · Incl. taxes'}
                  </div>
                  {svc.available_seats !== null && (
                    <div className="text-[11px] text-emerald-400 font-mono">
                      {svc.available_seats} seats available
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="text-[11px] text-[#858D99] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C7AD85]" />
                  <span>{svc.cancellation_policy || 'Check operator terms before booking'}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Link
                    to={`/transport/${svc.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}`}
                    className="h-9 px-4 rounded-[4px] bg-[#0B111A] hover:border-[#C7AD85] border border-white/[0.16] text-xs text-white inline-flex items-center gap-1.5"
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
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
