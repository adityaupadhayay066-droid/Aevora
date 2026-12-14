import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import Container from '../components/ui/Container';
import { useSOS } from '../context/SOSContext';
import SosHistoryPage from './dashboard/SosHistoryPage';

/**
 * Lightweight direct-URL fallback for /sos and /dashboard/sos.
 * Automatically opens the global Emergency SOS Popover.
 */
export default function SosPage({ embedded = false }) {
  const { openSOS } = useSOS();

  useEffect(() => {
    openSOS();
  }, [openSOS]);

  const card = (
    <div className="max-w-md mx-auto p-7 rounded-[4px] bg-[#140608] border border-[rgba(239,68,68,0.5)] text-center space-y-4 font-atelier-sans">
      <div className="w-11 h-11 mx-auto rounded-[4px] bg-[#220A0E] border border-[rgba(239,68,68,0.5)] flex items-center justify-center">
        <ShieldAlert className="w-5 h-5 text-[#EF4444]" />
      </div>
      <div className="space-y-1.5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#FDA4AF] font-semibold">
          Priority Safety Protocol
        </p>
        <h1 className="text-xl font-semibold text-[#FFFFFF]">Emergency SOS Dispatch</h1>
        <p className="text-xs text-[#D6A5AC] leading-relaxed">
          Emergency dispatch opens as an instant top-right popover so you never lose your active
          route or booking context.
        </p>
      </div>
      <div className="flex flex-col gap-2.5 pt-1">
        <button
          type="button"
          onClick={(e) => openSOS(e.currentTarget)}
          className="w-full h-11 rounded-[3px] bg-[#DC2626] hover:bg-[#EF4444] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FFFFFF] transition-colors cursor-pointer"
        >
          Open SOS Dispatch Popover
        </button>
        <Link
          to={embedded ? '/dashboard' : '/'}
          className="w-full h-10 rounded-[2px] border border-[#C7B5B8]/25 text-[10.5px] uppercase tracking-[0.18em] text-[#C7B5B8] hover:text-[#F8F4F0] flex items-center justify-center transition-colors"
        >
          {embedded ? 'Return to Dashboard Overview' : 'Return Home'}
        </Link>
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="py-6 space-y-8">
        {card}
        <SosHistoryPage embedded />
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 pb-16 bg-[#0B100D] px-4">
      <Container>
        <div className="space-y-10">
          {card}
          <SosHistoryPage embedded />
        </div>
      </Container>
    </div>
  );
}
