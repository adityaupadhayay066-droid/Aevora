import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bus,
  Car,
  Plane,
  RefreshCw,
  Train,
} from 'lucide-react';
import { transportApi } from '../../services/api';
import { SkeletonBlock } from '../ui/Skeleton';
import InteractiveRouteMapTimeline from './InteractiveRouteMapTimeline';

const MODE_TABS = [
  { id: 'all', label: 'All Modes' },
  { id: 'train', label: 'Trains & Connections' },
  { id: 'flight', label: 'Flights + Road' },
  { id: 'bus', label: 'Buses' },
  { id: 'cab', label: 'Private Cabs' },
];

function ModeIcon({ type, className = 'w-4 h-4' }) {
  if (type === 'bus') return <Bus className={className} />;
  if (type === 'flight') return <Plane className={className} />;
  if (type === 'cab') return <Car className={className} />;
  return <Train className={className} />;
}

function formatDuration(mins) {
  const m = Number(mins) || 0;
  if (!m) return '—';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function TransportSearchExperience({
  submittedSearch = null,
  extraRoutes = [],
  onRetrySearch,
  onBookRailRoute,
  onSelectAndContinueToHotels,
}) {
  const [transportType, setTransportType] = useState('all');
  const [maxPrice, setMaxPrice] = useState(12000);
  const [sortBy, setSortBy] = useState('price_low');

  const [cities, setCities] = useState([]);
  const [originCity, setOriginCity] = useState(null);
  const [destinationCity, setDestinationCity] = useState(null);

  const [results, setResults] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedServiceId, setSelectedServiceId] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success' | 'empty' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [retryToken, setRetryToken] = useState(0);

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

  // Reset filters and stale selections whenever search is cleared or a brand-new search is submitted
  useEffect(() => {
    setResults([]);
    setOriginCity(null);
    setDestinationCity(null);
    setTotalCount(0);
    setSelectedServiceId(null);
    setErrorMsg('');
    if (!submittedSearch) {
      setStatus('idle');
    } else {
      setTransportType('all');
      setMaxPrice(12000);
    }
  }, [submittedSearch?.searchId, submittedSearch]);

  const executeSearch = useCallback(async () => {
    if (!submittedSearch?.origin || !submittedSearch?.destination) {
      setStatus('idle');
      return;
    }

    setStatus('loading');
    setErrorMsg('');

    try {
      const res = await transportApi.search({
        origin: submittedSearch.origin,
        destination: submittedSearch.destination,
        departure_date: submittedSearch.departureDate,
        transport_type: transportType,
        passengers: submittedSearch.passengers,
        max_price: maxPrice < 12000 ? maxPrice : undefined,
        sort_by: sortBy,
      });
      const list = Array.isArray(res?.results) ? res.results : [];
      setResults(list);
      setOriginCity(res?.originCity || null);
      setDestinationCity(res?.destinationCity || null);
      setTotalCount(Number(res?.totalCount ?? list.length ?? 0));
      setStatus(list.length > 0 ? 'success' : 'empty');
    } catch (err) {
      setResults([]);
      setOriginCity(null);
      setDestinationCity(null);
      setTotalCount(0);
      setErrorMsg(
        err?.response?.data?.message || 'Unable to fetch transport services from the backend.'
      );
      setStatus('error');
    }
  }, [submittedSearch, transportType, maxPrice, sortBy, retryToken]);

  useEffect(() => {
    if (!submittedSearch) return;
    let cancelled = false;

    const run = async () => {
      setStatus('loading');
      setErrorMsg('');
      try {
        const res = await transportApi.search({
          origin: submittedSearch.origin,
          destination: submittedSearch.destination,
          departure_date: submittedSearch.departureDate,
          transport_type: transportType,
          passengers: submittedSearch.passengers,
          max_price: maxPrice < 12000 ? maxPrice : undefined,
          sort_by: sortBy,
        });
        if (cancelled) return;
        const list = Array.isArray(res?.results) ? res.results : [];
        setResults(list);
        setOriginCity(res?.originCity || null);
        setDestinationCity(res?.destinationCity || null);
        setTotalCount(Number(res?.totalCount ?? list.length ?? 0));
        setStatus(list.length > 0 ? 'success' : 'empty');
      } catch (err) {
        if (cancelled) return;
        setResults([]);
        setOriginCity(null);
        setDestinationCity(null);
        setTotalCount(0);
        setErrorMsg(
          err?.response?.data?.message || 'Unable to fetch transport services from the backend.'
        );
        setStatus('error');
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [submittedSearch, transportType, maxPrice, sortBy, retryToken]);

  const origin = submittedSearch?.origin || '';
  const destination = submittedSearch?.destination || '';
  const departureDate = submittedSearch?.departureDate || '';
  const passengers = submittedSearch?.passengers || 1;

  // Merge any extra routes from /api/travel/routes for the current submitted search without duplicating
  const unifiedResults = useMemo(() => {
    if (!submittedSearch) return [];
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
  }, [submittedSearch, results, extraRoutes, transportType, maxPrice, origin, destination]);

  const effectiveStatus =
    status === 'empty' && unifiedResults.length > 0 ? 'success' : status;

  // Compute backend-grounded tags only when supported by actual data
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

  useEffect(() => {
    if (unifiedResults.length === 0) {
      setSelectedServiceId(null);
      return;
    }
    if (!unifiedResults.some((r) => r.id === selectedServiceId)) {
      setSelectedServiceId(unifiedResults[0].id);
    }
  }, [unifiedResults, selectedServiceId]);

  const selectedService = useMemo(
    () => unifiedResults.find((r) => r.id === selectedServiceId) || unifiedResults[0] || null,
    [unifiedResults, selectedServiceId]
  );

  // Idle state: do not render transport results before a valid search submission
  if (!submittedSearch || effectiveStatus === 'idle') {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Clean Underline Filter & Sort Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/[0.1] pb-3">
        <div className="flex flex-wrap items-center gap-5">
          {MODE_TABS.map((tab) => {
            const active = transportType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={effectiveStatus === 'loading'}
                onClick={() => setTransportType(tab.id)}
                className={`relative pb-2 -mb-[13px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'text-white border-b-2 border-[#C7AD85]'
                    : 'text-[#8E96A3] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#9BA3B2]">
          <label className="inline-flex items-center gap-2.5">
            <span>Max ₹{maxPrice.toLocaleString('en-IN')}</span>
            <input
              type="range"
              aria-label="Maximum transport price"
              min={800}
              max={12000}
              step={200}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-24 accent-[#C7AD85] cursor-pointer"
            />
          </label>

          <select
            aria-label="Sort transport services"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-8 px-2.5 rounded bg-[#0B1017] border border-white/[0.12] text-xs text-white focus:border-[#C7AD85] focus:outline-none"
          >
            <option value="price_low">Lowest Price</option>
            <option value="price_high">Highest Price</option>
            <option value="duration">Shortest Duration</option>
            <option value="departure_time">Earliest Departure</option>
          </select>
        </div>
      </div>

      {/* State: Loading */}
      {effectiveStatus === 'loading' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="p-5 rounded-lg bg-[#0B1017] border border-white/[0.08] space-y-2.5">
                <SkeletonBlock className="h-5 w-2/3" />
                <SkeletonBlock className="h-4 w-1/2" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-5">
            <div className="p-5 rounded-lg bg-[#0B1017] border border-white/[0.08] space-y-3">
              <SkeletonBlock className="h-64 w-full" />
              <SkeletonBlock className="h-28 w-full" />
            </div>
          </div>
        </div>
      )}

      {/* State: Error */}
      {effectiveStatus === 'error' && (
        <div
          role="alert"
          className="p-6 rounded-lg bg-[#160B0E] border border-red-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">Unable to load transport options</p>
              <p className="text-xs text-red-200/80">{errorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRetryToken((n) => n + 1);
              onRetrySearch?.();
            }}
            className="h-9 px-4 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Search</span>
          </button>
        </div>
      )}

      {/* State: Empty */}
      {effectiveStatus === 'empty' && (
        <div className="p-10 rounded-lg bg-[#0B1017] border border-white/[0.08] text-center space-y-3">
          <p className="text-sm font-medium text-white">
            No verified route information is currently available for {origin} &rarr; {destination}.
          </p>
          <p className="text-xs text-[#8E96A3] max-w-md mx-auto">
            Neither our verified reference dataset nor live providers returned a supported direct or connecting journey for this corridor{departureDate ? ` on ${departureDate}` : ''}. Try switching to All Modes or searching a supported corridor such as Delhi &rarr; Manali, Ranchi &rarr; Manali, or Kolkata &rarr; Darjeeling.
          </p>
          {(transportType !== 'all' || maxPrice < 12000) && (
            <button
              type="button"
              onClick={() => {
                setTransportType('all');
                setMaxPrice(12000);
              }}
              className="h-8 px-4 rounded bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* State: Success */}
      {effectiveStatus === 'success' && (
        <div className="space-y-4">
          {!badgeStats.hasDirectTrain && (
            <div className="px-4 py-2.5 rounded-lg bg-[#0B1017] border-l-2 border-[#C7AD85] text-xs text-[#D1D5DB] flex flex-wrap items-center justify-between gap-2">
              <span>
                No direct train operates between <strong className="text-white">{origin}</strong> and{' '}
                <strong className="text-white">{destination}</strong>. Showing verified connecting trains, flights,
                buses, and multimodal alternatives.
              </span>
              <span className="text-[#8E96A3] font-mono">
                {unifiedResults.length} of {Math.max(totalCount, unifiedResults.length)} options
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN (58%): Clean Structured Journey Rows */}
            <div className="lg:col-span-7 rounded-lg bg-[#0B1017] border border-white/[0.08] divide-y divide-white/[0.08] overflow-hidden">
              {unifiedResults.map((svc) => {
                const isSelected = selectedService?.id === svc.id;
                const transferCount =
                  Array.isArray(svc.legs) && svc.legs.length > 1 ? svc.legs.length - 1 : 0;
                const stopNames =
                  Array.isArray(svc.stops) && svc.stops.length > 2
                    ? svc.stops.slice(1, -1).map((s) => s.stop_city || s.stop_name)
                    : [];

                const highlightTag =
                  badgeStats.recommendedId === svc.id
                    ? 'Recommended'
                    : badgeStats.fastestId === svc.id
                    ? 'Fastest'
                    : badgeStats.cheapestId === svc.id
                    ? 'Lowest Price'
                    : null;

                return (
                  <div
                    key={svc.id}
                    onClick={() => setSelectedServiceId(svc.id)}
                    className={`p-4 sm:p-5 transition-colors cursor-pointer relative ${
                      isSelected
                        ? 'bg-[#101720] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] before:bg-[#C7AD85]'
                        : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* Left: Times, Route & Provider */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                          <div>
                            <div className="text-base font-semibold text-white font-mono">
                              {svc.departure_time}
                            </div>
                            <div className="text-xs text-[#8E96A3] max-w-[140px] truncate">
                              {svc.departure_location}
                            </div>
                          </div>

                          <div className="text-center min-w-[82px]">
                            <div className="text-[11px] text-[#D1D5DB]">
                              {formatDuration(svc.duration_minutes)}
                            </div>
                            <div className="h-px w-full bg-white/[0.15] my-1 relative">
                              <span className="absolute right-0 -top-[2.5px] w-1.5 h-1.5 rounded-full bg-white/40" />
                            </div>
                            <div className="text-[11px] text-[#8E96A3]">
                              {transferCount === 0 ? 'Direct' : `${transferCount} transfer`}
                            </div>
                          </div>

                          <div>
                            <div className="text-base font-semibold text-white font-mono">
                              {svc.arrival_time}
                            </div>
                            <div className="text-xs text-[#8E96A3] max-w-[140px] truncate">
                              {svc.arrival_location}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9BA3B2]">
                          <span className="inline-flex items-center gap-1.5 text-[#E5E7EB] font-medium">
                            <ModeIcon type={svc.transport_type} className="w-3.5 h-3.5 text-[#9BA3B2]" />
                            <span>{svc.operator?.operator_name || svc.transport_type}</span>
                          </span>
                          <span className="text-[#8E96A3]">&middot;</span>
                          <span className="truncate max-w-[260px]">{svc.service_name}</span>
                          {highlightTag && (
                            <span className="text-[11px] text-[#C7AD85] font-medium">
                              &middot; {highlightTag}
                            </span>
                          )}
                        </div>

                        {stopNames.length > 0 && (
                          <div className="text-[11.5px] text-[#8E96A3] truncate">
                            Stops: {stopNames.join(' · ')}
                          </div>
                        )}
                      </div>

                      {/* Right: Price & Action */}
                      <div
                        className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="sm:text-right">
                          <div className="text-lg font-semibold text-white tabular-nums">
                            {svc.is_reference_only
                              ? svc.price_display || (svc.total_price > 0 ? `₹${Math.round(svc.total_price).toLocaleString('en-IN')}+` : 'Fare Not Available')
                              : svc.total_price > 0
                              ? `₹${Math.round(svc.total_price).toLocaleString('en-IN')}`
                              : 'Provider Fare'}
                          </div>
                          <div className="text-[11px] text-[#8E96A3]">
                            {svc.available_seats !== null && svc.available_seats !== undefined
                              ? `${svc.available_seats} seats left`
                              : svc.data_status || svc.availability_status}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {svc.is_reference_only ? (
                            <button
                              type="button"
                              onClick={() => setSelectedServiceId(svc.id)}
                              className={`h-8 px-4 rounded text-xs font-medium cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#C7AD85] text-[#05080D] font-semibold'
                                  : 'bg-white/[0.06] hover:bg-white/[0.12] text-white'
                              }`}
                            >
                              View Route
                            </button>
                          ) : svc.isTravelRoute ? (
                            <button
                              type="button"
                              onClick={() =>
                                svc.is_bookable && onBookRailRoute
                                  ? onBookRailRoute(svc.rawRoute)
                                  : setSelectedServiceId(svc.id)
                              }
                              className={`h-8 px-4 rounded text-xs font-medium cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#C7AD85] text-[#05080D] font-semibold'
                                  : 'bg-white/[0.06] hover:bg-white/[0.12] text-white'
                              }`}
                            >
                              {svc.is_bookable ? 'Book' : 'Choose'}
                            </button>
                          ) : svc.is_bookable ? (
                            <Link
                              to={`/transport/${svc.is_connecting_combo && svc.leg_service_ids?.[0] ? svc.leg_service_ids[0] : svc.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}&book=1`}
                              className={`h-8 px-4 rounded text-xs font-medium inline-flex items-center transition-colors ${
                                isSelected
                                  ? 'bg-[#C7AD85] text-[#05080D] font-semibold'
                                  : 'bg-white/[0.06] hover:bg-white/[0.12] text-white'
                              }`}
                            >
                              Choose
                            </Link>
                          ) : (
                            <Link
                              to={`/transport/${svc.is_connecting_combo && svc.leg_service_ids?.[0] ? svc.leg_service_ids[0] : svc.id}?date=${encodeURIComponent(departureDate)}&passengers=${passengers}`}
                              className="h-8 px-3.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white inline-flex items-center"
                            >
                              Details
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* RIGHT COLUMN (42%): Selected Summary + Real Tile Map + Journey Timeline */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <InteractiveRouteMapTimeline
                service={selectedService}
                originCity={originCity}
                destinationCity={destinationCity}
                cities={cities}
                departureDate={departureDate}
                passengers={passengers}
                onBookRailRoute={onBookRailRoute}
                onSelectAndContinueToHotels={onSelectAndContinueToHotels}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
