import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bed,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
  X,
} from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import StayReservationModal from './StayReservationModal';

const DORM_TYPES = [
  { id: 'mixed-dorm', label: 'Mixed Dormitory' },
  { id: 'female-dorm', label: 'Female-Only Dorm' },
  { id: 'capsule', label: 'Smart Capsule Pod' },
];

const HOSTEL_AMENITIES = [
  'Free Wi-Fi',
  'Lockers',
  'Air Conditioning',
  'Common Lounge',
  'Rooftop Cafe',
];

const RATING_OPTIONS = [
  { value: '', label: 'Any Rating' },
  { value: '3', label: '3.0+ Good' },
  { value: '4', label: '4.0+ Very Good' },
  { value: '4.5', label: '4.5+ Backpacker Favorite' },
];

export default function HostelDiscoveryView({
  destinationName,
  stayHubCity,
  destinationImage,
  checkInDate,
  setCheckInDate,
  checkOutDate,
  setCheckOutDate,
  guests,
  setGuests,
  todayISO,
  onReservationCreated,
  onSwitchToHotels,
  onProceedToSummary,
}) {
  const [cityQuery, setCityQuery] = useState(() => stayHubCity || destinationName || 'Jaipur');
  const [hostelSearch, setHostelSearch] = useState('');
  const [sortBy, setSortBy] = useState('recommended');

  // Hostel-specific filters
  const [maxPrice, setMaxPrice] = useState(5000);
  const [selectedDormTypes, setSelectedDormTypes] = useState([]);
  const [privateRoomsOnly, setPrivateRoomsOnly] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [minRating, setMinRating] = useState('');
  const [availableOnly, setAvailableOnly] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [hostels, setHostels] = useState([]);
  const [matchedCity, setMatchedCity] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [detailHostel, setDetailHostel] = useState(null);
  const [bookingHostel, setBookingHostel] = useState(null);
  const [initialRoomId, setInitialRoomId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const next = stayHubCity || destinationName;
    if (next) setCityQuery(next);
  }, [stayHubCity, destinationName]);

  const fetchHostels = useCallback(async () => {
    const cleanCity = String(cityQuery || '').trim();
    if (!cleanCity) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const roomTypesToSend = [...selectedDormTypes];
      if (privateRoomsOnly && !roomTypesToSend.includes('private')) {
        roomTypesToSend.push('private');
      }

      const res = await dashboardApi.searchHotels({
        destination: cleanCity,
        isHostel: 'true',
        sort: sortBy,
        limit: 60,
        search: hostelSearch.trim() || undefined,
        maxPrice: maxPrice < 5000 ? maxPrice : undefined,
        minRating: minRating || undefined,
        roomType: roomTypesToSend.length ? roomTypesToSend.join(',') : undefined,
        amenities: selectedAmenities.length ? selectedAmenities.join(',') : undefined,
        availableOnly: availableOnly ? 'true' : undefined,
      });
      setHostels(Array.isArray(res?.hotels) ? res.hotels : []);
      setMatchedCity(res?.matchedCity || cleanCity);
    } catch (err) {
      setHostels([]);
      setErrorMsg(err?.response?.data?.message || 'Unable to load hostels from /api/hotels/search.');
    } finally {
      setIsLoading(false);
    }
  }, [
    cityQuery,
    sortBy,
    hostelSearch,
    maxPrice,
    selectedDormTypes,
    privateRoomsOnly,
    selectedAmenities,
    minRating,
    availableOnly,
  ]);

  useEffect(() => {
    fetchHostels();
  }, [fetchHostels]);

  const toggleItem = (list, setter, value) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const clearFilters = () => {
    setHostelSearch('');
    setMaxPrice(5000);
    setSelectedDormTypes([]);
    setPrivateRoomsOnly(false);
    setSelectedAmenities([]);
    setMinRating('');
    setAvailableOnly(true);
  };

  const activeCount = useMemo(() => {
    let c = 0;
    if (hostelSearch.trim()) c++;
    if (maxPrice < 5000) c++;
    c += selectedDormTypes.length;
    if (privateRoomsOnly) c++;
    c += selectedAmenities.length;
    if (minRating) c++;
    return c;
  }, [hostelSearch, maxPrice, selectedDormTypes, privateRoomsOnly, selectedAmenities, minRating]);

  const openBookingModal = (hostel, roomId = '') => {
    setBookingHostel(hostel);
    setInitialRoomId(roomId);
    setModalOpen(true);
  };

  const filterPanelContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#C8AD80]">
          Hostel &amp; Dorm Filters
        </span>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-[11px] text-[#C8AD80] hover:text-white underline cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Price Range */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
            Max Bed / Night
          </span>
          <span className="text-[11px] font-mono text-[#C8AD80]">
            Up to ₹{maxPrice.toLocaleString('en-IN')}
          </span>
        </div>
        <input
          type="range"
          aria-label="Maximum hostel price"
          min={300}
          max={5000}
          step={100}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#C8AD80] cursor-pointer"
        />
      </div>

      {/* Dormitory Type */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Dormitory &amp; Pod Type
        </span>
        <div className="space-y-1.5">
          {DORM_TYPES.map((dt) => (
            <label key={dt.id} className="flex items-center gap-2.5 text-xs text-[#C7D0C7] cursor-pointer">
              <input
                type="checkbox"
                checked={selectedDormTypes.includes(dt.id)}
                onChange={() => toggleItem(selectedDormTypes, setSelectedDormTypes, dt.id)}
                className="accent-[#C8AD80] rounded-[2px]"
              />
              <span>{dt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Private Rooms */}
      <div className="pt-3 border-t border-white/[0.08]">
        <label className="flex items-center gap-2.5 text-xs text-[#F3F1E9] cursor-pointer">
          <input
            type="checkbox"
            checked={privateRoomsOnly}
            onChange={(e) => setPrivateRoomsOnly(e.target.checked)}
            className="accent-[#C8AD80] rounded-[2px]"
          />
          <span>Include Private Rooms</span>
        </label>
      </div>

      {/* Guest Rating */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Guest Rating
        </span>
        <div className="space-y-1.5">
          {RATING_OPTIONS.map((opt) => (
            <label key={opt.label} className="flex items-center gap-2.5 text-xs text-[#C7D0C7] cursor-pointer">
              <input
                type="radio"
                name="hostel-rating-filter"
                checked={minRating === opt.value}
                onChange={() => setMinRating(opt.value)}
                className="accent-[#C8AD80]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Amenities */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08]">
        <span className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
          Backpacker Amenities
        </span>
        <div className="space-y-1.5">
          {HOSTEL_AMENITIES.map((am) => (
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

      {/* Availability */}
      <div className="pt-3 border-t border-white/[0.08]">
        <label className="flex items-center gap-2.5 text-xs text-[#F3F1E9] cursor-pointer">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="accent-[#C8AD80] rounded-[2px]"
          />
          <span>Available beds &amp; pods only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Hostel Discovery Header */}
      <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-[rgba(200,173,128,0.14)]">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C8AD80] block mb-1">
              Hostel &amp; Dorm Discovery · Independent Accommodation
            </span>
            <h2 className="font-atelier text-3xl text-[#F3F1E9] font-normal">
              Discover Backpacker Stays
            </h2>
            <p className="text-xs text-[#A4ADA4] mt-1">
              Community hostels, female-only dormitories, and soundproof sleep pods in{' '}
              <span className="text-[#F3F1E9] capitalize">{matchedCity || cityQuery}</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={onSwitchToHotels}
            className="h-10 px-4 rounded-[4px] bg-[#080E0B] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.26)] text-xs font-mono uppercase tracking-[0.14em] text-[#C8AD80] inline-flex items-center gap-2 cursor-pointer transition-colors self-start md:self-auto"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Looking for Hotels &amp; Resorts?</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchHostels();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-5 items-end"
        >
          <div className="lg:col-span-3">
            <label htmlFor="hostel-dest-input" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Destination
            </label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="hostel-dest-input"
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="City or backpacker hub"
                className="w-full h-10 pl-9 pr-3 rounded-[4px] bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="hostel-checkin" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Check-In
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hostel-checkin"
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
            <label htmlFor="hostel-checkout" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Check-Out
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hostel-checkout"
                type="date"
                min={checkInDate || todayISO}
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="aveora-date-input w-full h-10 pl-9 pr-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="hostel-guests" className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1.5">
              Guests
            </label>
            <div className="relative">
              <Users className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="hostel-guests"
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full h-10 pl-9 pr-2 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n} {n === 1 ? 'Guest' : 'Guests'}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              className="w-full h-10 px-4 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search Hostels</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-5 sticky top-24">
          {filterPanelContent}
        </aside>

        <div className="lg:col-span-9 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)]">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#809587] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={hostelSearch}
                  onChange={(e) => setHostelSearch(e.target.value)}
                  placeholder="Search hostel or pod name..."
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
                {activeCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#C8AD80] text-[#080E0B] text-[10px] font-bold">
                    {activeCount}
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <span className="text-xs font-mono text-[#809587]">
                {hostels.length} {hostels.length === 1 ? 'hostel' : 'hostels'}
              </span>
              <select
                aria-label="Sort hostels"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-9 px-3 rounded-[4px] bg-[#080E0B] border border-white/[0.14] text-xs text-[#F3F1E9]"
              >
                <option value="recommended">Sort: Recommended</option>
                <option value="rating">Sort: Top Rated</option>
                <option value="price_low">Sort: Price Low to High</option>
                <option value="price_high">Sort: Price High to Low</option>
              </select>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="p-4 rounded-xl bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-16 flex items-center justify-center gap-2.5 text-xs text-[#A4ADA4]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C8AD80]" />
              <span>Loading backpacker hostels &amp; dorms...</span>
            </div>
          ) : hostels.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] text-center space-y-3">
              <Bed className="w-7 h-7 text-[#C8AD80] mx-auto" />
              <h3 className="font-atelier text-2xl text-[#F3F1E9]">No Matching Hostels Found</h3>
              <p className="text-xs text-[#A4ADA4] max-w-md mx-auto">
                No hostels or dormitories in {matchedCity || cityQuery} matched your active filters.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="h-9 px-4 rounded-[4px] bg-[#C8AD80] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSwitchToHotels}
                  className="h-9 px-4 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.28)] text-xs text-[#F3F1E9] cursor-pointer"
                >
                  Browse Hotels Instead
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hostels.map((hostel) => {
                const roomList = Array.isArray(hostel.roomTypes) ? hostel.roomTypes : [];
                const totalBeds = roomList.reduce((sum, r) => sum + (Number(r.availableUnits) || 0), 0);
                const lowestBed = roomList.length
                  ? Math.min(...roomList.map((r) => Number(r.pricePerNight) || 99999))
                  : hostel.price || 499;

                return (
                  <article
                    key={hostel.id}
                    className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.18)] hover:border-[#C8AD80]/50 transition-colors flex flex-col justify-between overflow-hidden"
                  >
                    <div>
                      <div className="relative h-36 bg-[#080E0B] p-4 flex flex-col justify-between border-b border-[rgba(200,173,128,0.14)] overflow-hidden">
                        {(hostel.imageUrl || hostel.images?.[0] || destinationImage) && (
                          <img
                            src={hostel.imageUrl || hostel.images?.[0] || destinationImage}
                            alt={hostel.name}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className={`absolute inset-0 w-full h-full object-cover ${
                              hostel.imageUrl || hostel.images?.[0] ? 'opacity-85' : 'opacity-30'
                            }`}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#080E0B] via-[#080E0B]/55 to-transparent" />
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-[3px] bg-[#142019]/90 border border-[rgba(200,173,128,0.25)] text-[10px] font-mono uppercase tracking-[0.14em] text-[#C8AD80]">
                            {hostel.type || 'Backpacker Hostel'}
                          </span>
                          {hostel.rating && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#080E0B]/85 border border-white/[0.12] text-xs font-mono text-[#C8AD80]">
                              <Star className="w-3 h-3 fill-[#C8AD80]" />
                              {hostel.rating}
                            </span>
                          )}
                        </div>
                        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-[#C7D0C7]">
                          <span className="flex items-center gap-1 capitalize">
                            <MapPin className="w-3 h-3 text-[#C8AD80]" />
                            {hostel.city}
                          </span>
                          {totalBeds > 0 && (
                            <span className="text-emerald-400">{totalBeds} beds/pods open</span>
                          )}
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-atelier text-2xl text-[#F3F1E9] leading-snug">
                            {hostel.name}
                          </h3>
                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-mono uppercase text-[#809587] block">
                              From
                            </span>
                            <span className="text-lg font-mono font-semibold text-[#F3F1E9]">
                              ₹{Math.round(lowestBed).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        {roomList.length > 0 && (
                          <div className="space-y-1.5">
                            {roomList.slice(0, 3).map((room) => (
                              <div
                                key={room.id}
                                className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded bg-[#080E0B] border border-white/[0.08]"
                              >
                                <span className="text-[#F3F1E9] truncate pr-2">{room.name}</span>
                                <span className="font-mono text-[#C8AD80] shrink-0">
                                  ₹{Math.round(room.pricePerNight).toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {Array.isArray(hostel.features) && hostel.features.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {hostel.features.slice(0, 5).map((f, i) => (
                              <span key={i} className="px-2 py-0.5 rounded bg-[#142019] text-[10.5px] text-[#A4ADA4]">
                                {f}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3 bg-[#0C1410]">
                      <button
                        type="button"
                        onClick={() => setDetailHostel(hostel)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#C8AD80] hover:text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Details</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openBookingModal(hostel, roomList[0]?.id || '')}
                        className="h-9 px-4 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[11px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Book Bed / Room</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Continue to Summary */}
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

      {/* Mobile Filter Drawer */}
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
                Hostel Filters
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close hostel filters"
                className="p-1.5 rounded bg-[#080E0B] text-[#A4ADA4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {filterPanelContent}
          </div>
        </div>
      )}

      {/* Hostel Detail Modal */}
      {detailHostel && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setDetailHostel(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.28)] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block mb-1">
                  {detailHostel.type || 'Backpacker Hostel'} · {detailHostel.city}
                </span>
                <h3 className="font-atelier text-3xl text-[#F3F1E9]">{detailHostel.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailHostel(null)}
                aria-label="Close hostel details"
                className="p-2 rounded bg-[#080E0B] text-[#A4ADA4] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {Array.isArray(detailHostel.images) && detailHostel.images.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {detailHostel.images.slice(0, 3).map((imgUrl, idx) => (
                  <img
                    key={idx}
                    src={imgUrl}
                    alt={`${detailHostel.name} ${idx + 1}`}
                    className="w-full h-28 object-cover rounded-lg border border-white/[0.08]"
                  />
                ))}
              </div>
            )}

            <div className="space-y-3">
              <h4 className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8AD80]">
                Dormitory Beds, Pods &amp; Private Rooms
              </h4>
              {(detailHostel.roomTypes || []).map((room) => (
                <div
                  key={room.id}
                  className="p-4 rounded-lg bg-[#080E0B] border border-[rgba(200,173,128,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-[#F3F1E9]">{room.name}</div>
                    <div className="text-xs text-[#A4ADA4]">
                      {room.bedType} · {room.capacity}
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
                        const target = detailHostel;
                        setDetailHostel(null);
                        openBookingModal(target, room.id);
                      }}
                      className="h-9 px-4 rounded-[4px] bg-[#C8AD80] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <StayReservationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        stay={bookingHostel}
        initialRoomId={initialRoomId}
        cityQuery={matchedCity || cityQuery}
        defaultCheckIn={checkInDate}
        defaultCheckOut={checkOutDate}
        defaultGuests={guests}
        onReservationCreated={(res) => {
          onReservationCreated?.(res);
        }}
      />
    </div>
  );
}
