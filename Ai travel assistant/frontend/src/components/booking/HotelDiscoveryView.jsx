import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bed,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Users,
  X,
} from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import HotelCartCheckout from './HotelCartCheckout';

const HOTEL_TYPES = [
  { id: 'budget', label: 'Budget Hotels' },
  { id: '3-star', label: '3-Star Hotels' },
  { id: '4-star', label: '4-Star Hotels' },
  { id: '5-star', label: '5-Star Hotels' },
  { id: 'boutique', label: 'Boutique Hotels' },
  { id: 'resort', label: 'Resorts' },
];

const ROOM_TYPES = [
  { id: 'single', label: 'Single Room' },
  { id: 'double', label: 'Double Room' },
  { id: 'twin', label: 'Twin Room' },
  { id: 'family', label: 'Family Room' },
  { id: 'suite', label: 'Suite' },
];

const RATING_OPTIONS = [
  { value: '', label: 'Any Rating' },
  { value: '3', label: '3.0+ Stars' },
  { value: '4', label: '4.0+ Very Good' },
  { value: '4.5', label: '4.5+ Exceptional' },
];

const AMENITY_OPTIONS = [
  'Free Wi-Fi',
  'Pool',
  'Parking',
  'Breakfast',
  'Restaurant',
  'Air conditioning',
  'Mountain view',
];

const SORT_OPTIONS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'rating', label: 'Top Rated' },
  { id: 'price_low', label: 'Price: Low to High' },
  { id: 'price_high', label: 'Price: High to Low' },
  { id: 'popular', label: 'Most Popular' },
];

export default function HotelDiscoveryView({
  destinationName,
  stayHubCity,
  destinationImage,
  checkInDate,
  setCheckInDate,
  checkOutDate,
  setCheckOutDate,
  adults,
  setAdults,
  childrenCount,
  setChildrenCount,
  roomsCount,
  setRoomsCount,
  todayISO,
  onReservationCreated,
  onSwitchToHostels,
  onProceedToSummary,
}) {
  const [cityQuery, setCityQuery] = useState(() => stayHubCity || destinationName || 'Jaipur');
  const [nameSearch, setNameSearch] = useState('');
  const [sortBy, setSortBy] = useState('recommended');
  const [page, setPage] = useState(1);

  // Advanced Hotel Filters
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(25000);
  const [selectedHotelTypes, setSelectedHotelTypes] = useState([]);
  const [selectedRoomTypes, setSelectedRoomTypes] = useState([]);
  const [minRating, setMinRating] = useState('');
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [hotels, setHotels] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [matchedCity, setMatchedCity] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [detailHotel, setDetailHotel] = useState(null);
  const [cartItem, setCartItem] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const totalGuests = Math.max(1, (Number(adults) || 1) + (Number(childrenCount) || 0));

  useEffect(() => {
    const next = stayHubCity || destinationName;
    if (next) {
      setCityQuery(next);
      setPage(1);
    }
  }, [stayHubCity, destinationName]);

  const fetchHotels = useCallback(async () => {
    const cleanCity = String(cityQuery || '').trim();
    if (!cleanCity) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await dashboardApi.searchHotels({
        destination: cleanCity,
        isHotel: 'true',
        sort: sortBy,
        page,
        limit: 12,
        search: nameSearch.trim() || undefined,
        minPrice: minPrice > 0 ? minPrice : undefined,
        maxPrice: maxPrice < 25000 ? maxPrice : undefined,
        minRating: minRating || undefined,
        hotelType: selectedHotelTypes.length ? selectedHotelTypes.join(',') : undefined,
        roomType: selectedRoomTypes.length ? selectedRoomTypes.join(',') : undefined,
        amenities: selectedAmenities.length ? selectedAmenities.join(',') : undefined,
        availableOnly: availableOnly ? 'true' : undefined,
        minCapacity: totalGuests > 1 ? totalGuests : undefined,
      });
      setHotels(Array.isArray(res?.hotels) ? res.hotels : []);
      setTotalCount(Number(res?.totalCount ?? res?.hotels?.length ?? 0));
      setTotalPages(Number(res?.totalPages ?? 1));
      setMatchedCity(res?.matchedCity || cleanCity);
    } catch (err) {
      setHotels([]);
      setTotalCount(0);
      setErrorMsg(err?.response?.data?.message || 'Unable to load hotels from /api/hotels/search.');
    } finally {
      setIsLoading(false);
    }
  }, [
    cityQuery,
    sortBy,
    page,
    nameSearch,
    minPrice,
    maxPrice,
    minRating,
    selectedHotelTypes,
    selectedRoomTypes,
    selectedAmenities,
    availableOnly,
    totalGuests,
  ]);

  useEffect(() => {
    fetchHotels();
  }, [fetchHotels]);

  const toggleItem = (list, setter, value) => {
    setPage(1);
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const clearAllFilters = () => {
    setNameSearch('');
    setMinPrice(0);
    setMaxPrice(25000);
    setSelectedHotelTypes([]);
    setSelectedRoomTypes([]);
    setMinRating('');
    setSelectedAmenities([]);
    setAvailableOnly(true);
    setPage(1);
  };

  const activeFilters = useMemo(() => {
    const chips = [];
    if (nameSearch.trim()) chips.push({ key: 'search', label: `Name: ${nameSearch.trim()}`, clear: () => setNameSearch('') });
    if (minPrice > 0 || maxPrice < 25000) {
      chips.push({
        key: 'price',
        label: `₹${minPrice.toLocaleString('en-IN')} – ₹${maxPrice.toLocaleString('en-IN')}`,
        clear: () => {
          setMinPrice(0);
          setMaxPrice(25000);
        },
      });
    }
    selectedHotelTypes.forEach((ht) =>
      chips.push({ key: `ht-${ht}`, label: ht.toUpperCase(), clear: () => toggleItem(selectedHotelTypes, setSelectedHotelTypes, ht) })
    );
    selectedRoomTypes.forEach((rt) =>
      chips.push({ key: `rt-${rt}`, label: `Room: ${rt}`, clear: () => toggleItem(selectedRoomTypes, setSelectedRoomTypes, rt) })
    );
    if (minRating) chips.push({ key: 'rating', label: `${minRating}+ Rating`, clear: () => setMinRating('') });
    selectedAmenities.forEach((am) =>
      chips.push({ key: `am-${am}`, label: am, clear: () => toggleItem(selectedAmenities, setSelectedAmenities, am) })
    );
    return chips;
  }, [nameSearch, minPrice, maxPrice, selectedHotelTypes, selectedRoomTypes, minRating, selectedAmenities]);

  const handleAddToCart = (hotel, roomId = '') => {
    const resolvedRoomId = roomId || hotel?.roomTypes?.[0]?.id || '';
    setCartItem({ stay: hotel, roomId: resolvedRoomId });
  };

  const openCartCheckout = (hotel, roomId = '') => {
    const resolvedRoomId = roomId || hotel?.roomTypes?.[0]?.id || '';
    setCartItem({ stay: hotel, roomId: resolvedRoomId });
    setCheckoutOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filterPanelContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#C8AD80]">
          Filter Hotels
        </span>
        {activeFilters.length > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-[11px] text-[#C8AD80] hover:text-white underline cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* 1. Price Range */}
      <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
            Price Per Night
          </span>
          <span className="text-[11px] font-mono text-[#C8AD80]">
            ₹{minPrice.toLocaleString('en-IN')} – ₹{maxPrice.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="space-y-2">
          <input
            type="range"
            aria-label="Minimum hotel price"
            min={0}
            max={15000}
            step={500}
            value={minPrice}
            onChange={(e) => {
              const val = Math.min(Number(e.target.value), maxPrice - 500);
              setMinPrice(Math.max(0, val));
              setPage(1);
            }}
            className="w-full accent-[#C8AD80] cursor-pointer"
          />
          <input
            type="range"
            aria-label="Maximum hotel price"
            min={1000}
            max={25000}
            step={500}
            value={maxPrice}
            onChange={(e) => {
              const val = Math.max(Number(e.target.value), minPrice + 500);
              setMaxPrice(val);
              setPage(1);
            }}
            className="w-full accent-[#C8AD80] cursor-pointer"
          />
        </div>
      </div>

      {/* 2. Hotel Type */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Hotel Type
        </span>
        <div className="space-y-1.5">
          {HOTEL_TYPES.map((ht) => (
            <label key={ht.id} className="flex items-center gap-2.5 text-xs text-[#C7D0C7] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedHotelTypes.includes(ht.id)}
                onChange={() => toggleItem(selectedHotelTypes, setSelectedHotelTypes, ht.id)}
                className="accent-[#C8AD80] rounded-[2px]"
              />
              <span>{ht.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 3. Room Type */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Room Type
        </span>
        <div className="flex flex-wrap gap-1.5">
          {ROOM_TYPES.map((rt) => {
            const active = selectedRoomTypes.includes(rt.id);
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => toggleItem(selectedRoomTypes, setSelectedRoomTypes, rt.id)}
                className={`px-2.5 py-1 rounded-[3px] text-[11px] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-semibold'
                    : 'bg-[#080E0B] text-[#A4ADA4] border-white/[0.12] hover:text-white'
                }`}
              >
                {rt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Guest Rating */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Guest Rating
        </span>
        <div className="space-y-1.5">
          {RATING_OPTIONS.map((opt) => (
            <label key={opt.label} className="flex items-center gap-2.5 text-xs text-[#C7D0C7] cursor-pointer">
              <input
                type="radio"
                name="hotel-rating-filter"
                checked={minRating === opt.value}
                onChange={() => {
                  setMinRating(opt.value);
                  setPage(1);
                }}
                className="accent-[#C8AD80]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 5. Amenities */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Amenities
        </span>
        <div className="space-y-1.5">
          {AMENITY_OPTIONS.map((am) => (
            <label key={am} className="flex items-center gap-2.5 text-xs text-[#C7D0C7] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedAmenities.includes(am)}
                onChange={() => toggleItem(selectedAmenities, setSelectedAmenities, am)}
                className="accent-[#C8AD80] rounded-[2px]"
              />
              <span>{am}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 6. Availability */}
      <div className="pt-3 border-t border-white/[0.08]">
        <label className="flex items-center gap-2.5 text-xs text-[#F3F1E9] cursor-pointer">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => {
              setAvailableOnly(e.target.checked);
              setPage(1);
            }}
            className="accent-[#C8AD80] rounded-[2px]"
          />
          <span>Available rooms only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Hotel Search Header */}
      <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-[rgba(200,173,128,0.14)]">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C8AD80] block mb-1">
              Hotel Discovery · Independent Accommodation
            </span>
            <h2 className="font-atelier text-3xl text-[#F3F1E9] font-normal">
              Find Your Perfect Stay
            </h2>
            <p className="text-xs text-[#A4ADA4] mt-1">
              Verified luxury, boutique, resort, and budget hotels in{' '}
              <span className="text-[#F3F1E9] capitalize">{matchedCity || cityQuery}</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={onSwitchToHostels}
            className="h-10 px-4 rounded-[4px] bg-[#080E0B] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.26)] text-xs font-mono uppercase tracking-[0.14em] text-[#C8AD80] inline-flex items-center gap-2 cursor-pointer transition-colors self-start md:self-auto"
          >
            <Bed className="w-3.5 h-3.5" />
            <span>Looking for Backpacker Hostels?</span>
          </button>
        </div>

        {/* Search Bar Controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            fetchHotels();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-5 items-end"
        >
          <div className="lg:col-span-3">
            <label htmlFor="hotel-dest-input" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Destination
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="hotel-dest-input"
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="City or hub"
                className="w-full h-10 pl-9 pr-3 rounded-[4px] bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="hotel-checkin" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Check-In
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hotel-checkin"
                type="date"
                min={todayISO}
                value={checkInDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setCheckInDate(next);
                  if (checkOutDate <= next) setCheckOutDate(next);
                }}
                className="aveora-date-input w-full h-10 pl-9 pr-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="hotel-checkout" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Check-Out
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hotel-checkout"
                type="date"
                min={checkInDate || todayISO}
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="aveora-date-input w-full h-10 pl-9 pr-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Guests &amp; Rooms
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <select
                aria-label="Adults"
                value={adults}
                onChange={(e) => {
                  setAdults(Number(e.target.value));
                  setPage(1);
                }}
                className="h-10 px-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-[11px] font-mono text-white"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n} Ad</option>
                ))}
              </select>
              <select
                aria-label="Children"
                value={childrenCount}
                onChange={(e) => {
                  setChildrenCount(Number(e.target.value));
                  setPage(1);
                }}
                className="h-10 px-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-[11px] font-mono text-white"
              >
                {[0, 1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n} Ch</option>
                ))}
              </select>
              <select
                aria-label="Rooms"
                value={roomsCount}
                onChange={(e) => setRoomsCount(Number(e.target.value))}
                className="h-10 px-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-[11px] font-mono text-white"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n} Rm</option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full h-10 px-4 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search Hotels</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main Content Grid: Desktop Filter Sidebar + Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-5 sticky top-24">
          {filterPanelContent}
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-4">
          {/* Toolbar: Hotel Name Search + Sort + Mobile Filter Trigger */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)]">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#809587] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={nameSearch}
                  onChange={(e) => {
                    setNameSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by hotel name..."
                  className="w-full h-9 pl-8 pr-3 rounded-[4px] bg-[#080E0B] border border-white/[0.12] text-xs text-white focus:border-[#C8AD80] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden h-9 px-3 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.28)] text-xs text-[#F3F1E9] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#C8AD80]" />
                <span>Filters</span>
                {activeFilters.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#C8AD80] text-[#080E0B] text-[10px] font-bold">
                    {activeFilters.length}
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <span className="text-xs font-mono text-[#809587]">
                {totalCount} {totalCount === 1 ? 'hotel' : 'hotels'}
              </span>
              <select
                aria-label="Sort hotels"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-3 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-xs text-[#F3F1E9]"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    Sort: {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Filter Indicators */}
          {activeFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeFilters.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#142019] border border-[#C8AD80]/35 text-[11px] text-[#F3F1E9] cursor-pointer hover:border-[#C8AD80]"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3 text-[#C8AD80]" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[11px] text-[#C8AD80] hover:text-white underline ml-1 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          )}

          {/* Error State */}
          {errorMsg && (
            <div role="alert" className="p-4 rounded-xl bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Listings */}
          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2.5 text-xs text-[#A4ADA4]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C8AD80]" />
              <span>Loading verified hotels...</span>
            </div>
          ) : hotels.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] text-center space-y-3">
              <Building2 className="w-7 h-7 text-[#C8AD80] mx-auto" />
              <h3 className="font-atelier text-2xl text-[#F3F1E9]">No Matching Hotels Found</h3>
              <p className="text-xs text-[#A4ADA4] max-w-md mx-auto">
                No hotels in {matchedCity || cityQuery} matched your active filters. Try clearing filters or exploring backpacker hostels.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {activeFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="h-9 px-4 rounded-[4px] bg-[#C8AD80] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSwitchToHostels}
                  className="h-9 px-4 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.28)] text-xs text-[#F3F1E9] cursor-pointer"
                >
                  Browse Hostels &amp; Dorms
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {cartItem && (
                <div className="p-4 rounded-xl bg-[#142019] border border-[#C8AD80]/45 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#C8AD80]/15 border border-[#C8AD80]/40 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4 text-[#C8AD80]" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
                        Hotel Cart Ready
                      </span>
                      <p className="text-sm text-[#F3F1E9] font-medium truncate">
                        {cartItem.stay?.name}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCartItem(null)}
                      className="h-9 px-3 rounded-[4px] border border-white/[0.14] text-[11px] text-[#9BA3B2] hover:text-white cursor-pointer"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutOpen(true)}
                      className="h-9 px-4 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Proceed to Checkout</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
              {hotels.map((hotel) => {
                const roomList = Array.isArray(hotel.roomTypes) ? hotel.roomTypes : [];
                const totalUnits = roomList.reduce((sum, r) => sum + (Number(r.availableUnits) || 0), 0);
                const freeCancel = Boolean(hotel.policies?.freeCancellation) || roomList.some((r) => String(r.cancellation || '').toLowerCase().includes('free'));
                const displayPrice = hotel.price || roomList[0]?.pricePerNight || null;

                return (
                  <article
                    key={hotel.id}
                    className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] hover:border-[#C8AD80]/50 transition-colors overflow-hidden"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12">
                      {/* Visual Column */}
                      <div className="md:col-span-4 relative min-h-[180px] bg-[#080E0B] flex flex-col justify-between p-4 border-b md:border-b-0 md:border-r border-[rgba(200,173,128,0.14)] overflow-hidden">
                        {(hotel.imageUrl || hotel.images?.[0] || destinationImage) && (
                          <img
                            src={hotel.imageUrl || hotel.images?.[0] || destinationImage}
                            alt={hotel.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className={`absolute inset-0 w-full h-full object-cover ${
                              hotel.imageUrl || hotel.images?.[0] ? 'opacity-85' : 'opacity-35'
                            }`}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#080E0B] via-[#080E0B]/55 to-transparent" />
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-[3px] bg-[#142019]/90 border border-[rgba(200,173,128,0.25)] text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8AD80]">
                            {hotel.category || hotel.type || 'Hotel'}
                          </span>
                          {hotel.rating && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#080E0B]/85 border border-white/[0.12] text-xs font-mono text-[#C8AD80]">
                              <Star className="w-3 h-3 fill-[#C8AD80]" />
                              {hotel.rating}
                            </span>
                          )}
                        </div>
                        <div className="relative z-10 pt-8">
                          <span className="text-[11px] font-mono text-[#C7D0C7] flex items-center gap-1 capitalize">
                            <MapPin className="w-3 h-3 text-[#C8AD80]" />
                            {hotel.city}
                          </span>
                        </div>
                      </div>

                      {/* Details Column */}
                      <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5">
                            <h3 className="font-atelier text-2xl text-[#F3F1E9] leading-snug">
                              {hotel.name}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A4ADA4]">
                              {hotel.ratingCount > 0 && <span>{hotel.ratingCount} verified reviews</span>}
                              {hotel.isCsvReferenceTariff ? (
                                <span className="text-[#C8AD80] font-mono">
                                  • {hotel.dataStatus || 'Reference Tariff'} (Not Live Availability)
                                  {hotel.researchDate ? ` · Researched ${hotel.researchDate}` : ''}
                                  {hotel.sourceId ? ` · Source ${hotel.sourceId}` : ''}
                                </span>
                              ) : (
                                totalUnits > 0 && (
                                  <span className="text-emerald-400 font-mono">
                                    • {totalUnits} rooms available
                                  </span>
                                )
                              )}
                              {freeCancel && (
                                <span className="inline-flex items-center gap-1 text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Free cancellation
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-left sm:text-right shrink-0">
                            {displayPrice ? (
                              <>
                                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#809587] block">
                                  {hotel.isCsvReferenceTariff ? (hotel.priceBasis || 'Indicative Tariff') : 'Per Night'}
                                </span>
                                <span className="text-xl font-mono font-semibold text-[#F3F1E9]">
                                  ₹{Math.round(displayPrice).toLocaleString('en-IN')}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs font-mono text-[#809587]">Rate on inquiry</span>
                            )}
                          </div>
                        </div>

                        {/* Room Types & Amenities */}
                        <div className="space-y-2.5">
                          {roomList.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {roomList.slice(0, 3).map((room) => (
                                <span
                                  key={room.id}
                                  className="px-2 py-0.5 rounded-[3px] bg-[#080E0B] border border-[rgba(200,173,128,0.2)] text-[11px] text-[#F3F1E9]"
                                >
                                  {room.name} · ₹{Math.round(room.pricePerNight).toLocaleString('en-IN')}
                                </span>
                              ))}
                            </div>
                          )}

                          {Array.isArray(hotel.features) && hotel.features.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {hotel.features.slice(0, 6).map((feat, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded-[3px] bg-[#142019] text-[10.5px] text-[#A4ADA4]"
                                >
                                  {feat}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                          <button
                            type="button"
                            onClick={() => setDetailHotel(hotel)}
                            className="inline-flex items-center gap-1.5 text-xs text-[#C8AD80] hover:text-white cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAddToCart(hotel, roomList[0]?.id || '')}
                              className={`h-9 px-3.5 rounded-[4px] border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                cartItem?.stay?.id === hotel.id
                                  ? 'bg-[#142019] border-[#C8AD80] text-[#C8AD80]'
                                  : 'bg-[#0B120E] border-white/[0.16] text-[#F3F1E9] hover:border-[#C8AD80]/60'
                              }`}
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{cartItem?.stay?.id === hotel.id ? 'In Cart' : 'Add to Cart'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openCartCheckout(hotel, roomList[0]?.id || '')}
                              className="h-9 px-5 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>Book Now</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3 rounded-[4px] bg-[#101A14] border border-white/[0.14] text-xs text-[#F3F1E9] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <span className="text-xs font-mono text-[#809587]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-9 px-3 rounded-[4px] bg-[#101A14] border border-white/[0.14] text-xs text-[#F3F1E9] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Continue to Trip Summary Footer */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onProceedToSummary}
          className="h-10 px-5 rounded-[4px] bg-[#142019] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.3)] text-xs font-mono uppercase tracking-[0.16em] text-[#C8AD80] inline-flex items-center gap-2 cursor-pointer"
        >
          <span>Review Trip Summary</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mobile Slide-in Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/75 backdrop-blur-sm"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="w-80 max-w-[85vw] h-full bg-[#101A14] border-r border-[rgba(200,173,128,0.22)] p-5 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8AD80]">
                Hotel Filters
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close hotel filters"
                className="p-1.5 rounded bg-[#080E0B] text-[#A4ADA4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {filterPanelContent}
          </div>
        </div>
      )}

      {/* Hotel Detail Modal */}
      {detailHotel && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setDetailHotel(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.28)] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block mb-1">
                  {detailHotel.category || detailHotel.type} · {detailHotel.city}
                </span>
                <h3 className="font-atelier text-3xl text-[#F3F1E9]">{detailHotel.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailHotel(null)}
                aria-label="Close hotel details"
                className="p-2 rounded bg-[#080E0B] text-[#A4ADA4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {Array.isArray(detailHotel.images) && detailHotel.images.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {detailHotel.images.slice(0, 3).map((imgUrl, idx) => (
                  <img
                    key={idx}
                    src={imgUrl}
                    alt={`${detailHotel.name} ${idx + 1}`}
                    className="w-full h-28 object-cover rounded-lg border border-white/[0.08]"
                  />
                ))}
              </div>
            )}

            {Array.isArray(detailHotel.features) && detailHotel.features.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {detailHotel.features.map((f, i) => (
                  <span key={i} className="px-2.5 py-1 rounded bg-[#142019] border border-white/[0.08] text-xs text-[#C7D0C7]">
                    {f}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <h4 className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8AD80]">
                Available Room Categories
              </h4>
              {(detailHotel.roomTypes || []).map((room) => (
                <div
                  key={room.id}
                  className="p-4 rounded-lg bg-[#080E0B] border border-[rgba(200,173,128,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-[#F3F1E9]">{room.name}</div>
                    <div className="text-xs text-[#A4ADA4]">
                      {room.bedType} · {room.capacity} · {room.mealPlan || 'Room Only'}
                    </div>
                    {room.cancellation && (
                      <div className="text-[11px] text-emerald-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        <span>{room.cancellation}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-base font-mono font-semibold text-[#F3F1E9]">
                      ₹{Math.round(room.pricePerNight).toLocaleString('en-IN')}/night
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const target = detailHotel;
                        setDetailHotel(null);
                        openCartCheckout(target, room.id);
                      }}
                      className="h-9 px-4 rounded-[4px] bg-[#C8AD80] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                    >
                      Book Room
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Amazon-style Hotel Cart & Razorpay/FamPay Checkout Overlay */}
      {checkoutOpen && cartItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#070C09]/95 backdrop-blur-sm p-4 sm:p-6 lg:p-10">
          <div className="max-w-6xl mx-auto">
            <HotelCartCheckout
              cartItem={cartItem}
              onUpdateCart={(next) => setCartItem(next)}
              onRemoveCart={() => {
                setCartItem(null);
                setCheckoutOpen(false);
              }}
              onBackToHotels={() => setCheckoutOpen(false)}
              checkInDate={checkInDate}
              checkOutDate={checkOutDate}
              adults={adults}
              childrenCount={childrenCount}
              roomsCount={roomsCount}
              onReservationCompleted={(res) => {
                onReservationCreated?.(res);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
