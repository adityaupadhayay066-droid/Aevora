import React from 'react';
import { Bed, Building2 } from 'lucide-react';
import { DashboardSectionHeader } from '../../components/dashboard/DashboardPrimitives';
import StayBookingPanel from '../../components/booking/StayBookingPanel';

/**
 * 07 / Hotels & Hostels (/dashboard/hotels)
 * Live accommodation search & reservation desk backed by GET /api/hotels/search and POST /api/hotels/reserve.
 */
export default function HotelsPage() {
  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="07"
        category="Intelligence & Impact"
        title={
          <>
            Hotels, Hostels <span className="italic text-[#C4A77D]">&amp; Stays</span>
          </>
        }
        subtitle="Browse verified hostels, dormitories, sleep pods, boutique homestays, and luxury resorts across Indian corridors."
        actions={
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111A14] border border-[#C4A77D]/25 text-[10.5px] font-mono text-[#C4A77D]">
            <Bed className="w-3.5 h-3.5" />
            <span>Hostels &amp; Hotels Live</span>
            <Building2 className="w-3.5 h-3.5 ml-1 opacity-75" />
          </div>
        }
      />

      <StayBookingPanel
        destinationName="Jaipur"
        stayHubCity="Jaipur"
        allowCityInput
        variant="atelier"
        title="Search Hotels & Hostels Across India"
      />
    </div>
  );
}
