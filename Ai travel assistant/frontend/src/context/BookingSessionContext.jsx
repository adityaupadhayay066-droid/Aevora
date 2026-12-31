import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  addLocalDaysISO,
  getDestinationBookingMeta,
  getTodayLocalISO,
} from '../data/destinationBookingMeta';

const SESSION_STORAGE_KEY = 'aveora_canonical_booking_session_v1';

function buildDefaultSession() {
  const todayISO = getTodayLocalISO();
  const dep = addLocalDaysISO(todayISO, 1);
  return {
    destination: null,
    origin: '',
    destinationQuery: '',
    departureDate: dep,
    returnDate: addLocalDaysISO(dep, 3),
    passengers: 2,
    adults: 2,
    childrenCount: 0,
    roomsCount: 1,
    budget: 0,
    stayMode: 'hotels',
    activeStep: 'destination',
    travelClass: '3A',
    seatPreference: 'No Preference',
    selectedRouteId: null,
    bookedJourney: null,
    transportSkipped: false,
    bookedStay: null,
    entrySource: 'navbar',
    updatedAt: Date.now(),
  };
}

function readStoredSession() {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return buildDefaultSession();
    const parsed = JSON.parse(raw);
    const defaults = buildDefaultSession();
    const todayISO = getTodayLocalISO();
    const dep =
      parsed.departureDate && parsed.departureDate >= todayISO
        ? parsed.departureDate
        : defaults.departureDate;
    const ret =
      parsed.returnDate && parsed.returnDate >= dep
        ? parsed.returnDate
        : addLocalDaysISO(dep, 3);
    return {
      ...defaults,
      ...parsed,
      departureDate: dep,
      returnDate: ret,
      passengers: Math.max(1, Math.min(12, Number(parsed.passengers) || defaults.passengers)),
      adults: Math.max(1, Math.min(12, Number(parsed.adults ?? parsed.passengers) || defaults.adults)),
      childrenCount: Math.max(0, Number(parsed.childrenCount) || 0),
      roomsCount: Math.max(1, Number(parsed.roomsCount) || 1),
    };
  } catch {
    return buildDefaultSession();
  }
}

const BookingSessionContext = createContext(null);

export function BookingSessionProvider({ children }) {
  const [session, setSession] = useState(() => readStoredSession());

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [session]);

  const updateSession = useCallback((patchOrUpdater) => {
    setSession((prev) => {
      const patch =
        typeof patchOrUpdater === 'function' ? patchOrUpdater(prev) : patchOrUpdater;
      if (!patch || typeof patch !== 'object') return prev;
      return {
        ...prev,
        ...patch,
        updatedAt: Date.now(),
      };
    });
  }, []);

  const selectDestinationContext = useCallback((destObj, overrides = {}) => {
    setSession((prev) => {
      const prevId = prev.destination?.id || prev.destination?.name?.toLowerCase() || '';
      const nextId = destObj?.id || destObj?.name?.toLowerCase() || '';
      const isSameDestination = Boolean(prevId && nextId && prevId === nextId);
      const meta = getDestinationBookingMeta(destObj);

      const nextOrigin =
        overrides.origin !== undefined
          ? overrides.origin
          : prev.origin || meta.defaultOrigin || '';

      const nextDestQuery =
        overrides.destinationQuery !== undefined
          ? overrides.destinationQuery
          : meta.stationQuery || destObj?.name || prev.destinationQuery || '';

      const nextDate = overrides.departureDate || prev.departureDate;
      const nextReturn =
        overrides.returnDate ||
        (prev.returnDate && prev.returnDate >= nextDate
          ? prev.returnDate
          : addLocalDaysISO(nextDate, 3));

      const nextPax =
        overrides.passengers !== undefined
          ? Math.max(1, Math.min(12, Number(overrides.passengers) || 1))
          : prev.passengers;

      return {
        ...prev,
        destination: destObj || prev.destination,
        origin: nextOrigin,
        destinationQuery: nextDestQuery,
        departureDate: nextDate,
        returnDate: nextReturn,
        passengers: nextPax,
        adults: nextPax,
        stayMode: overrides.stayMode || prev.stayMode || 'hotels',
        activeStep: overrides.activeStep || (isSameDestination ? prev.activeStep : 'destination'),
        bookedJourney: isSameDestination ? prev.bookedJourney : null,
        bookedStay: isSameDestination ? prev.bookedStay : null,
        transportSkipped: isSameDestination ? prev.transportSkipped : false,
        selectedRouteId: isSameDestination ? prev.selectedRouteId : null,
        entrySource: overrides.entrySource || prev.entrySource,
        updatedAt: Date.now(),
      };
    });
  }, []);

  const resetSession = useCallback(() => {
    const fresh = buildDefaultSession();
    setSession(fresh);
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo(
    () => ({
      session,
      updateSession,
      selectDestinationContext,
      resetSession,
    }),
    [session, updateSession, selectDestinationContext, resetSession]
  );

  return (
    <BookingSessionContext.Provider value={value}>
      {children}
    </BookingSessionContext.Provider>
  );
}

export function useBookingSession() {
  const ctx = useContext(BookingSessionContext);
  if (!ctx) {
    throw new Error('useBookingSession must be used inside a BookingSessionProvider');
  }
  return ctx;
}
