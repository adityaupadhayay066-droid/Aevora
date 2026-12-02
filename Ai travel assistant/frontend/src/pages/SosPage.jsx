import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import Container from '../components/ui/Container';
import { useSOS } from '../context/SOSContext';

/**
 * Lightweight direct-URL fallback for /sos and /dashboard/sos.
 * Automatically opens the global Emergency SOS Modal over a calm backdrop.
 */
export default function SosPage({ embedded = false }) {
  const { openSOS } = useSOS();

  useEffect(() => {
    openSOS();
  }, [openSOS]);

  const card = (
    <div className="max-w-md mx-auto p-7 rounded-[2px] bg-[#140B0D] border border-[#C81E32]/40 text-center space-y-4 font-atelier-sans">
      <div className="w-11 h-11 mx-auto rounded-[2px] bg-[#C81E32]/20 border border-[#C81E32]/60 flex items-center justify-center">
        <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
      </div>
      <div className="space-y-1.5">
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#E59A3C] font-semibold">
          Priority Safety Protocol
        </p>
        <h1 className="text-xl font-semibold text-[#F8F4F0]">Emergency SOS Dispatch</h1>
        <p className="text-xs text-[#C7B5B8] leading-relaxed">
          Emergency dispatch opens as an instant overlay modal so you never lose your active route
          or booking context.
        </p>
      </div>
      <div className="flex flex-col gap-2.5 pt-1">
        <button
          type="button"
          onClick={openSOS}
          className="w-full h-11 rounded-[2px] bg-[#C81E32] hover:bg-[#DC2626] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F8F4F0] transition-colors cursor-pointer"
        >
          Open SOS Dispatch Modal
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
    return <div className="py-10">{card}</div>;
  }

  return (
    <div className="min-h-screen pt-28 pb-16 flex items-center justify-center bg-[#0B100D] px-4">
      <Container>{card}</Container>
    </div>
  );
}
