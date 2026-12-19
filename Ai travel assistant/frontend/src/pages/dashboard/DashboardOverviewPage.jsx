import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Bookmark,
  Calendar,
  Check,
  Compass,
  CreditCard,
  Loader2,
  MapPin,
  Radar,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Ticket,
  Train,
  Users,
  Wallet,
} from 'lucide-react';
import Container from '../../components/ui/Container';
import { useAuth } from '../../context/AuthContext';
import { walletApi } from '../../services/api';
import { dashboardApi } from '../../services/api/dashboardApi';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { mapDbDestination } from '../../data/mapDbDestination';
import { findDestinationGuide } from '../../data/destinationGuidesCatalog';
import { useSavedDestinations } from '../../hooks/useSavedDestinations';
import { addLocalDaysISO, getTodayLocalISO } from '../../data/destinationBookingMeta';

const STATION_TO_CITY = {
  BSB: 'Varanasi',
  MGS: 'Varanasi',
  DDU: 'Varanasi',
  BUI: 'Ballia',
  NDLS: 'New Delhi',
  DEL: 'New Delhi',
  DLI: 'New Delhi',
  ANVT: 'New Delhi',
  NZM: 'New Delhi',
  CSTM: 'Mumbai',
  CSMT: 'Mumbai',
  BCT: 'Mumbai',
  MMCT: 'Mumbai',
  LTT: 'Mumbai',
  BOM: 'Mumbai',
  HWH: 'Kolkata',
  KOAA: 'Kolkata',
  SDAH: 'Kolkata',
  CCU: 'Kolkata',
  SINA: 'Srinagar',
  SXR: 'Srinagar',
  UDZ: 'Udaipur',
  JP: 'Jaipur',
  RNC: 'Netarhat',
  PURI: 'Puri',
  MAO: 'Goa',
  KRMI: 'Goa',
  THVM: 'Goa',
  IXL: 'Pangong Lake',
  NJP: 'Darjeeling',
  DJ: 'Darjeeling',
  GHY: 'Meghalaya',
  BBS: 'Bhubaneswar',
  TATA: 'Jamshedpur',
};

function resolveStationCity(name, code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const cleanName = String(name || '').trim();
  if (cleanCode && STATION_TO_CITY[cleanCode]) {
    return STATION_TO_CITY[cleanCode];
  }
  return cleanName || cleanCode || 'Scheduled Destination';
}

function resolveStatusTone(statusRaw) {
  const s = String(statusRaw || '').toUpperCase();
  if (s === 'CONFIRMED' || s === 'PAID' || s === 'COMPLETED') {
    return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300';
  }
  if (s === 'PENDING') {
    return 'border-[#C9AD7C]/45 bg-[#C9AD7C]/10 text-[#C9AD7C]';
  }
  return 'border-[#30343A] bg-[#0B0F15] text-[#A4A6AA]';
}

/**
 * 01 / Aveora Traveler Dashboard (/dashboard)
 * Natural Luxury + Editorial SaaS Command Workspace matching the landing page.
 */
export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isSaved: checkSaved, toggleSave } = useSavedDestinations();

  const todayISO = useMemo(() => getTodayLocalISO(), []);

  // Welcome Search Bar State
  const [searchDest, setSearchDest] = useState('');
  const [departureDate, setDepartureDate] = useState(() => addLocalDaysISO(todayISO, 2));
  const [returnDate, setReturnDate] = useState(() => addLocalDaysISO(todayISO, 6));
  const [travelers, setTravelers] = useState(2);
  const [searchingDest, setSearchingDest] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState('');

  // Core Backend Data State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);
  const [trips, setTrips] = useState([]);
  const [hotelReservations, setHotelReservations] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [journeyFilter, setJourneyFilter] = useState('all');
  const [failedImages, setFailedImages] = useState({});

  // AI Assistant State
  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, tRes, hRes, fRes, wRes, dRes] = await Promise.allSettled([
        dashboardApi.getBookings({ page: 1, limit: 20 }),
        dashboardApi.getTrips({ page: 1, limit: 20 }),
        dashboardApi.getHotelReservations({ page: 1, limit: 20, scope: 'mine' }),
        dashboardApi.getFavorites(),
        walletApi.getWallet(),
        dashboardApi.getDestinations({ limit: 50 }),
      ]);

      setBookings(bRes.status === 'fulfilled' ? bRes.value?.bookings || [] : []);
      setTrips(tRes.status === 'fulfilled' ? tRes.value?.trips || [] : []);
      setHotelReservations(
        hRes.status === 'fulfilled'
          ? hRes.value?.reservations || hRes.value?.bookings || []
          : []
      );
      setFavorites(
        fRes.status === 'fulfilled'
          ? fRes.value?.favorites || (Array.isArray(fRes.value) ? fRes.value : [])
          : []
      );
      setWallet(wRes.status === 'fulfilled' ? wRes.value?.data?.wallet || null : null);
      setDestinations(
        dRes.status === 'fulfilled' && Array.isArray(dRes.value?.destinations)
          ? dRes.value.destinations.map(mapDbDestination).filter(Boolean)
          : []
      );

      if (
        bRes.status === 'rejected' &&
        tRes.status === 'rejected' &&
        dRes.status === 'rejected'
      ) {
        setError('Unable to reach the Aveora backend. Verify the Express server is running.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to synchronize dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const handleSync = () => loadDashboard();
    window.addEventListener('aveora:data-changed', handleSync);
    window.addEventListener('aveora:favorites-changed', handleSync);
    return () => {
      window.removeEventListener('aveora:data-changed', handleSync);
      window.removeEventListener('aveora:favorites-changed', handleSync);
    };
  }, [loadDashboard]);

  // Welcome Destination Search -> MySQL Destinations API + Route/Destination Navigation
  const handleHeroSearch = async (e) => {
    e.preventDefault();
    const query = searchDest.trim();
    if (!query) {
      setSearchFeedback('Please enter a destination to explore.');
      return;
    }
    if (returnDate && departureDate && returnDate < departureDate) {
      setSearchFeedback('Return date cannot be earlier than departure date.');
      return;
    }

    setSearchFeedback('');
    setSearchingDest(true);
    try {
      const res = await dashboardApi.getDestinations({ search: query, limit: 5 });
      const matches = Array.isArray(res?.destinations) ? res.destinations : [];
      if (matches.length > 0) {
        const best = mapDbDestination(matches[0]);
        if (best?.slug) {
          navigate(
            `${best.slug}?date=${encodeURIComponent(departureDate)}&returnDate=${encodeURIComponent(
              returnDate
            )}&passengers=${travelers}`
          );
          return;
        }
      }
      navigate(
        `/book?to=${encodeURIComponent(query)}&date=${encodeURIComponent(
          departureDate
        )}&returnDate=${encodeURIComponent(returnDate)}&passengers=${travelers}`
      );
    } catch {
      navigate(
        `/book?to=${encodeURIComponent(query)}&date=${encodeURIComponent(
          departureDate
        )}&returnDate=${encodeURIComponent(returnDate)}&passengers=${travelers}`
      );
    } finally {
      setSearchingDest(false);
    }
  };

  // Real-Data Overview Metrics strictly from MySQL APIs
  const totalTripsCount = trips.length + bookings.length + hotelReservations.length;
  const upcomingTripsCount = useMemo(() => {
    const activeRail = bookings.filter(
      (b) => b.booking_status !== 'Cancelled' && (!b.journey_date || b.journey_date >= todayISO)
    ).length;
    const activeHotels = hotelReservations.filter((h) => {
      const status = String(h.status || '').toUpperCase();
      const checkIn = h.check_in_date || h.checkInDate;
      return status !== 'CANCELLED' && status !== 'REFUNDED' && (!checkIn || checkIn >= todayISO);
    }).length;
    return activeRail + activeHotels;
  }, [bookings, hotelReservations, todayISO]);

  const completedTripsCount = useMemo(() => {
    const doneRail = bookings.filter(
      (b) =>
        b.booking_status === 'Completed' ||
        (b.booking_status === 'Confirmed' && b.journey_date && b.journey_date < todayISO)
    ).length;
    const doneHotels = hotelReservations.filter((h) => {
      const status = String(h.status || '').toUpperCase();
      const checkOut = h.check_out_date || h.checkOutDate;
      return status !== 'CANCELLED' && status !== 'REFUNDED' && checkOut && checkOut < todayISO;
    }).length;
    return doneRail + doneHotels;
  }, [bookings, hotelReservations, todayISO]);

  const savedCount = favorites.length;
  const walletBalance = Number(wallet?.balance ?? 0);

  // Match real destination photo without falling back to wrong unrelated cities
  const resolveVerifiedMedia = useCallback(
    (cityOrCode, fallbackCity = '') => {
      const resolvedName = resolveStationCity(fallbackCity || cityOrCode, cityOrCode);
      const q = String(resolvedName || '').toLowerCase();
      const dbMatch = destinations.find(
        (d) =>
          d.name.toLowerCase() === q ||
          q.includes(d.name.toLowerCase()) ||
          d.gatewayStation?.station_code?.toLowerCase() === String(cityOrCode || '').toLowerCase()
      );
      if (dbMatch?.image) return dbMatch.image;

      const guideMatch = findDestinationGuide(resolvedName, cityOrCode);
      if (guideMatch?.image) return guideMatch.image;

      return null;
    },
    [destinations]
  );

  // Combine Upcoming Journeys with Verified City Labels & Honest Photography
  const upcomingJourneys = useMemo(() => {
    const railCards = bookings
      .filter((b) => b.booking_status !== 'Cancelled')
      .map((bk) => {
        const destCity = resolveStationCity(bk.destination_station_name, bk.destination_station_code);
        const srcCity = resolveStationCity(bk.source_station_name, bk.source_station_code);
        const destCode = String(bk.destination_station_code || '').toUpperCase();
        const srcCode = String(bk.source_station_code || '').toUpperCase();

        const linkedHotel = hotelReservations.find((h) => {
          const status = String(h.status || '').toUpperCase();
          return (
            status !== 'CANCELLED' &&
            status !== 'REFUNDED' &&
            String(h.city || '').toLowerCase().includes(destCity.toLowerCase())
          );
        });

        const linkedHotelName = linkedHotel?.hotel_name || linkedHotel?.hotelName;
        const verifiedImage = resolveVerifiedMedia(bk.destination_station_code || destCity, destCity);

        return {
          key: `rail-${bk.id}`,
          kind: 'rail',
          title: destCode && destCity !== destCode ? `${destCity} (${destCode})` : destCity,
          corridor: `${srcCity}${srcCode && srcCity !== srcCode ? ` (${srcCode})` : ''} → ${destCity}${destCode && destCity !== destCode ? ` (${destCode})` : ''}`,
          dates: bk.journey_date || bk.travel_date || 'Scheduled Rail',
          status: bk.booking_status || 'Pending',
          refLabel: bk.booking_reference || `BK-${bk.id}`,
          detailLine: linkedHotelName
            ? `Train #${bk.train_number || 'Express'} · ${linkedHotelName}`
            : `Train #${bk.train_number || 'Express'} · Rail Reservation`,
          fare: bk.ticket_fare ? `₹${Number(bk.ticket_fare).toLocaleString('en-IN')}` : null,
          image: verifiedImage,
          monogram: destCode || destCity.slice(0, 3).toUpperCase(),
          to: `/dashboard/bookings/${bk.id}`,
        };
      });

    const hotelCards = hotelReservations
      .filter((h) => {
        const status = String(h.status || '').toUpperCase();
        return status !== 'CANCELLED' && status !== 'REFUNDED';
      })
      .map((h) => {
        const refCode = h.reservation_code || h.bookingReference || `HT-${h.id}`;
        const hName = h.hotel_name || h.hotelName || 'Heritage Stay';
        const city = h.city || 'India';
        const room = h.room_type || h.roomType || 'Suite';
        const checkIn = h.check_in_date || h.checkInDate || 'Check-in';
        const checkOut = h.check_out_date || h.checkOutDate || 'Check-out';
        const verifiedImage = resolveVerifiedMedia(city);

        return {
          key: `hotel-${refCode}-${h.id || ''}`,
          kind: 'stay',
          title: city,
          corridor: `${hName}`,
          dates: `${checkIn} → ${checkOut}`,
          status: h.status || 'Confirmed',
          refLabel: String(refCode),
          detailLine: room,
          fare: h.total_price || h.totalPrice ? `₹${Number(h.total_price || h.totalPrice).toLocaleString('en-IN')}` : null,
          image: verifiedImage,
          monogram: city.slice(0, 3).toUpperCase(),
          to: '/dashboard/hotels',
        };
      });

    const all = [...railCards, ...hotelCards];
    if (journeyFilter === 'rail') return all.filter((j) => j.kind === 'rail').slice(0, 4);
    if (journeyFilter === 'stay') return all.filter((j) => j.kind === 'stay').slice(0, 4);
    return all.slice(0, 4);
  }, [bookings, hotelReservations, journeyFilter, resolveVerifiedMedia]);

  // FastAPI / Express AI Concierge Handler
  const handleAskAI = async (rawPrompt) => {
    const prompt = String(rawPrompt || '').trim();
    if (!prompt || aiLoading) return;

    setAiMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: prompt }]);
    setAiInput('');
    setAiLoading(true);

    try {
      const [chatRes, destMatchRes] = await Promise.allSettled([
        aiStudioApi.sendChatMessage(prompt),
        dashboardApi.getDestinations({ search: prompt.split(' ').slice(-1)[0], limit: 2 }),
      ]);

      let replyText =
        chatRes.status === 'fulfilled' ? chatRes.value?.response?.trim() : '';

      const matchedDest =
        destMatchRes.status === 'fulfilled' && destMatchRes.value?.destinations?.[0]
          ? mapDbDestination(destMatchRes.value.destinations[0])
          : null;

      if (matchedDest) {
        const attractions = matchedDest.highlights?.slice(0, 3).join(', ');
        replyText = `${replyText ? `${replyText}\n\n` : ''}Verified Database Notes — ${
          matchedDest.name
        } (${matchedDest.region}):\n• Best Season: ${matchedDest.bestSeason}${
          attractions ? `\n• Highlights: ${attractions}` : ''
        }`;
      }

      setAiMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text:
            replyText ||
            'Aveora AI is connected. Ask about destinations like Srinagar, Varanasi, or Udaipur for itineraries, attractions, and verified stays.',
          destinationLink: matchedDest?.slug || null,
          destinationName: matchedDest?.name || null,
        },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Unable to reach the Aveora AI service right now. Please ensure the backend and FastAPI services are running.',
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B10] text-[#F5F2EC] font-sans selection:bg-[#C9AD7C]/30 selection:text-white">
      {/* 1. EDITORIAL WELCOME HEADER + DESTINATION SEARCH */}
      <section className="relative min-h-[380px] sm:min-h-[420px] flex items-end pt-24 pb-10 overflow-hidden border-b border-white/10">
        <img
          src="/images/hero-starry-lake.jpg"
          alt="Aveora serene mountain lake expedition backdrop"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080B10] via-[#080B10]/80 to-[#080B10]/45"
        />

        <Container className="relative z-10 w-full space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-2 text-[10.5px] uppercase tracking-[0.26em] text-[#C9AD7C]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Traveler Command · {user?.name || 'Guest'}</span>
              </span>
              <h1 className="font-atelier font-normal text-3xl sm:text-5xl leading-[1.06] tracking-[-0.015em] text-[#F5F2EC]">
                Every journey has a <span className="italic text-[#C9AD7C]">story.</span>
              </h1>
              <p className="text-sm text-[#A4A6AA] max-w-xl leading-relaxed">
                Plan routes, review rail &amp; stay reservations, and explore curated destinations.
              </p>
            </div>

            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="self-start md:self-auto px-3.5 py-2 rounded-lg bg-[#11151D]/90 border border-white/10 hover:border-[#C9AD7C]/50 text-[11px] uppercase tracking-[0.16em] text-[#A4A6AA] hover:text-[#C9AD7C] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync Data</span>
            </button>
          </div>

          {/* Minimal Destination Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            className="rounded-xl bg-[#10151D]/95 backdrop-blur-md border border-white/10 p-3 shadow-2xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
              <div className="lg:col-span-4 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.18em] text-[#A4A6AA]">
                  Destination
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-[#C9AD7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchDest}
                    onChange={(e) => setSearchDest(e.target.value)}
                    placeholder="Where to? e.g. Srinagar, Udaipur..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-xs text-[#F5F2EC] placeholder:text-[#A4A6AA]/60"
                  />
                </div>
              </div>

              <div className="lg:col-span-3 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.18em] text-[#A4A6AA]">
                  Departure Date
                </label>
                <input
                  type="date"
                  value={departureDate}
                  min={todayISO}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-xs text-[#F5F2EC]"
                />
              </div>

              <div className="lg:col-span-2 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.18em] text-[#A4A6AA]">
                  Return Date
                </label>
                <input
                  type="date"
                  value={returnDate}
                  min={departureDate || todayISO}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-xs text-[#F5F2EC]"
                />
              </div>

              <div className="lg:col-span-1 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.18em] text-[#A4A6AA]">
                  Guests
                </label>
                <div className="relative">
                  <Users className="w-3.5 h-3.5 text-[#C9AD7C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={travelers}
                    onChange={(e) => setTravelers(Number(e.target.value))}
                    className="w-full h-10 pl-8 pr-2 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-xs text-[#F5F2EC]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={searchingDest}
                  className="w-full h-10 px-4 rounded-lg bg-[#C9AD7C] hover:bg-[#d8be90] text-[#080B10] text-[11px] font-semibold uppercase tracking-[0.18em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {searchingDest ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Explore</span>
                </button>
              </div>
            </div>

            {searchFeedback && (
              <p className="mt-2 text-xs text-[#C9AD7C]">{searchFeedback}</p>
            )}
          </form>
        </Container>
      </section>

      <Container className="py-10 space-y-10">
        {error && (
          <div className="p-4 rounded-xl bg-[#10151D] border border-red-400/35 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[#F5F2EC]">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadDashboard}
              className="px-4 py-2 rounded-lg bg-[#141A22] border border-[#30343A] hover:border-[#C9AD7C] text-xs uppercase tracking-[0.14em] text-[#C9AD7C] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* 2. KPI COMMAND STRIP */}
        <section aria-label="Travel Overview" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Total Trips',
              value: loading ? '—' : totalTripsCount,
              sub: loading ? '' : `${completedTripsCount} completed · ${trips.length} planned`,
              icon: Compass,
              to: '/dashboard/trips',
            },
            {
              label: 'Upcoming Active',
              value: loading ? '—' : upcomingTripsCount,
              sub: loading ? '' : `${bookings.length} rail · ${hotelReservations.length} stays`,
              icon: Ticket,
              to: '/dashboard/bookings',
            },
            {
              label: 'Saved Destinations',
              value: loading ? '—' : savedCount,
              sub: loading ? '' : 'Synced wishlist',
              icon: Bookmark,
              to: '/dashboard/saved',
            },
            {
              label: 'Wallet Balance',
              value: loading ? '—' : `₹${walletBalance.toLocaleString('en-IN')}`,
              sub: loading ? '' : wallet?.currency || 'INR Account',
              icon: Wallet,
              to: '/dashboard/payments',
              isGold: true,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                to={item.to}
                className="group p-4 sm:p-5 rounded-xl bg-[#11151D] border border-white/10 hover:border-[#C9AD7C]/50 transition-colors flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] uppercase tracking-[0.18em] text-[#A4A6AA]">
                    {item.label}
                  </span>
                  <Icon className="w-4 h-4 text-[#C9AD7C]/80 group-hover:text-[#C9AD7C]" />
                </div>
                <p
                  className={`font-atelier text-2xl sm:text-3xl font-normal ${
                    item.isGold ? 'text-[#C9AD7C]' : 'text-[#F5F2EC]'
                  }`}
                >
                  {item.value}
                </p>
                {item.sub && (
                  <span className="text-[11px] text-[#8E95A2] truncate">{item.sub}</span>
                )}
              </Link>
            );
          })}
        </section>

        {/* 3. WORKSPACE SPLIT GRID: UPCOMING JOURNEYS (7 cols) + AI CONCIERGE & MODULES (5 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Compact Editorial Trip Grid */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#C9AD7C] block">
                  Active Reservations
                </span>
                <h2 className="font-atelier text-2xl sm:text-3xl text-[#F5F2EC] font-normal">
                  Upcoming Journeys
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {['all', 'rail', 'stay'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setJourneyFilter(tab)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] uppercase tracking-[0.14em] transition cursor-pointer ${
                      journeyFilter === tab
                        ? 'bg-[#C9AD7C]/15 text-[#C9AD7C] border border-[#C9AD7C]/50'
                        : 'bg-[#11151D] text-[#8E95A2] border border-white/10 hover:text-[#F5F2EC]'
                    }`}
                  >
                    {tab === 'all' ? 'All' : tab === 'rail' ? 'Rail' : 'Stays'}
                  </button>
                ))}
                <Link
                  to="/dashboard/bookings"
                  className="ml-1 text-xs text-[#C9AD7C] hover:text-[#F5F2EC] inline-flex items-center gap-1"
                >
                  <span>All</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {loading ? (
              <div className="p-8 rounded-xl bg-[#11151D] border border-white/10 flex items-center justify-center gap-3 text-xs text-[#A4A6AA]">
                <Loader2 className="w-4 h-4 animate-spin text-[#C9AD7C]" />
                <span>Syncing trips from MySQL...</span>
              </div>
            ) : upcomingJourneys.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#11151D] border border-white/10 text-center space-y-3">
                <Compass className="w-7 h-7 text-[#C9AD7C] mx-auto opacity-80" />
                <h3 className="font-atelier text-xl text-[#F5F2EC]">
                  No {journeyFilter === 'all' ? '' : `${journeyFilter} `}journeys scheduled
                </h3>
                <p className="text-xs text-[#A4A6AA] max-w-md mx-auto">
                  Search a destination above or browse verified hotels and rail routes.
                </p>
                <Link
                  to="/destinations"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9AD7C] text-[#080B10] text-xs font-semibold uppercase tracking-[0.16em]"
                >
                  <span>Explore Destinations</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {upcomingJourneys.map((trip) => (
                  <article
                    key={trip.key}
                    className="group rounded-xl bg-[#11151D] border border-white/10 hover:border-[#C9AD7C]/45 overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    {/* Header: Verified City Photo OR Intentional Typographic Architectural Crest */}
                    <div className="relative h-36 bg-[#0B0F17] overflow-hidden border-b border-white/[0.06]">
                      {trip.image && !failedImages[trip.image] ? (
                        <>
                          <img
                            src={trip.image}
                            alt={trip.title}
                            loading="lazy"
                            onError={() =>
                              setFailedImages((prev) =>
                                prev[trip.image] ? prev : { ...prev, [trip.image]: true }
                              )
                            }
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#11151D] via-[#11151D]/35 to-black/35" />
                        </>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_top_right,rgba(201,173,124,0.14),transparent_60%)]">
                          <span className="font-atelier text-5xl tracking-[0.2em] text-[#C9AD7C]/15 select-none">
                            {trip.monogram}
                          </span>
                        </div>
                      )}

                      <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#080B10]/80 backdrop-blur-sm border border-white/10 text-[10px] uppercase tracking-[0.14em] text-[#F5F2EC]">
                        {trip.kind === 'rail' ? (
                          <Train className="w-3 h-3 text-[#C9AD7C]" />
                        ) : (
                          <BedDouble className="w-3 h-3 text-[#C9AD7C]" />
                        )}
                        <span>{trip.kind === 'rail' ? 'Rail' : 'Hotel Stay'}</span>
                      </div>

                      <span
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full border text-[10px] font-medium uppercase tracking-[0.12em] backdrop-blur-sm ${resolveStatusTone(
                          trip.status
                        )}`}
                      >
                        {trip.status}
                      </span>

                      <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-baseline justify-between gap-2">
                        <h3 className="font-atelier text-2xl text-[#F5F2EC] font-normal truncate">
                          {trip.title}
                        </h3>
                        <span className="font-mono text-[10px] text-[#C9AD7C] shrink-0">
                          {trip.refLabel}
                        </span>
                      </div>
                    </div>

                    {/* Compact Structured Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-xs">
                      <div className="space-y-1.5">
                        <p className="text-[#F5F2EC] font-medium truncate">{trip.corridor}</p>
                        <p className="text-[#A4A6AA] truncate">{trip.detailLine}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#A4A6AA] min-w-0">
                          <Calendar className="w-3.5 h-3.5 text-[#C9AD7C] shrink-0" />
                          <span className="truncate">{trip.dates}</span>
                        </div>

                        <Link
                          to={trip.to}
                          className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-[#C9AD7C] hover:text-[#F5F2EC] transition-colors"
                        >
                          <span>Itinerary</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Right 5 Cols: Compact AI Concierge + Workspace Shortcuts */}
          <div className="lg:col-span-5 space-y-5">
            <section
              aria-label="Aveora AI Assistant"
              className="rounded-xl bg-[#11151D] border border-white/10 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#C9AD7C] block">
                    AI Concierge
                  </span>
                  <h2 className="font-atelier text-xl text-[#F5F2EC] font-normal">
                    Ask Aveora Intelligence
                  </h2>
                </div>
                <Link
                  to="/ai-studio"
                  className="text-[11px] text-[#A4A6AA] hover:text-[#C9AD7C] inline-flex items-center gap-1"
                >
                  <span>Full Studio</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>

              {aiMessages.length > 0 && (
                <div className="space-y-2.5 max-h-52 overflow-y-auto aveora-scroll pr-1">
                  {aiMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-line ${
                        msg.role === 'user'
                          ? 'ml-auto max-w-[88%] bg-[#18202C] border border-[#C9AD7C]/40 text-[#F5F2EC]'
                          : 'mr-auto bg-[#0B0F17] border border-white/10 text-[#D1D5DB]'
                      }`}
                    >
                      <p>{msg.text}</p>
                      {msg.destinationLink && (
                        <Link
                          to={msg.destinationLink}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#C9AD7C] hover:underline"
                        >
                          <span>Open {msg.destinationName} Guide</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  ))}
                  {aiLoading && (
                    <div className="p-2.5 rounded-lg bg-[#0B0F17] border border-white/10 inline-flex items-center gap-2 text-[11px] text-[#A4A6AA]">
                      <Loader2 className="w-3 h-3 animate-spin text-[#C9AD7C]" />
                      <span>Querying AI &amp; database...</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Best route to Srinagar',
                  '4-day Udaipur itinerary',
                  'Hostels in Jaipur',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleAskAI(chip)}
                    disabled={aiLoading}
                    className="px-2.5 py-1 rounded-full bg-[#0B0F17] hover:border-[#C9AD7C] border border-white/10 text-[11px] text-[#A4A6AA] hover:text-[#F5F2EC] transition-colors cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskAI(aiInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="Ask about destinations, routes, or hotels..."
                  className="flex-1 h-10 px-3 rounded-lg bg-[#0B0F17] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-xs text-[#F5F2EC] placeholder:text-[#A4A6AA]/60"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !aiInput.trim()}
                  className="h-10 px-4 rounded-lg bg-[#C9AD7C] hover:bg-[#d8be90] text-[#080B10] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ask</span>
                </button>
              </form>
            </section>

            {/* Quick Workspace Modules Grid */}
            <section className="rounded-xl bg-[#11151D] border border-white/10 p-4 space-y-3">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#8E95A2] block">
                Workspace Modules
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'My Bookings', to: '/dashboard/bookings', icon: Ticket },
                  { label: 'Hotels & Hostels', to: '/dashboard/hotels', icon: BedDouble },
                  { label: 'Live Tracking', to: '/dashboard/tracking', icon: Radar },
                  { label: 'Payments', to: '/dashboard/payments', icon: CreditCard },
                  { label: 'My Trips', to: '/dashboard/trips', icon: Compass },
                  { label: 'Emergency SOS', to: '/dashboard/sos', icon: ShieldAlert },
                ].map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <Link
                      key={mod.to}
                      to={mod.to}
                      className="px-3 py-2.5 rounded-lg bg-[#0B0F17] border border-white/[0.07] hover:border-[#C9AD7C]/45 flex items-center gap-2 text-[#D1D5DB] hover:text-[#F5F2EC] transition-colors"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#C9AD7C] shrink-0" />
                      <span className="truncate">{mod.label}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>
        </section>

        {/* 4. CURATED DESTINATION DISCOVERY */}
        <section aria-label="Destination Discovery" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
            <div>
              <span className="text-[10px] uppercase tracking-[0.22em] text-[#C9AD7C] block">
                Curated Collection
              </span>
              <h2 className="font-atelier text-2xl sm:text-3xl text-[#F5F2EC] font-normal">
                Destination Discovery
              </h2>
            </div>
            <Link
              to="/destinations"
              className="text-xs text-[#C9AD7C] hover:text-[#F5F2EC] inline-flex items-center gap-1 transition-colors"
            >
              <span>View All ({destinations.length})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {destinations.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#11151D] border border-white/10 text-center text-sm text-[#A4A6AA]">
              No active destinations returned from the database.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {destinations.slice(0, 6).map((dest) => {
                const saved = checkSaved(dest);
                return (
                  <article
                    key={dest.id}
                    className="group rounded-xl bg-[#11151D] border border-white/10 hover:border-[#C9AD7C]/50 overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    <div className="relative h-48 bg-[#0B0F17] overflow-hidden">
                      <img
                        src={dest.image}
                        alt={dest.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#11151D] via-transparent to-black/25" />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await toggleSave(dest);
                            loadDashboard();
                          } catch {
                            // Ignore bookmark toggle error
                          }
                        }}
                        aria-label={saved ? `Remove ${dest.name} from saved` : `Save ${dest.name}`}
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] border backdrop-blur-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          saved
                            ? 'bg-[#C9AD7C] text-[#080B10] border-[#C9AD7C] font-medium'
                            : 'bg-[#080B10]/75 text-[#F5F2EC] border-white/15 hover:border-[#C9AD7C]'
                        }`}
                      >
                        {saved ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Bookmark className="w-3 h-3 text-[#C9AD7C]" />
                        )}
                        <span>{saved ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-[10.5px] uppercase tracking-[0.18em] text-[#C9AD7C]">
                          {dest.region}, {dest.country}
                        </span>
                        <h3 className="font-atelier text-xl text-[#F5F2EC] font-normal">
                          {dest.name}
                        </h3>
                        <p className="text-xs text-[#A4A6AA] leading-relaxed line-clamp-2">
                          {dest.description}
                        </p>
                      </div>

                      <Link
                        to={dest.slug}
                        className="w-full py-2 rounded-lg bg-[#0B0F17] hover:bg-[#C9AD7C] border border-white/10 hover:border-[#C9AD7C] text-[#F5F2EC] hover:text-[#080B10] text-[11px] font-medium uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>Explore Guide</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </Container>
    </div>
  );
}
