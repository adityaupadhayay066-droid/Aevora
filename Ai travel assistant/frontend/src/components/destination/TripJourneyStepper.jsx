import React from 'react';
import { Link } from 'react-router-dom';
import { Bed, Check, Compass, FileCheck2, Ticket, Train } from 'lucide-react';

const STEPS = [
  { id: 'destination', code: '01', label: 'Destination', icon: Compass },
  { id: 'transport', code: '02', label: 'Transport', icon: Train },
  { id: 'accommodation', code: '03', label: 'Accommodation', icon: Bed },
  { id: 'summary', code: '04', label: 'Trip Summary', icon: FileCheck2 },
];

export default function TripJourneyStepper({
  activeStep,
  onSelectStep,
  stayMode,
  onSelectStayMode,
  hasTransportBooking = false,
  transportSkipped = false,
  hasStayBooking = false,
}) {
  return (
    <div className="rounded-lg bg-[#101A14]/95 border border-[rgba(200,173,128,0.2)] p-3 sm:p-4 backdrop-blur-md">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* 4-Stage Trip Stepper */}
        <nav aria-label="Trip Planning Stages" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isActive = activeStep === step.id;
            const isCompleted =
              (step.id === 'destination' && activeStep !== 'destination') ||
              (step.id === 'transport' && (hasTransportBooking || transportSkipped)) ||
              (step.id === 'accommodation' && hasStayBooking);

            return (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-[4px] text-[11px] font-sans uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#C8AD80] text-[#080E0B] font-semibold'
                      : isCompleted
                      ? 'bg-[#142019] border border-[#C8AD80]/40 text-[#F3F1E9] hover:border-[#C8AD80]'
                      : 'bg-[#080E0B]/80 border border-white/[0.1] text-[#A4ADA4] hover:text-[#F3F1E9] hover:border-[rgba(200,173,128,0.3)]'
                  }`}
                >
                  {isCompleted && !isActive ? (
                    <Check className="w-3.5 h-3.5 text-[#C8AD80]" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline font-mono opacity-75">{step.code}</span>
                  <span>{step.label}</span>
                </button>
                {idx < STEPS.length - 1 && (
                  <span className="hidden md:inline text-[#809587]/50 text-xs select-none">/</span>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Independent Accommodation Mode Switcher + Single Unified Bookings Entry */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          {activeStep === 'accommodation' && (
            <div
              role="tablist"
              aria-label="Accommodation Type"
              className="inline-flex rounded-[4px] bg-[#080E0B] p-0.5 border border-[rgba(200,173,128,0.2)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={stayMode === 'hotels'}
                onClick={() => onSelectStayMode('hotels')}
                className={`px-3 py-1.5 rounded-[3px] text-[11px] font-sans uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  stayMode === 'hotels'
                    ? 'bg-[#C8AD80] text-[#080E0B] font-semibold'
                    : 'text-[#A4ADA4] hover:text-[#F3F1E9]'
                }`}
              >
                Hotels
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stayMode === 'hostels'}
                onClick={() => onSelectStayMode('hostels')}
                className={`px-3 py-1.5 rounded-[3px] text-[11px] font-sans uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  stayMode === 'hostels'
                    ? 'bg-[#C8AD80] text-[#080E0B] font-semibold'
                    : 'text-[#A4ADA4] hover:text-[#F3F1E9]'
                }`}
              >
                Hostels &amp; Dorms
              </button>
            </div>
          )}

          <Link
            to="/dashboard/bookings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[#142019] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.24)] text-[11px] font-mono uppercase tracking-[0.14em] text-[#C8AD80] transition-colors"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>My Trips &amp; Bookings</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
