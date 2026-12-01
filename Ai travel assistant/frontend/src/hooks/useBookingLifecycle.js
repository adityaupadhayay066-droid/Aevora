import { useState, useEffect, useCallback } from 'react';
import { bookingApi } from '../services/api';

const LOCAL_BOOKINGS_KEY = 'aveora_local_bookings';

function readLocalBookings() {
  try {
    const raw = localStorage.getItem(LOCAL_BOOKINGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalBookings(list) {
  try {
    localStorage.setItem(LOCAL_BOOKINGS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Manages Booking Creation and Lifecycle Status Tracking (Pending, Confirmed,
 * In Progress, Completed, Cancelled) with Express `/api/profile/bookings` sync
 * and local itinerary fallback.
 */
export function useBookingLifecycle() {
  const [bookings, setBookings] = useState(() => readLocalBookings());
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchBookings = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('traveliq_token') : null;
    if (!token) {
      setBookings(readLocalBookings());
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const res = await bookingApi.getBookings({ page: 1, limit: 20 });
      const serverRows = res?.data?.bookings || [];
      const localOnly = readLocalBookings().filter((b) => b.isLocalPreview);
      setBookings([...localOnly, ...serverRows]);
    } catch {
      setBookings(readLocalBookings());
    } finally {
      setIsLoading(false);
    }
  }, []);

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
    }) => {
      setIsSubmitting(true);
      setError('');

      const cleanPassengers = passengers.map((p) => ({
        name: String(p.name || 'Traveller').trim(),
        age: Math.max(1, Math.min(120, Number(p.age) || 28)),
        gender: p.gender || 'Other',
        berth_preference: p.berth_preference || 'No Preference',
      }));

      const token = typeof window !== 'undefined' ? localStorage.getItem('traveliq_token') : null;
      const canUseDirectRailApi =
        Boolean(token) &&
        Boolean(route?.isBookableTrain) &&
        Boolean(route?.serviceNumber) &&
        !String(route.serviceNumber).includes('/');

      if (canUseDirectRailApi) {
        try {
          const idempotencyKey = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          const payload = {
            transport_type: 'Train',
            source_station_code: route.origin.code,
            destination_station_code: route.destination.code,
            train_number: String(route.serviceNumber),
            travel_class: travelClass,
            journey_date: journeyDate,
            passengers: cleanPassengers,
            ticket_fare: fareSummary?.grandTotal,
          };

          const res = await bookingApi.createBooking(payload, idempotencyKey);
          const created = res?.data?.booking || res?.data;
          if (created) {
            setBookings((prev) => [created, ...prev]);
            setIsSubmitting(false);
            return { success: true, mode: 'live', booking: created };
          }
        } catch (err) {
          // Fall through cleanly if validation or offline fallback is needed
          const msg = err?.response?.data?.message;
          if (msg && err?.response?.status === 400) {
            setError(msg);
            setIsSubmitting(false);
            return { success: false, error: msg };
          }
        }
      }

      // Multi-modal itinerary or offline preview booking creation
      const refCode = `AVR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const localBooking = {
        id: `loc-${Date.now()}`,
        booking_reference: refCode,
        pnr: refCode,
        route_id: route.id,
        route_name: route.name,
        source_station_code: route.origin.code,
        destination_station_code: route.destination.code,
        train_number: route.serviceNumber || 'MULTI',
        travel_class: travelClass,
        journey_date: journeyDate,
        booking_date: new Date().toISOString(),
        booking_status: 'Confirmed',
        payment_status: 'Paid',
        ticket_fare: fareSummary?.grandTotal || route.estimatedCostInr,
        passengers: cleanPassengers,
        legs: route.legs || [],
        isLocalPreview: true,
      };

      const updated = [localBooking, ...readLocalBookings()];
      writeLocalBookings(updated);
      setBookings((prev) => [localBooking, ...prev]);
      setIsSubmitting(false);
      return { success: true, mode: 'local', booking: localBooking };
    },
    []
  );

  const cancelBooking = useCallback(async (bookingId) => {
    const strId = String(bookingId);
    if (!strId.startsWith('loc-')) {
      try {
        await bookingApi.cancelBooking(bookingId);
      } catch (err) {
        const msg = err?.response?.data?.message || 'Unable to cancel booking.';
        setError(msg);
        return { success: false, error: msg };
      }
    }

    const updatedLocal = readLocalBookings().map((b) =>
      String(b.id) === strId ? { ...b, booking_status: 'Cancelled' } : b
    );
    writeLocalBookings(updatedLocal);

    setBookings((prev) =>
      prev.map((b) => (String(b.id) === strId ? { ...b, booking_status: 'Cancelled' } : b))
    );
    return { success: true };
  }, []);

  const advanceLifecycleStatus = useCallback((bookingId, nextStatus) => {
    const strId = String(bookingId);
    const updatedLocal = readLocalBookings().map((b) =>
      String(b.id) === strId ? { ...b, booking_status: nextStatus } : b
    );
    writeLocalBookings(updatedLocal);
    setBookings((prev) =>
      prev.map((b) => (String(b.id) === strId ? { ...b, booking_status: nextStatus } : b))
    );
  }, []);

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
