import React from 'react';
import CanonicalBookingEngine from '../booking/CanonicalBookingEngine';

export default function DestinationBookingStudio({ destination, initialFrom, initialDate }) {
  return (
    <CanonicalBookingEngine
      destination={destination}
      initialFrom={initialFrom}
      initialDate={initialDate}
      entrySource="destination-search"
    />
  );
}
