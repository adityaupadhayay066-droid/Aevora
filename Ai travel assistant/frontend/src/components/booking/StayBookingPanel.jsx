import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bed,
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Star,
  Ticket,
  Utensils,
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
  const [matchedCity, setMatchedCity] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedStay, setSelectedStay] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [reservations, setReservations] = useState([]);
  const [showReservations, setShowReservations] = useState(false);
  const [isLoadingRes, setIsLoadingRes] = useState(false);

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

  const loadReservations = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingRes(true);
    try {
      const res = await dashboardApi.getHotelReservations({ page: 1, limit: 20 });
      setReservations(Array.isArray(res?.reservations) ? res.reservations : []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to load your saved hotel reservations.');
    } finally {
      setIsLoadingRes(false);
    }
  }, [isAuthenticated]);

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
              ? `Showing verified hotels, backpacker hostels & stays near ${destinationName || matchedCity} (hub: ${matchedCity}).`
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
                  {r.status !== 'CANCELLED' && r.status !== 'REFUNDED' && (
                    <button
                      type="button"
                      onClick={() => handleCancelStay(r.bookingReference || r.reservation_code || r.id)}
                      className="text-[10.5px] font-mono text-red-300 hover:underline pt-1 cursor-pointer"
                    >
                      Cancel Reservation
                    </button>
                  )}
                </div>
              ))}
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
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="City or destination (e.g. Jaipur, Goa, Manali, Varanasi...)"
                    aria-label="Destination city for stays"
                    className="w-full h-9 pl-9 pr-3 rounded-md bg-[#0B111A] border border-white/[0.12] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  />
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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

                    <div className="pt-3 border-t border-white/[0.08] flex items-end justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-[#858D99] block">
                          {isHostel ? 'From / Bed / Night' : 'From / Night'}
                        </span>
                        <span className="font-atelier text-2xl text-white tabular-nums">
                          ₹{Math.round(stay.price || stay.roomTypes?.[0]?.pricePerNight || 1200).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStay(stay);
                          setModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-full bg-[#C8AD80] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isHostel ? 'Book Hostel' : 'Book Stay'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <StayReservationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        stay={selectedStay}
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
