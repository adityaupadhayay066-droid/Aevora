import React from 'react';
import CanonicalBookingEngine from '../booking/CanonicalBookingEngine';

export default function DestinationPlanningWorkspace({
  destination,
  initialFrom,
  initialDate,
  initialReturnDate,
  initialGuests = 1,
  activeStep,
  stayMode,
  workspaceRef,
}) {
  return (
    <CanonicalBookingEngine
      destination={destination}
      initialFrom={initialFrom}
      initialDate={initialDate}
      initialReturnDate={initialReturnDate}
      initialGuests={initialGuests}
      initialStep={activeStep}
      initialStayMode={stayMode}
      entrySource="destination-search"
      workspaceRef={workspaceRef}
    />
  );
}
