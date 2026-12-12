import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bed,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../services/api/dashboardApi';
import StayReservationModal from './StayReservationModal';

const STAY_TABS = [
  { id: 'all', label: 'All Stays' },
  { id: 'hostel', label: 'Hostels & Dorms' },
  { id: 'budget', label: 'Budget (Under ₹1,500)' },
  { id: 'homestay', label: 'Homestays & Resorts' },
  { id: 'luxury', label: '3–5 Star Hotels' },
];

const SURFACE_THEMES = {
  emerald: {
    shell: 'bg-[#101A14] border-[rgba(200,173,128,0.2)]',
    sub: 'bg-[#080E0B] border-[rgba(200,173,128,0.16)]',
    card: 'bg-[#142019]/85 border-[rgba(200,173,128,0.18)] hover:border-[#C8AD80]/50',
    accent: '#C8AD80',
  },
  obsidian: {
    shell: 'bg-[#0B111A] border-white/[0.12]',
    sub: 'bg-[#060A10] border-white/[0.10]',
    card: 'bg-[#060A10] border-white/[0.12] hover:border-[#C7AD85]/50',
    accent: '#C7AD85',
  },
  atelier: {
    shell: 'bg-[#111A14] border-[#C4A77D]/18',
    sub: 'bg-[#0B100D] border-[#C4A77D]/14',
    card: 'bg-[#0B100D]/80 border-[#C4A77D]/16 hover:border-[#C4A77D]/45',
    accent: '#C4A77D',
  },
};

export default function StayBookingPanel({
  destinationName,
  stayHubCity,
  defaultCheckIn,
  defaultCheckOut,
  defaultGuests = 1,
  bookedJourney = null,
  variant = 'obsidian',
  allowCityInput = false,
  initialCategory = 'all',
  title = 'Hotels, Hostels & Curated Stays',
}) {
  const { isAuthenticated } = useAuth();
  const tokens = SURFACE_THEMES[variant] || SURFACE_THEMES.obsidian;

  const [cityQuery, setCityQuery] = useState(() => stayHubCity || destinationName || 'Jaipur');
  const [searchInput, setSearchInput] = useState(() => stayHubCity || destinationName || 'Jaipur');
  const [activeTab, setActiveTab] = useState(initialCategory);
  const [sortBy, setSortBy] = useState('rating');
  const [nameFilter, setNameFilter] = useState('');

  const [stays, setStays] = useState([]);
  const [diningOptions, setDiningOptions] = useState([]);
  const [availableCities, setAvailableCities] = useState([]);
  const [matchedCity, setMatchedCity] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedStay, setSelectedStay] = useState(null);
  const [initialRoomId, setInitialRoomId] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailStay, setDetailStay] = useState(null);
  const detailDialogRef = useRef(null);

  const [reservations, setReservations] = useState([]);
  const [showReservations, setShowReservations] = useState(false);
  const [isLoadingRes, setIsLoadingRes] = useState(false);
  const [inspectedReservation, setInspectedReservation] = useState(null);
  const [inspectError, setInspectError] = useState('');

  useEffect(() => {
    const next = stayHubCity || destinationName;
    if (next) {
      setCityQuery(next);
      setSearchInput(next);
    }
  }, [stayHubCity, destinationName]);

  const loadStays = useCallback(async (city, sort = sortBy) => {
    const clean = String(city || '').trim();
    if (!clean) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await dashboardApi.searchHotels({
        destination: clean,
        sort,
        limit: 100,
      });
      setStays(Array.isArray(res?.hotels) ? res.hotels : []);
      setDiningOptions(Array.isArray(res?.diningOptions) ? res.diningOptions : []);
      setMatchedCity(res?.matchedCity || clean);
    } catch (err) {
      setStays([]);
      setErrorMsg(
        err?.response?.data?.message ||
          'Unable to reach /api/hotels/search. Verify the Express backend is running.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    loadStays(cityQuery, sortBy);
  }, [cityQuery, sortBy, loadStays]);

  useEffect(() => {
    let active = true;
    dashboardApi
      .getHotelCities()
      .then((res) => {
        if (active && Array.isArray(res?.cities)) {
          setAvailableCities(res.cities);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const el = detailDialogRef.current;
    if (!el) return;
    if (detailStay && !el.open) {
      el.showModal();
    } else if (!detailStay && el.open) {
      el.close();
    }
  }, [detailStay]);

  const loadReservations = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingRes(true);
    try {
      const res = await dashboardApi.getHotelReservations({ page: 1, limit: 20, scope: 'mine' });
      setReservations(Array.isArray(res?.reservations) ? res.reservations : []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to load your saved hotel reservations.');
    } finally {
      setIsLoadingRes(false);
    }
  }, [isAuthenticated]);

  const handleInspectReservation = async (resId) => {
    setInspectError('');
    try {
      const res = await dashboardApi.getHotelReservationById(resId);
      setInspectedReservation(res?.reservation || null);
    } catch (err) {
      setInspectError(err?.response?.data?.message || 'Failed to fetch full stay voucher details.');
    }
  };

  useEffect(() => {
    if (showReservations && isAuthenticated) {
      loadReservations();
    }
  }, [showReservations, isAuthenticated, loadReservations]);

  const isHostelStay = (h) =>
    Boolean(h?.isHostel) ||
    /hostel|dorm|zostel|hosteller|capsule|pod|backpacker|bunk/i.test(
      `${h?.name || ''} ${h?.category || ''} ${h?.type || ''}`
    );

  const tabCounts = useMemo(() => {
    const hostelList = stays.filter(isHostelStay);
    const budgetList = stays.filter((h) => h.price && Number(h.price) <= 1500);
    const homestayList = stays.filter((h) =>
      /homestay|villa|apartment|resort|cottag/i.test(`${h.category || ''} ${h.type || ''}`)
    );
    const hotelList = stays.filter(
      (h) => !isHostelStay(h) && !/homestay|villa/i.test(h.category || '')
    );
    return {
      all: stays.length,
      hostel: hostelList.length,
      budget: budgetList.length,
      homestay: homestayList.length,
      luxury: hotelList.length,
    };
  }, [stays]);

  const filteredStays = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    let list = stays;

    if (activeTab === 'hostel') {
      const labeledHostels = list.filter(isHostelStay);
      // If CSV has no explicitly named hostel rows for a given tier-2 city, surface lowest-price backpacker stays transparently
      list =
        labeledHostels.length > 0
          ? labeledHostels
          : list.filter((h) => h.price && Number(h.price) <= 1500);
    } else if (activeTab === 'budget') {
      list = list.filter((h) => h.price && Number(h.price) <= 1500);
    } else if (activeTab === 'homestay') {
      list = list.filter((h) =>
        /homestay|villa|apartment|resort|cottag/i.test(`${h.category || ''} ${h.type || ''}`)
      );
    } else if (activeTab === 'luxury') {
      list = list.filter(
        (h) => !isHostelStay(h) && !/homestay|villa/i.test(h.category || '')
      );
    }

    if (q) {
      list = list.filter(
        (h) =>
          (h.name || '').toLowerCase().includes(q) ||
          (h.category || '').toLowerCase().includes(q) ||
          (h.features || []).some((f) => f.toLowerCase().includes(q))
      );
    }

    return list.slice(0, 12);
  }, [stays, activeTab, nameFilter]);

  const showHostelBudgetFallbackNote =
    activeTab === 'hostel' && tabCounts.hostel === 0 && filteredStays.length > 0;

  const handleCancelStay = async (resId) => {
    try {
      await dashboardApi.cancelHotelReservation(resId, 'User requested cancellation');
      loadReservations();
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to cancel stay reservation.');
    }
  };

  return (
    <div className={`rounded-xl border p-5 sm:p-7 space-y-5 ${tokens.shell}`}>
      {/* Post-Booking Context Banner when navigated right after booking a destination */}
      {bookedJourney && (
        <div className="p-4 rounded-lg bg-[#142219] border border-[#C8AD80]/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#91B39A] shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="text-white font-medium">
                Destination Journey Booked ({bookedJourney.booking_reference || bookedJourney.pnr})
              </p>
              <p className="text-[#91B39A]">
                Check-in dates are synced to {bookedJourney.journey_date || defaultCheckIn}. Select your hotel, hostel dorm, or homestay below to complete your trip.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80]">
            Step 02 · Accommodation
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C8AD80] mb-1">
            <Building2 className="w-3.5 h-3.5" />
            <span>Accommodation &amp; Hostels</span>
          </div>
          <h3 className="font-atelier text-2xl sm:text-3xl font-normal text-white">
            {title}
          </h3>
          <p className="text-xs text-[#9BA3B2] mt-1">
            {matchedCity
              ? `Showing verified hotels, backpacker hostels & stays near ${destinationName || matchedCity} (hub: ${matchedCity}${diningOptions.length ? `, ${diningOptions.length} with dining` : ''}).`
              : `Search verified hotels, hostels, dorms, and heritage stays.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setShowReservations((v) => !v)}
              className={`px-3.5 py-2 rounded-full border text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showReservations
                  ? 'bg-[#C8AD80] text-[#05080D] border-[#C8AD80] font-semibold'
                  : 'bg-[#060A10] text-[#C8AD80] border-white/[0.14] hover:border-[#C8AD80]/60'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>{showReservations ? 'Back to Stays' : 'My Stay Bookings'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Reservations List Drawer View */}
      {showReservations ? (
        <div className={`p-4 rounded-lg border space-y-3 ${tokens.sub}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-[0.18em] text-[#C8AD80]">
              Confirmed Hotel &amp; Hostel Reservations
            </span>
            <button
              type="button"
              onClick={loadReservations}
              className="text-[11px] font-mono text-[#9BA3B2] hover:text-white cursor-pointer"
            >
              Refresh
            </button>
          </div>
          {isLoadingRes ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#9BA3B2]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C8AD80]" />
              <span>Loading stay reservations...</span>
            </div>
          ) : reservations.length === 0 ? (
            <p className="text-xs text-[#9BA3B2] py-4">
              No hotel or hostel reservations booked on your account yet. Select a stay below to book.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {reservations.map((r) => (
                <div
                  key={r.id || r.reservation_code}
                  className="p-3.5 rounded-lg bg-[#0B111A] border border-white/[0.1] space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#C8AD80]">
                      {r.bookingReference || r.reservation_code || r.id}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/[0.06] font-mono text-[10px] text-white">
                      {r.status}
                    </span>
                  </div>
                  <p className="font-medium text-white">
                    {r.hotelName || r.hotel_name}
                  </p>
                  <p className="text-[#9BA3B2]">
                    {r.roomType || r.room_type} &bull; {r.checkInDate || r.check_in_date} &rarr;{' '}
                    {r.checkOutDate || r.check_out_date}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        handleInspectReservation(r.bookingReference || r.reservation_code || r.id)
                      }
                      className="text-[10.5px] font-mono text-[#C8AD80] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Inspect Voucher</span>
                    </button>
                    {r.status !== 'CANCELLED' && r.status !== 'REFUNDED' && (
                      <button
                        type="button"
                        onClick={() => handleCancelStay(r.bookingReference || r.reservation_code || r.id)}
                        className="text-[10.5px] font-mono text-red-300 hover:underline cursor-pointer"
                      >
                        Cancel Reservation
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {inspectError && (
            <p className="text-xs text-red-300">{inspectError}</p>
          )}

          {inspectedReservation && (
            <div className="p-4 rounded-lg bg-[#0B111A] border border-[#C8AD80]/35 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono uppercase tracking-[0.16em] text-[#C8AD80]">
                  Authoritative Stay Voucher · {inspectedReservation.bookingReference || inspectedReservation.id}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedReservation(null)}
                  className="text-[11px] font-mono text-[#858D99] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <p className="text-white font-medium">
                {inspectedReservation.hotelName} ({inspectedReservation.city}) — {inspectedReservation.roomType}
              </p>
              <p className="text-[#9BA3B2] font-mono">
                Check-In: {inspectedReservation.checkInDate} ({inspectedReservation.checkInTime || '12:00 PM'}) &rarr; Check-Out:{' '}
                {inspectedReservation.checkOutDate} ({inspectedReservation.checkOutTime || '11:00 AM'}) &bull; {inspectedReservation.nights} night(s)
              </p>
              <p className="text-[#9BA3B2] font-mono">
                Total: ₹{Number(inspectedReservation.pricing?.grandTotal || inspectedReservation.totalAmount || 0).toLocaleString('en-IN')} &bull;{' '}
                Payment: {inspectedReservation.paymentMethod} ({inspectedReservation.paymentStatus || inspectedReservation.status}) &bull;{' '}
                KYC: {inspectedReservation.govIdType || 'Pending'} ({inspectedReservation.govIdStatus || 'UNVERIFIED'})
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* City Search + Filter Input + Sort */}
          <div className={`p-3 rounded-lg border flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 ${tokens.sub}`}>
            {allowCityInput && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setCityQuery(searchInput);
                }}
                className="flex items-center gap-2 flex-1"
              >
                <div className="relative flex-1">
                  <MapPin className="w-3.5 h-3.5 text-[#C8AD80] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    list="aveora-hotel-cities"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="City or destination (e.g. Jaipur, Goa, Manali, Varanasi...)"
                    aria-label="Destination city for stays"
                    className="w-full h-9 pl-9 pr-3 rounded-md bg-[#0B111A] border border-white/[0.12] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  />
                  {availableCities.length > 0 && (
                    <datalist id="aveora-hotel-cities">
                      {availableCities.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  )}
                </div>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-md bg-[#C8AD80] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.14em] cursor-pointer shrink-0"
                >
                  Find Stays
                </button>
              </form>
            )}

            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#858D99] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
                placeholder="Filter by hostel, hotel name, Wi-Fi, pool..."
                aria-label="Filter loaded hotels and hostels"
                className="w-full h-9 pl-9 pr-3 rounded-md bg-[#0B111A] border border-white/[0.12] focus:border-[#C8AD80] focus:outline-none text-xs text-white placeholder-[#858D99]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="stay-sort-select" className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#858D99]">
                Sort:
              </label>
              <select
                id="stay-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-9 px-3 rounded-md bg-[#0B111A] border border-white/[0.12] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
              >
                <option value="rating">Top Rated</option>
                <option value="price_low">Lowest Price</option>
                <option value="price_high">Highest Price</option>
              </select>
            </div>
          </div>

          {/* Accessible Category Tabs */}
          <div
            role="tablist"
            aria-label="Stay and Hostel Categories"
            className="flex items-center gap-2 overflow-x-auto aveora-scroll pb-1 border-b border-white/[0.08]"
          >
            {STAY_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              const count = tabCounts[tab.id] ?? 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`aveora-tab flex-none px-3.5 py-2 text-[11px] font-mono uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    selected
                      ? 'text-[#C8AD80] font-semibold'
                      : 'text-[#858D99] hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="ml-1.5 text-[10px] opacity-75">({count})</span>
                </button>
              );
            })}
          </div>

          {showHostelBudgetFallbackNote && (
            <div className="p-3 rounded-md bg-[#060A10] border border-white/[0.1] text-[11.5px] text-[#9BA3B2]">
              No explicitly titled hostel records appear in the CSV for {matchedCity}; displaying verified budget stays under ₹1,500/night instead.
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs font-mono text-[#C8AD80]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading hotels &amp; hostels for {cityQuery}...</span>
            </div>
          ) : filteredStays.length === 0 ? (
            <div className="p-8 text-center rounded-lg border border-white/[0.1] bg-[#060A10] space-y-2">
              <Bed className="w-7 h-7 text-[#C8AD80] mx-auto opacity-80" />
              <p className="text-sm text-white">No stays matched this filter in {matchedCity || cityQuery}.</p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('all');
                  setNameFilter('');
                }}
                className="text-xs font-mono text-[#C8AD80] hover:underline cursor-pointer"
              >
                Show All Stays
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredStays.map((stay) => {
                const isHostel = isHostelStay(stay);
                return (
                  <article
                    key={stay.id}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-4 transition-colors ${tokens.card}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-[0.14em] border ${
                            isHostel
                              ? 'bg-[#315B40]/30 border-[#91B39A]/40 text-[#91B39A]'
                              : 'bg-white/[0.05] border-white/[0.12] text-[#C8AD80]'
                          }`}
                        >
                          {isHostel ? <Bed className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
                          <span>{isHostel ? 'Hostel / Dorm' : stay.category || 'Hotel'}</span>
                        </span>

                        {stay.rating && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-[#C8AD80] shrink-0">
                            <Star className="w-3 h-3 fill-[#C8AD80]" />
                            <span>{stay.rating}</span>
                          </span>
                        )}
                      </div>

                      <h4 className="font-medium text-sm text-white leading-snug line-clamp-2">
                        {stay.name}
                      </h4>

                      <div className="flex flex-wrap gap-1.5">
                        {(stay.features || []).slice(0, 3).map((feat) => (
                          <span
                            key={feat}
                            className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[10px] text-[#B8BEC7]"
                          >
                            {feat}
                          </span>
                        ))}
                        {stay.hasRestaurant && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[10px] text-[#C8AD80]">
                            <Utensils className="w-2.5 h-2.5" />
                            <span>Dining</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-end justify-between gap-2.5">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-[#858D99] block">
                          {isHostel ? 'From / Bed / Night' : 'From / Night'}
                        </span>
                        <span className="font-atelier text-2xl text-white tabular-nums">
                          ₹{Math.round(stay.price || stay.roomTypes?.[0]?.pricePerNight || 1200).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailStay(stay)}
                          className="px-3 py-2 rounded-full border border-white/[0.16] hover:border-[#C8AD80]/60 text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInitialRoomId('');
                            setSelectedStay(stay);
                            setModalOpen(true);
                          }}
                          className="px-4 py-2 rounded-full bg-[#C8AD80] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{isHostel ? 'Book Hostel' : 'Book Stay'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Property Details & Live Room Categories Dialog */}
      <dialog
        ref={detailDialogRef}
        onClose={() => setDetailStay(null)}
        aria-labelledby="stay-details-heading"
        className="aveora-dialog m-auto w-[min(100%-2rem,48rem)] max-h-[90dvh] overflow-y-auto aveora-scroll rounded-xl bg-[#0B111A] text-white border border-white/[0.16] p-0"
      >
        {detailStay && (
          <div className="divide-y divide-white/[0.08]">
            <div className="px-6 py-4 bg-[#060A10] flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
                  {detailStay.type || detailStay.category || 'Verified Property'} · {detailStay.city || matchedCity}
                </span>
                <h4 id="stay-details-heading" className="font-atelier text-2xl text-white mt-0.5">
                  {detailStay.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setDetailStay(null)}
                aria-label="Close property details"
                className="p-2 rounded-full border border-white/[0.14] text-[#858D99] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              {/* Rating, Hours & Policies */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-[#060A10] border border-white/[0.1] space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#858D99] block">Guest Rating</span>
                  <p className="text-sm font-mono text-[#C8AD80] inline-flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 fill-[#C8AD80]" />
                    <span>{detailStay.rating || 'N/A'}</span>
                    {detailStay.ratingCount ? (
                      <span className="text-[#9BA3B2] text-[11px]">({detailStay.ratingCount} ratings)</span>
                    ) : null}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-[#060A10] border border-white/[0.1] space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#858D99] block">Check-In / Out</span>
                  <p className="text-white font-mono inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C8AD80]" />
                    <span>
                      {detailStay.checkIn || '12:00 PM'} / {detailStay.checkOut || '11:00 AM'}
                    </span>
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-[#060A10] border border-white/[0.1] space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#858D99] block">Policies</span>
                  <p className="text-[#91B39A] font-mono inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {detailStay.policies?.freeCancellation ? 'Free Cancellation' : 'Standard Policy'}
                    </span>
                  </p>
                </div>
              </div>

              {/* Amenities */}
              {Array.isArray(detailStay.features) && detailStay.features.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] block">
                    Verified Property Amenities
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {detailStay.features.map((feat) => (
                      <span
                        key={feat}
                        className="px-2.5 py-1 rounded bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#B8BEC7]"
                      >
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Room Categories */}
              <div className="space-y-2.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] block">
                  Available Room &amp; Dorm Categories
                </span>
                <div className="space-y-2.5">
                  {(detailStay.roomTypes || []).map((room) => (
                    <div
                      key={room.id || room.name}
                      className="p-3.5 rounded-lg bg-[#060A10] border border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-white font-medium text-sm">{room.name}</p>
                          {room.badge && (
                            <span className="px-2 py-0.5 rounded bg-[#C8AD80]/15 text-[#C8AD80] font-mono text-[9.5px]">
                              {room.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[#9BA3B2] font-mono text-[11px]">
                          {room.bedType || 'Standard'} &bull; {room.capacity || '1–2 Guests'} &bull;{' '}
                          {room.availableUnits ?? 3} unit(s) available
                        </p>
                        {Array.isArray(room.amenities) && room.amenities.length > 0 && (
                          <p className="text-[#858D99] text-[10.5px]">
                            {room.amenities.slice(0, 5).join(' · ')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="sm:text-right">
                          <span className="font-atelier text-xl text-white tabular-nums block">
                            ₹{Math.round(room.pricePerNight || detailStay.price || 1200).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] font-mono text-[#858D99]">per night + GST</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const chosenId = room.id || room.name || '';
                            const stayCopy = detailStay;
                            setDetailStay(null);
                            setInitialRoomId(chosenId);
                            setSelectedStay(stayCopy);
                            setModalOpen(true);
                          }}
                          className="px-4 py-2 rounded-full bg-[#C8AD80] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.14em] cursor-pointer"
                        >
                          Select Room
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Honest Data Provenance Note */}
              <div className="p-3 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-start gap-2 text-[11px] text-[#858D99]">
                <Info className="w-4 h-4 text-[#C8AD80] shrink-0 mt-0.5" />
                <span>
                  Ratings, amenities, room categories, and live unit availability come directly from the Express hotel registry (`google_hotel_data_clean_v2.csv`). The backend dataset does not store property photo URLs or written guest review text.
                </span>
              </div>
            </div>
          </div>
        )}
      </dialog>

      <StayReservationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        stay={selectedStay}
        initialRoomId={initialRoomId}
        cityQuery={matchedCity || cityQuery}
        defaultCheckIn={defaultCheckIn}
        defaultCheckOut={defaultCheckOut}
        defaultGuests={defaultGuests}
        onReservationCreated={() => {
          loadReservations();
        }}
      />
    </div>
  );
}
