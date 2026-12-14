import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Building2,
  Calendar,
  Compass,
  MapPin,
  Plus,
  Radio,
  Search,
  Sun,
  Ticket,
  Train,
  Trash2,
} from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import { useSavedDestinations } from '../../hooks/useSavedDestinations';
import {
  AtelierStatusDot,
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 04 / Live Rail Tracking (/dashboard/tracking)
 */
export function DashboardTrackingPage() {
  const [trainQuery, setTrainQuery] = useState('12951');
  const [suggestions, setSuggestions] = useState([]);
  const [liveStatus, setLiveStatus] = useState(null);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = useCallback(async (num = trainQuery) => {
    const clean = String(num || '').trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getLiveTrainStatus(clean);
      setLiveStatus(res);
      const srcCode = res?.live_status?.current_station_code || res?.source_station;
      if (srcCode) {
        dashboardApi.getWeather(srcCode).then(setWeather).catch(() => {});
      }
    } catch (err) {
      setLiveStatus(null);
      setError(err?.response?.data?.message || `Unable to retrieve live running status for train #${clean}.`);
    } finally {
      setLoading(false);
    }
  }, [trainQuery]);

  useEffect(() => {
    handleTrack('12951');
  }, []);

  const handleTrainSearchSuggestions = async (val) => {
    setTrainQuery(val);
    if (val.trim().length >= 2) {
      try {
        const res = await dashboardApi.searchTrains(val.trim());
        setSuggestions(Array.isArray(res) ? res.slice(0, 5) : res?.trains?.slice(0, 5) || []);
      } catch {
        setSuggestions([]);
      }
    } else {
      setSuggestions([]);
    }
  };

  const ls = liveStatus?.live_status || {};
  const timeline = liveStatus?.timeline || [];

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="04"
        category="Travel & Bookings"
        title="Live Rail Telemetry"
        subtitle="Track train running status, intermediate station halts, actual timings, and station weather conditions."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSuggestions([]);
          handleTrack(trainQuery);
        }}
        className="flex flex-wrap gap-2.5"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Train className="w-4 h-4 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={trainQuery}
            onChange={(e) => handleTrainSearchSuggestions(e.target.value)}
            placeholder="Train number or name (e.g. 12951, 12802, 22824)..."
            className="atelier-input w-full h-11 pl-9 pr-3 text-xs font-mono"
          />
          {suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-12 z-20 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/30 shadow-xl divide-y divide-white/5">
              {suggestions.map((tr) => (
                <button
                  key={tr.train_number}
                  type="button"
                  onClick={() => {
                    setTrainQuery(tr.train_number);
                    setSuggestions([]);
                    handleTrack(tr.train_number);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-[#142219] flex justify-between cursor-pointer"
                >
                  <span className="text-white">{tr.train_name}</span>
                  <span className="font-mono text-[#C4A77D]">#{tr.train_number}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="submit" disabled={loading} className="atelier-btn-brass px-6 h-11 inline-flex items-center gap-2 cursor-pointer">
          <Search className="w-3.5 h-3.5" />
          <span>{loading ? 'Querying...' : 'Track Train'}</span>
        </button>
      </form>

      {error && <CapabilityNotice mode="error" title="Tracking Unavailable" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : liveStatus ? (
        <div className="space-y-5">
          <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/20 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                Train #{liveStatus.train_number} &bull; {liveStatus.frequency || 'Verified Schedule'}
              </span>
              <h2 className="font-atelier text-2xl text-[#F1F3ED]">{liveStatus.train_name}</h2>
              <p className="text-xs text-[#91B39A] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  Current Station: {ls.current_station_name || ls.current_station_code || liveStatus.source_station}
                </span>
              </p>
            </div>
            <div className="text-right space-y-1.5">
              <AtelierStatusDot tone="live" label={ls.delay_text || ls.status || 'On Time'} />
              {weather && (
                <p className="text-[11px] font-mono text-[#8E9B90] flex items-center justify-end gap-1">
                  <Sun className="w-3 h-3 text-[#C4A77D]" />
                  <span>
                    {weather.temp ?? weather.temperature}°C &bull; {weather.condition || weather.summary}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {timeline.map((stop, idx) => {
              const isCurrent = Boolean(stop.is_current);
              return (
                <div
                  key={`${stop.station_code}-${idx}`}
                  className={`p-3.5 rounded-[2px] border flex flex-wrap items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-[#142219] border-[#C4A77D]/60'
                      : 'bg-[#111A14]/75 border-[#C4A77D]/14'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#C4A77D]">{stop.station_code}</span>
                      <span className="text-[#F1F3ED] font-medium">{stop.station_name}</span>
                      {isCurrent && <AtelierStatusDot tone="standby" label="Live Location" />}
                    </div>
                    <p className="text-[11px] font-mono text-[#8E9B90] mt-0.5">
                      Day {stop.day_count || 1} &bull; Arr: {stop.actual_arr || stop.scheduled_arr || stop.arrival_time || 'Start'} &bull; Dep: {stop.actual_dep || stop.scheduled_dep || stop.departure_time || 'Terminus'}
                    </p>
                  </div>
                  <span className="text-[10.5px] font-mono text-[#91B39A] uppercase">
                    {isCurrent ? 'At Station' : stop.is_completed ? 'Departed' : 'Upcoming'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * 05 / My Trips (/dashboard/trips)
 * Combines persisted Planned Trips (`trips`), Rail Bookings (`bookings`),
 * and Hotel/Hostel Reservations (`hotel_reservations`) from MySQL.
 */
export function DashboardTripsPage() {
  const [trips, setTrips] = useState([]);
  const [hotelReservations, setHotelReservations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [sortBy, setSortBy] = useState('departure_date');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTrips = useCallback(async (sortField = sortBy) => {
    setLoading(true);
    setError('');
    try {
      const [tRes, hRes, bRes] = await Promise.allSettled([
        dashboardApi.getTrips({ page: 1, limit: 30, sort: sortField, order: 'DESC' }),
        dashboardApi.getHotelReservations({ page: 1, limit: 30, scope: 'mine' }),
        dashboardApi.getBookings({ page: 1, limit: 20 }),
      ]);
      setTrips(tRes.status === 'fulfilled' ? tRes.value?.trips || [] : []);
      setHotelReservations(
        hRes.status === 'fulfilled'
          ? hRes.value?.reservations || hRes.value?.bookings || []
          : []
      );
      setBookings(bRes.status === 'fulfilled' ? bRes.value?.bookings || [] : []);

      if (tRes.status === 'rejected' && hRes.status === 'rejected' && bRes.status === 'rejected') {
        setError('Unable to load trips and bookings from MySQL.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load planned trips.');
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    loadTrips(sortBy);
  }, [sortBy, loadTrips]);

  useEffect(() => {
    const onSync = () => loadTrips(sortBy);
    window.addEventListener('aveora:data-changed', onSync);
    return () => window.removeEventListener('aveora:data-changed', onSync);
  }, [loadTrips, sortBy]);

  const handleCancelHotel = async (resCode) => {
    setError('');
    try {
      await dashboardApi.cancelHotelReservation(resCode, 'Cancelled from My Trips');
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      loadTrips(sortBy);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to cancel stay reservation.');
    }
  };

  const hasAny = trips.length > 0 || hotelReservations.length > 0 || bookings.length > 0;

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="05"
        category="Travel & Bookings"
        title="My Trips & Stay Reservations"
        subtitle="All hotel stays, booked rail journeys, and saved itineraries synced directly from MySQL."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort trips"
              className="atelier-input h-9 px-3 text-xs font-mono"
            >
              <option value="departure_date">Sort by Departure Date</option>
              <option value="created_at">Sort by Saved Date</option>
              <option value="budget">Sort by Budget</option>
              <option value="destination">Sort by Destination</option>
            </select>
            <Link to="/dashboard/hotels" className="atelier-btn-ghost px-3.5 py-2 text-xs">
              + Book Hotel
            </Link>
            <Link to="/plan" className="atelier-btn-brass px-4 py-2 text-xs">
              + Plan Trip
            </Link>
          </div>
        }
      />

      {error && <CapabilityNotice mode="error" title="Error Loading Trips" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : !hasAny ? (
        <CapabilityNotice
          mode="empty"
          title="No Trips or Hotel Bookings Yet"
          description="Book a hotel, hostel, rail ticket, or save an AI corridor itinerary to see it here across any device."
          action={
            <Link to="/destinations" className="atelier-btn-brass px-5 py-2">
              Explore Destinations
            </Link>
          }
        />
      ) : (
        <div className="space-y-8">
          {/* Hotel & Hostel Stays from MySQL */}
          {hotelReservations.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[10.5px] font-mono uppercase tracking-[0.22em] text-[#C4A77D] flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5" />
                <span>Hotel &amp; Hostel Bookings ({hotelReservations.length})</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hotelReservations.map((h) => {
                  const refCode = h.reservation_code || h.bookingReference || h.id;
                  const hName = h.hotel_name || h.hotelName;
                  const checkIn = h.check_in_date || h.checkInDate;
                  const checkOut = h.check_out_date || h.checkOutDate;
                  const room = h.room_type || h.roomType || 'Standard';
                  const totalAmt = h.grand_total ?? h.pricing?.grandTotal ?? 0;
                  const statusStr = String(h.status || 'CONFIRMED').toUpperCase();
                  return (
                    <div
                      key={refCode}
                      className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#C4A77D]">{refCode}</span>
                        <span
                          className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-[2px] border ${
                            statusStr === 'CANCELLED'
                              ? 'border-red-400/35 text-red-300'
                              : 'border-[#91B39A]/40 text-[#91B39A]'
                          }`}
                        >
                          {statusStr}
                        </span>
                      </div>
                      <h3 className="font-atelier text-2xl text-[#F1F3ED]">{hName}</h3>
                      <p className="text-xs text-[#8E9B90]">
                        {h.city} &bull; {room} &bull; {checkIn} &rarr; {checkOut}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C4A77D]/12 text-xs">
                        <span className="font-mono text-white">
                          ₹{Number(totalAmt).toLocaleString('en-IN')}{' '}
                          <span className="text-[#8E9B90]">({h.payment_status || h.paymentStatus || 'PENDING'})</span>
                        </span>
                        <div className="flex items-center gap-3">
                          <Link
                            to="/dashboard/hotels"
                            className="text-[11px] font-mono text-[#C4A77D] hover:underline"
                          >
                            Manage Stays
                          </Link>
                          {statusStr !== 'CANCELLED' && statusStr !== 'REFUNDED' && (
                            <button
                              type="button"
                              onClick={() => handleCancelHotel(refCode)}
                              className="text-[11px] font-mono text-red-300 hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Rail Bookings from MySQL */}
          {bookings.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[10.5px] font-mono uppercase tracking-[0.22em] text-[#C4A77D] flex items-center gap-2">
                <Ticket className="w-3.5 h-3.5" />
                <span>Booked Rail Journeys ({bookings.length})</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#C4A77D]">{bk.booking_reference || `#${bk.id}`}</span>
                      <span className="text-[#91B39A] uppercase">{bk.booking_status}</span>
                    </div>
                    <h3 className="font-atelier text-2xl text-[#F1F3ED]">
                      {bk.source_station_code} &rarr; {bk.destination_station_code}
                    </h3>
                    <p className="text-xs font-mono text-[#8E9B90] flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#C4A77D]" />
                      <span>
                        {bk.journey_date || 'Scheduled'} &bull; Train #{bk.train_number || 'RAIL'}
                      </span>
                    </p>
                    <div className="pt-2">
                      <Link
                        to={`/dashboard/bookings/${bk.id}`}
                        className="text-[11px] font-mono text-[#C4A77D] hover:underline"
                      >
                        Inspect Ticket &amp; Itinerary &rarr;
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Planned Itineraries from MySQL `trips` */}
          {trips.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[10.5px] font-mono uppercase tracking-[0.22em] text-[#C4A77D] flex items-center gap-2">
                <Compass className="w-3.5 h-3.5" />
                <span>Saved Itineraries ({trips.length})</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {trips.map((trip) => (
                  <div
                    key={trip.id}
                    className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-[#C4A77D]">
                        <Compass className="w-3.5 h-3.5" />
                        <span>{trip.travel_mode || 'Multi-Modal'}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#91B39A]">
                        {trip.departure_date ? String(trip.departure_date).slice(0, 10) : 'Flexible'}
                      </span>
                    </div>
                    <h3 className="font-atelier text-2xl text-[#F1F3ED]">
                      {trip.source || 'Origin'} &rarr; {trip.destination}
                    </h3>
                    <p className="text-xs font-mono text-[#8E9B90]">
                      {Number(trip.budget) > 0
                        ? `Est. Budget: ₹${Number(trip.budget).toLocaleString('en-IN')}`
                        : 'Budget: Flexible'}
                      {Number(trip.predicted_time) > 0
                        ? ` • Duration: ${Number(trip.predicted_time)} days`
                        : ''}
                    </p>
                    <div className="pt-2">
                      <Link
                        to={`/plan?from=${encodeURIComponent(trip.source || '')}&to=${encodeURIComponent(trip.destination || '')}`}
                        className="text-[11px] font-mono text-[#C4A77D] hover:underline"
                      >
                        Open in Guide &amp; Planner &rarr;
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 06 / Saved Destinations & Corridors (/dashboard/saved)
 */
export function DashboardSavedDestinationsPage() {
  const { favorites, loading, refresh } = useSavedDestinations();
  const [sourceCode, setSourceCode] = useState('NDLS');
  const [destCode, setDestCode] = useState('SML');
  const [sourceName, setSourceName] = useState('New Delhi');
  const [destName, setDestName] = useState('Shimla');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await dashboardApi.createFavorite({
        source_code: sourceCode.trim().toUpperCase(),
        dest_code: destCode.trim().toUpperCase(),
        source_name: sourceName.trim(),
        dest_name: destName.trim(),
      });
      await refresh();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to bookmark corridor.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await dashboardApi.deleteFavorite(id);
      await refresh();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to remove saved item.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="06"
        category="Travel & Bookings"
        title="Saved Destinations & Corridors"
        subtitle="Synchronized destination bookmarks and station corridors stored in your Aveora account."
      />

      {error && <CapabilityNotice mode="error" title="Bookmark Error" description={error} />}

      <form
        onSubmit={handleAdd}
        className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#8E9B90] mb-1">Source Code</label>
          <input value={sourceCode} onChange={(e) => setSourceCode(e.target.value)} required className="atelier-input w-full h-9 px-3 text-xs font-mono" />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#8E9B90] mb-1">Source Name</label>
          <input value={sourceName} onChange={(e) => setSourceName(e.target.value)} required className="atelier-input w-full h-9 px-3 text-xs" />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#8E9B90] mb-1">Dest Code</label>
          <input value={destCode} onChange={(e) => setDestCode(e.target.value)} required className="atelier-input w-full h-9 px-3 text-xs font-mono" />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[#8E9B90] mb-1">Dest Name</label>
          <input value={destName} onChange={(e) => setDestName(e.target.value)} required className="atelier-input w-full h-9 px-3 text-xs" />
        </div>
        <button type="submit" disabled={busy} className="atelier-btn-brass h-9 px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" />
          <span>Save Corridor</span>
        </button>
      </form>

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : favorites.length === 0 ? (
        <CapabilityNotice
          mode="empty"
          title="No Saved Sanctuaries or Routes"
          description="Bookmark sanctuaries across Destinations or add a corridor above."
          action={
            <Link to="/destinations" className="atelier-btn-brass px-5 py-2">
              Browse Sanctuaries
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {favorites.map((fav) => (
            <div
              key={fav.id}
              className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono text-[#C4A77D]">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{fav.source_code} &rarr; {fav.dest_code}</span>
                </div>
                <p className="text-sm text-[#F1F3ED] font-medium">
                  {fav.source_name} &rarr; {fav.dest_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(fav.id)}
                aria-label="Remove favorite"
                className="p-2 text-[#8E9B90] hover:text-[#E4B8B8] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
