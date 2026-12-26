import { useState, useEffect, useCallback, useRef } from 'react';
import { bookingApi } from '../services/api';
import { aiStudioApi } from '../services/api/aiStudioApi';
import { useAuth } from '../context/AuthContext';

const LOCAL_BOOKINGS_KEY = 'aveora_local_bookings';

function readLocalBookings(userId = null) {
  try {
    const key = userId ? `${LOCAL_BOOKINGS_KEY}:user_${userId}` : LOCAL_BOOKINGS_KEY;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalBookings(list, userId = null) {
  try {
    const key = userId ? `${LOCAL_BOOKINGS_KEY}:user_${userId}` : LOCAL_BOOKINGS_KEY;
    if (!list || list.length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(list));
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Manages Booking Creation and Lifecycle Status Tracking synced strictly with PostgreSQL
 * via `/api/profile/bookings` and `/api/travel/save-trip`.
 */
export function useBookingLifecycle() {
  const { isAuthenticated, user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const migratedForUserRef = useRef(null);

  const migrateLegacyLocalBookings = useCallback(async (userId) => {
    if (!userId || migratedForUserRef.current === userId) return;
    migratedForUserRef.current = userId;

    const legacyList = readLocalBookings(null);
    if (!Array.isArray(legacyList) || legacyList.length === 0) return;

    try {
      const existingTrips = await aiStudioApi.getTravelHistory();
      const existingKeys = new Set(
        (Array.isArray(existingTrips) ? existingTrips : []).map(
          (t) => `${String(t.source || '').toLowerCase()}|${String(t.destination || '').toLowerCase()}|${String(t.departure_date || '').slice(0, 10)}`
        )
      );

      const remaining = [];
      for (const item of legacyList) {
        const source = String(item?.source_station_code || item?.origin || '').trim();
        const destination = String(item?.destination_station_code || item?.destination || '').trim();
        const depDate = String(item?.journey_date || '').slice(0, 10);

        if (!source || !destination) {
          remaining.push(item);
          continue;
        }

        const dedupKey = `${source.toLowerCase()}|${destination.toLowerCase()}|${depDate}`;
        if (!existingKeys.has(dedupKey)) {
          await aiStudioApi.saveTrip({
            source,
            destination,
            departure_date: depDate || new Date().toISOString().slice(0, 10),
            budget: Number(item?.ticket_fare) || 0,
            travel_mode: item?.train_number && item.train_number !== 'MULTI' ? 'Train' : 'Multi-Modal',
            notes: `Migrated saved corridor ${item?.booking_reference || ''}`.trim(),
          });
          existingKeys.add(dedupKey);
        }
      }

      // Only update local storage after DB sync check completes
      writeLocalBookings(remaining, null);
    } catch {
      // Preserve existing local records untouched if migration fails
      migratedForUserRef.current = null;
    }
  }, []);

  const fetchBookings = useCallback(async () => {
    if (!isAuthenticated || !user?.id) {
      setBookings([]);
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      await migrateLegacyLocalBookings(user.id);
      const res = await bookingApi.getBookings({ page: 1, limit: 20 });
      const serverRows = Array.isArray(res?.data?.bookings) ? res.data.bookings : [];
      setBookings(serverRows);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to sync bookings from server.');
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user?.id, migrateLegacyLocalBookings]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const createBooking = useCallback(
    async ({
      route,
      travelClass = '3A',
      journeyDate,
      passengers = [],
      fareSummary,
      quota,
      concession,
    }) => {
      if (!isAuthenticated) {
        const msg = 'Please sign in to save or confirm bookings to your Aveora account.';
        setError(msg);
        return { success: false, error: msg };
      }

      setIsSubmitting(true);
      setError('');

      const cleanPassengers = passengers.map((p) => ({
        name: String(p.name || 'Traveller').trim(),
        age: Math.max(1, Math.min(120, Number(p.age) || 28)),
        gender: p.gender || 'Other',
        seat_preference: p.seat_preference || p.berth_preference || 'No Preference',
        berth_preference: p.berth_preference || p.seat_preference || 'No Preference',
      }));

      const canUseDirectRailApi =
        Boolean(route?.isBookableTrain) &&
        Boolean(route?.serviceNumber) &&
        !String(route.serviceNumber).includes('/');

      if (canUseDirectRailApi) {
        try {
          const idempotencyKey = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          const primaryPref = cleanPassengers[0]?.berth_preference || 'No Preference';
          const payload = {
            transport_type: 'Train',
            source_station_code: route.origin.code,
            destination_station_code: route.destination.code,
            train_number: String(route.serviceNumber),
            travel_class: travelClass,
            journey_date: journeyDate,
            passengers: cleanPassengers,
            seat_preference: primaryPref,
            berth_preference: primaryPref,
            quota: quota || 'GN',
            concession: concession || 'None',
            ticket_fare: fareSummary?.grandTotal,
          };

          const res = await bookingApi.createBooking(payload, idempotencyKey);
          const created = res?.data?.booking || res?.data;
          if (created) {
            setBookings((prev) => [created, ...prev]);
            window.dispatchEvent(new CustomEvent('aveora:data-changed'));
            setIsSubmitting(false);
            return { success: true, mode: 'live', booking: created };
          }
          setError('Unexpected response while creating booking.');
          setIsSubmitting(false);
          return { success: false, error: 'Unexpected response while creating booking.' };
        } catch (err) {
          const msg = err?.response?.data?.message || 'Unable to complete rail booking with server.';
          setError(msg);
          setIsSubmitting(false);
          return { success: false, error: msg };
        }
      }

      // Non-direct/multi-modal itineraries persist cleanly to PostgreSQL `trips` instead of faking local paid tickets
      try {
        const tripRes = await aiStudioApi.saveTrip({
          source: route?.origin?.name || route?.origin?.code || 'Origin',
          destination: route?.destination?.name || route?.destination?.code || 'Destination',
          departure_date: journeyDate || new Date().toISOString().slice(0, 10),
          budget: Number(fareSummary?.grandTotal || route?.estimatedCostInr || 0),
          travel_mode: 'Multi-Modal',
          notes: `Saved multi-modal corridor (${route?.name || ''}) for ${cleanPassengers.length} traveller(s).`,
        });
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
        setIsSubmitting(false);
        return {
          success: true,
          mode: 'saved_itinerary',
          trip: tripRes?.trip || tripRes,
          booking: {
            id: tripRes?.trip?.id || `trip-${Date.now()}`,
            booking_reference: `ITIN-${tripRes?.trip?.id || 'SAVED'}`,
            route_name: route?.name,
            source_station_code: route?.origin?.code,
            destination_station_code: route?.destination?.code,
            train_number: 'MULTI',
            journey_date: journeyDate,
            booking_status: 'Planned Itinerary',
            payment_status: 'Itinerary Saved',
            ticket_fare: fareSummary?.grandTotal || route?.estimatedCostInr,
          },
        };
      } catch (err) {
        const msg = err?.response?.data?.message || 'Unable to save itinerary to MySQL.';
        setError(msg);
        setIsSubmitting(false);
        return { success: false, error: msg };
      }
    },
    [isAuthenticated]
  );

  const cancelBooking = useCallback(async (bookingId) => {
    try {
      await bookingApi.cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) => (String(b.id) === String(bookingId) ? { ...b, booking_status: 'Cancelled' } : b))
      );
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      return { success: true };
    } catch (err) {
      const msg = err?.response?.data?.message || 'Unable to cancel booking.';
      setError(msg);
      return { success: false, error: msg };
    }
  }, []);

  const advanceLifecycleStatus = useCallback(() => {
    fetchBookings();
  }, [fetchBookings]);

  return {
    bookings,
    isLoading,
    isSubmitting,
    error,
    setError,
    fetchBookings,
    createBooking,
    cancelBooking,
    advanceLifecycleStatus,
  };
}
