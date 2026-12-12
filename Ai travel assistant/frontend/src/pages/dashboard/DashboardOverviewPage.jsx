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
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import Container from '../../components/ui/Container';
import { useAuth } from '../../context/AuthContext';
import { walletApi } from '../../services/api';
import { dashboardApi } from '../../services/api/dashboardApi';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { mapDbDestination } from '../../data/mapDbDestination';
import { useSavedDestinations } from '../../hooks/useSavedDestinations';
import { addLocalDaysISO, getTodayLocalISO } from '../../data/destinationBookingMeta';

/**
 * 01 / Aveora Traveler Dashboard (/dashboard)
 * Natural Luxury + Modern Travel Editorial design matching the landing page.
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
        dashboardApi.getDestinations({ limit: 12 }),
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
        `/plan?to=${encodeURIComponent(query)}&date=${encodeURIComponent(
          departureDate
        )}&returnDate=${encodeURIComponent(returnDate)}&passengers=${travelers}`
      );
    } catch {
      navigate(
        `/plan?to=${encodeURIComponent(query)}&date=${encodeURIComponent(
          departureDate
        )}&returnDate=${encodeURIComponent(returnDate)}&passengers=${travelers}`
      );
    } finally {
      setSearchingDest(false);
    }
  };

  // Derive Real-Data Overview Metrics strictly from MySQL APIs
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

  // Combine Upcoming Journeys with MySQL Destination Imagery & Hotel Info
  const upcomingJourneys = useMemo(() => {
    const findDestMedia = (nameOrCode) => {
      const q = String(nameOrCode || '').toLowerCase();
      if (!q) return null;
      return (
        destinations.find(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            q.includes(d.name.toLowerCase()) ||
            d.gatewayStation?.station_code?.toLowerCase() === q
        ) || null
      );
    };

    const railCards = bookings
      .filter((b) => b.booking_status !== 'Cancelled')
      .map((bk) => {
        const destMatch = findDestMedia(bk.destination_station_name || bk.destination_station_code);
        const linkedHotel = hotelReservations.find((h) => {
          const status = String(h.status || '').toUpperCase();
          return (
            status !== 'CANCELLED' &&
            status !== 'REFUNDED' &&
            destMatch?.name &&
            String(h.city || '')
              .toLowerCase()
              .includes(destMatch.name.toLowerCase())
          );
        });

        const linkedHotelName = linkedHotel?.hotel_name || linkedHotel?.hotelName;
        const linkedHotelRoom = linkedHotel?.room_type || linkedHotel?.roomType;

        return {
          key: `rail-${bk.id}`,
          title:
            destMatch?.name ||
            bk.destination_station_name ||
            bk.destination_station_code ||
            'Scheduled Journey',
          location: destMatch
            ? `${destMatch.state || destMatch.region}, ${destMatch.country}`
            : `${bk.source_station_code || 'Origin'} → ${bk.destination_station_code || 'Destination'}`,
          dates: bk.journey_date || 'Scheduled Date',
          status: bk.booking_status || 'Pending',
          hotelInfo: linkedHotelName
            ? `${linkedHotelName} (${linkedHotelRoom || 'Stay'})`
            : `Train #${bk.train_number || 'Rail'} · No hotel linked`,
          image: destMatch?.image || destinations[0]?.image || '/images/hero-starry-lake.jpg',
          to: `/dashboard/bookings/${bk.id}`,
        };
      });

    const hotelOnlyCards = hotelReservations
      .filter((h) => {
        const status = String(h.status || '').toUpperCase();
        return status !== 'CANCELLED' && status !== 'REFUNDED';
      })
      .map((h) => {
        const destMatch = findDestMedia(h.city);
        const refCode = h.reservation_code || h.bookingReference || h.id;
        const hName = h.hotel_name || h.hotelName;
        const room = h.room_type || h.roomType || 'Room';
        const checkIn = h.check_in_date || h.checkInDate || 'Check-in';
        const checkOut = h.check_out_date || h.checkOutDate || 'Check-out';
        return {
          key: `hotel-${refCode}`,
          title: h.city || hName,
          location: destMatch
            ? `${destMatch.state || destMatch.region}, ${destMatch.country}`
            : h.city || 'India',
          dates: `${checkIn} → ${checkOut}`,
          status: h.status || 'Confirmed',
          hotelInfo: `${hName} · ${room}`,
          image: destMatch?.image || destinations[1]?.image || '/images/hero-starry-lake.jpg',
          to: '/dashboard/trips',
        };
      });

    return [...railCards, ...hotelOnlyCards].slice(0, 4);
  }, [bookings, hotelReservations, destinations]);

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
        const attractions = matchedDest.highlights?.slice(0, 4).join(', ');
        replyText = `${replyText ? `${replyText}\n\n` : ''}Database Snapshot — ${
          matchedDest.name
        } (${matchedDest.region}, ${matchedDest.country}):\n• Best Season: ${
          matchedDest.bestSeason
        }${attractions ? `\n• Top Attractions: ${attractions}` : ''}${
          matchedDest.local_transport ? `\n• Local Transit: ${matchedDest.local_transport}` : ''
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
      {/* 1. CINEMATIC WELCOME SECTION + DESTINATION SEARCH */}
      <section className="relative min-h-[540px] lg:min-h-[600px] flex items-end pt-28 pb-12 sm:pb-16 overflow-hidden border-b border-[#30343A]">
        <img
          src="/images/hero-starry-lake.jpg"
          alt="Aveora serene mountain lake expedition backdrop"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080B10] via-[#080B10]/72 to-[#080B10]/45"
        />

        <Container className="relative z-10 w-full space-y-8">
          <div className="max-w-3xl space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.26em] text-[#C9AD7C]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Welcome back, {user?.name || 'Traveler'}</span>
            </span>
            <h1 className="font-atelier font-normal text-4xl sm:text-6xl lg:text-[64px] leading-[1.06] tracking-[-0.015em] text-[#F5F2EC]">
              Every journey has a <span className="italic text-[#C9AD7C]">story.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#A4A6AA] max-w-2xl leading-relaxed font-light">
              Discover new destinations, manage your travels and make every moment memorable.
            </p>
          </div>

          {/* Minimal Editorial Destination Search Bar */}
          <form
            onSubmit={handleHeroSearch}
            className="rounded-xl bg-[#10151D]/92 backdrop-blur-md border border-[#30343A] p-3 sm:p-4 shadow-2xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-4 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#A4A6AA]">
                  Destination
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#C9AD7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchDest}
                    onChange={(e) => setSearchDest(e.target.value)}
                    placeholder="Where to? e.g. Srinagar, Udaipur..."
                    className="w-full h-11 pl-9 pr-3 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-sm text-[#F5F2EC] placeholder:text-[#A4A6AA]/60"
                  />
                </div>
              </div>

              <div className="lg:col-span-3 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#A4A6AA]">
                  Departure Date
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#C9AD7C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={departureDate}
                    min={todayISO}
                    onChange={(e) => setDepartureDate(e.target.value)}
                    className="w-full h-11 pl-9 pr-3 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-sm text-[#F5F2EC]"
                  />
                </div>
              </div>

              <div className="lg:col-span-2 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#A4A6AA]">
                  Return Date
                </label>
                <input
                  type="date"
                  value={returnDate}
                  min={departureDate || todayISO}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-sm text-[#F5F2EC]"
                />
              </div>

              <div className="lg:col-span-1 space-y-1">
                <label className="block text-[10px] uppercase tracking-[0.2em] text-[#A4A6AA]">
                  Travelers
                </label>
                <div className="relative">
                  <Users className="w-3.5 h-3.5 text-[#C9AD7C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={travelers}
                    onChange={(e) => setTravelers(Number(e.target.value))}
                    className="w-full h-11 pl-8 pr-2 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-sm text-[#F5F2EC]"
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
                  className="w-full h-11 px-5 rounded-lg bg-[#C9AD7C] hover:bg-[#d8be90] text-[#080B10] text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {searchingDest ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>Search</span>
                </button>
              </div>
            </div>

            {searchFeedback && (
              <p className="mt-2.5 text-xs text-[#C9AD7C]">{searchFeedback}</p>
            )}
          </form>
        </Container>
      </section>

      <Container className="py-12 sm:py-16 space-y-16">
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

        {/* 2. TRAVEL OVERVIEW (4 Minimal Real-Data Elements) */}
        <section aria-label="Travel Overview" className="space-y-5">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#30343A] pb-3">
            <h2 className="font-atelier text-2xl sm:text-3xl text-[#F5F2EC] font-normal">
              Travel Overview
            </h2>
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="text-xs text-[#A4A6AA] hover:text-[#C9AD7C] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Total Trips',
                value: loading ? '—' : totalTripsCount,
                sub: loading ? '' : `${completedTripsCount} completed · ${trips.length} planned`,
                to: '/dashboard/trips',
              },
              {
                label: 'Upcoming Trips',
                value: loading ? '—' : upcomingTripsCount,
                sub: loading ? '' : 'Confirmed rail & hotel stays',
                to: '/dashboard/trips',
              },
              {
                label: 'Saved Destinations',
                value: loading ? '—' : savedCount,
                sub: loading ? '' : 'Synced to MySQL favourites',
                to: '/dashboard/saved',
              },
              {
                label: 'Wallet Balance',
                value: loading ? '—' : `₹${walletBalance.toLocaleString('en-IN')}`,
                sub: loading ? '' : wallet?.currency || 'INR',
                to: '/dashboard/payments',
                isGold: true,
              },
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="group p-5 sm:p-6 rounded-xl bg-[#141A22] border border-[#30343A] hover:border-[#C9AD7C]/50 transition-colors space-y-2"
              >
                <span className="block text-[11px] uppercase tracking-[0.2em] text-[#A4A6AA]">
                  {item.label}
                </span>
                <p
                  className={`font-atelier text-3xl sm:text-4xl font-normal ${
                    item.isGold ? 'text-[#C9AD7C]' : 'text-[#F5F2EC]'
                  }`}
                >
                  {item.value}
                </p>
                {item.sub && (
                  <span className="block text-[11px] text-[#A4A6AA]">{item.sub}</span>
                )}
              </Link>
            ))}
          </div>
        </section>

        {/* 3. UPCOMING JOURNEYS (Editorial Horizontal Trip Cards) */}
        <section aria-label="Upcoming Journeys" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#30343A] pb-3">
            <div>
              <span className="text-[10.5px] uppercase tracking-[0.24em] text-[#C9AD7C] block">
                Your Reservations
              </span>
              <h2 className="font-atelier text-3xl text-[#F5F2EC] font-normal mt-1">
                Upcoming Journeys
              </h2>
            </div>
            <Link
              to="/dashboard/bookings"
              className="text-xs text-[#C9AD7C] hover:text-[#F5F2EC] inline-flex items-center gap-1 transition-colors"
            >
              <span>All Bookings</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-10 rounded-xl bg-[#10151D] border border-[#30343A] flex items-center justify-center gap-3 text-sm text-[#A4A6AA]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C9AD7C]" />
              <span>Loading upcoming journeys from MySQL...</span>
            </div>
          ) : upcomingJourneys.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#10151D] border border-[#30343A] text-center space-y-3">
              <Compass className="w-8 h-8 text-[#C9AD7C] mx-auto opacity-80" />
              <h3 className="font-atelier text-2xl text-[#F5F2EC]">No upcoming journeys yet</h3>
              <p className="text-sm text-[#A4A6AA] max-w-md mx-auto">
                Search for a destination above or explore our curated Indian sanctuaries to plan your next itinerary.
              </p>
              <Link
                to="/destinations"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9AD7C] text-[#080B10] text-xs font-semibold uppercase tracking-[0.18em]"
              >
                <span>Explore Destinations</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingJourneys.map((trip) => (
                <article
                  key={trip.key}
                  className="rounded-xl bg-[#141A22] border border-[#30343A] hover:border-[#C9AD7C]/45 overflow-hidden grid grid-cols-1 md:grid-cols-12 transition-colors"
                >
                  <div className="md:col-span-4 lg:col-span-3 relative min-h-[190px] bg-[#10151D]">
                    <img
                      src={trip.image}
                      alt={trip.title}
                      loading="lazy"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  </div>
                  <div className="md:col-span-8 lg:col-span-9 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-[#A4A6AA]">
                          {trip.location}
                        </p>
                        <h3 className="font-atelier text-2xl sm:text-3xl text-[#F5F2EC] font-normal mt-0.5">
                          {trip.title}
                        </h3>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#10151D] border border-[#30343A] text-[11px] uppercase tracking-[0.14em] text-[#C9AD7C]">
                        {trip.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#30343A] text-xs text-[#A4A6AA]">
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#C9AD7C]" />
                          <span>{trip.dates}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <BedDouble className="w-3.5 h-3.5 text-[#C9AD7C]" />
                          <span>{trip.hotelInfo}</span>
                        </span>
                      </div>

                      <Link
                        to={trip.to}
                        className="px-4 py-2 rounded-lg bg-[#10151D] hover:border-[#C9AD7C] border border-[#30343A] text-[#F5F2EC] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                      >
                        <span>View Itinerary</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#C9AD7C]" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 4. DESTINATION DISCOVERY (Editorial Gallery from MySQL) */}
        <section aria-label="Destination Discovery" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#30343A] pb-3">
            <div>
              <span className="text-[10.5px] uppercase tracking-[0.24em] text-[#C9AD7C] block">
                Curated Collection
              </span>
              <h2 className="font-atelier text-3xl text-[#F5F2EC] font-normal mt-1">
                Destination Discovery
              </h2>
            </div>
            <Link
              to="/destinations"
              className="text-xs text-[#C9AD7C] hover:text-[#F5F2EC] inline-flex items-center gap-1 transition-colors"
            >
              <span>View All Destinations</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {destinations.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#10151D] border border-[#30343A] text-center text-sm text-[#A4A6AA]">
              No active destinations returned from the database.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {destinations.slice(0, 6).map((dest) => {
                const saved = checkSaved(dest);
                return (
                  <article
                    key={dest.id}
                    className="group rounded-xl bg-[#141A22] border border-[#30343A] hover:border-[#C9AD7C]/50 overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    <div className="relative h-52 bg-[#10151D] overflow-hidden">
                      <img
                        src={dest.image}
                        alt={dest.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#141A22] via-transparent to-black/25" />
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
                        className={`absolute top-3 right-3 px-3 py-1.5 rounded-full text-[11px] border backdrop-blur-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          saved
                            ? 'bg-[#C9AD7C] text-[#080B10] border-[#C9AD7C] font-medium'
                            : 'bg-[#080B10]/70 text-[#F5F2EC] border-[#30343A] hover:border-[#C9AD7C]'
                        }`}
                      >
                        {saved ? <Check className="w-3 h-3" /> : <Bookmark className="w-3 h-3 text-[#C9AD7C]" />}
                        <span>{saved ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <span className="text-[11px] uppercase tracking-[0.18em] text-[#C9AD7C]">
                          {dest.region}, {dest.country}
                        </span>
                        <h3 className="font-atelier text-2xl text-[#F5F2EC] font-normal">
                          {dest.name}
                        </h3>
                        <p className="text-xs text-[#A4A6AA] leading-relaxed line-clamp-2">
                          {dest.description}
                        </p>
                      </div>

                      <Link
                        to={dest.slug}
                        className="w-full py-2.5 rounded-lg bg-[#10151D] hover:bg-[#C9AD7C] border border-[#30343A] hover:border-[#C9AD7C] text-[#F5F2EC] hover:text-[#080B10] text-xs font-medium uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. AVEORA AI ASSISTANT */}
        <section
          aria-label="Aveora AI Assistant"
          className="rounded-xl bg-[#10151D] border border-[#30343A] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#30343A] pb-4">
            <div className="space-y-1">
              <span className="text-[10.5px] uppercase tracking-[0.24em] text-[#C9AD7C] block">
                Aveora Travel Concierge
              </span>
              <h2 className="font-atelier text-3xl sm:text-4xl text-[#F5F2EC] font-normal">
                Let Aveora plan your <span className="italic text-[#C9AD7C]">next escape.</span>
              </h2>
            </div>
            <Link
              to="/ai-studio"
              className="text-xs text-[#A4A6AA] hover:text-[#C9AD7C] inline-flex items-center gap-1 transition-colors"
            >
              <span>Open Full AI Studio</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {aiMessages.length > 0 && (
            <div className="space-y-3 max-h-72 overflow-y-auto aveora-scroll pr-1">
              {aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-4 rounded-xl text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'ml-auto max-w-xl bg-[#141A22] border border-[#C9AD7C]/40 text-[#F5F2EC]'
                      : 'mr-auto max-w-3xl bg-[#080B10] border border-[#30343A] text-[#F5F2EC]'
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.destinationLink && (
                    <Link
                      to={msg.destinationLink}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#C9AD7C] hover:underline"
                    >
                      <span>Open {msg.destinationName} Guide &amp; Stays</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              ))}
              {aiLoading && (
                <div className="p-3 rounded-lg bg-[#080B10] border border-[#30343A] inline-flex items-center gap-2 text-xs text-[#A4A6AA]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9AD7C]" />
                  <span>Consulting Aveora AI &amp; database records...</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {[
              'Recommend a tranquil escape in Srinagar',
              'Plan a 4-day itinerary for Udaipur',
              'Top attractions and local food in Varanasi',
              'Suggest heritage stays and hostels in Jaipur',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleAskAI(chip)}
                disabled={aiLoading}
                className="px-3.5 py-1.5 rounded-full bg-[#141A22] hover:border-[#C9AD7C] border border-[#30343A] text-xs text-[#A4A6AA] hover:text-[#F5F2EC] transition-colors cursor-pointer"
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
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <input
              type="text"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Ask for personalized recommendations, itineraries, attractions, or hotels..."
              className="flex-1 h-12 px-4 rounded-lg bg-[#141A22] border border-[#30343A] focus:border-[#C9AD7C] focus:outline-none text-sm text-[#F5F2EC] placeholder:text-[#A4A6AA]/70"
            />
            <button
              type="submit"
              disabled={aiLoading || !aiInput.trim()}
              className="h-12 px-6 rounded-lg bg-[#C9AD7C] hover:bg-[#d8be90] text-[#080B10] text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask Aveora</span>
            </button>
          </form>
        </section>

        {/* 6. ACCOUNT & MANAGEMENT QUICK LINKS */}
        <section aria-label="Account and Travel Management" className="pt-2 border-t border-[#30343A]">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#A4A6AA]">
            <span className="inline-flex items-center gap-2">
              <Wallet className="w-3.5 h-3.5 text-[#C9AD7C]" />
              <span>Account &amp; Workspace Modules:</span>
            </span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {[
                { label: 'Bookings', to: '/dashboard/bookings' },
                { label: 'Hotels & Hostels', to: '/dashboard/hotels' },
                { label: 'My Trips', to: '/dashboard/trips' },
                { label: 'Saved', to: '/dashboard/saved' },
                { label: 'Payments', to: '/dashboard/payments' },
                { label: 'Profile', to: '/dashboard/profile' },
                { label: 'Security', to: '/dashboard/security' },
              ].map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="hover:text-[#C9AD7C] transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </Container>
    </div>
  );
}
