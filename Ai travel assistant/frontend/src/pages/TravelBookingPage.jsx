import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import CanonicalBookingEngine from '../components/booking/CanonicalBookingEngine';
import Container from '../components/ui/Container';

function mapStepParam(raw) {
  if (!raw) return undefined;
  const s = String(raw).toLowerCase();
  if (s === '1' || s === 'destination') return 'destination';
  if (s === '2' || s === 'transport') return 'transport';
  if (s === '3' || s === 'accommodation' || s === 'hotels' || s === 'hostels') return 'accommodation';
  if (s === '4' || s === 'summary') return 'summary';
  return undefined;
}

export default function TravelBookingPage() {
  const [searchParams] = useSearchParams();

  const initialFrom = (searchParams.get('from') || '').trim();
  const initialTo = (searchParams.get('to') || searchParams.get('destination') || '').trim();
  const initialDate = (searchParams.get('date') || '').trim();
  const initialReturnDate = (searchParams.get('returnDate') || '').trim();
  const initialGuestsRaw = searchParams.get('guests') || searchParams.get('passengers');
  const initialGuests = initialGuestsRaw ? Math.max(1, Number(initialGuestsRaw) || 1) : undefined;
  const initialStep = mapStepParam(searchParams.get('step'));
  const initialStayMode =
    searchParams.get('tab') === 'hostels' || searchParams.get('step') === 'hostels'
      ? 'hostels'
      : undefined;

  const headerSubtitle = useMemo(
    () =>
      'Plan your destination, compare verified rail, bus & flight schedules, reserve hotels or hostels, and review your consolidated trip summary.',
    []
  );

  return (
    <div className="min-h-screen bg-[#080E0B] text-[#F3F1E9] pt-24 sm:pt-28 pb-20 font-sans">
      <Container className="pb-6">
        <div className="space-y-1.5">
          <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C8AD80] block">
            Aveora · Canonical Booking Engine
          </span>
          <h1 className="font-atelier font-normal text-3xl sm:text-4xl text-[#F3F1E9] leading-tight">
            Book Your Trip
          </h1>
          <p className="text-sm text-[#A4ADA4] max-w-2xl">{headerSubtitle}</p>
        </div>
      </Container>

      <CanonicalBookingEngine
        showDestinationPicker
        entrySource="navbar"
        initialFrom={initialFrom}
        initialTo={initialTo}
        initialDate={initialDate}
        initialReturnDate={initialReturnDate}
        initialGuests={initialGuests}
        initialStep={initialStep}
        initialStayMode={initialStayMode}
      />
    </div>
  );
}
