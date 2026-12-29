import React from 'react';
import { ArrowRight, Loader2, Lock } from 'lucide-react';

export default function BookingSummaryBar({
  serviceName,
  seatClass,
  paxCount,
  totalBase,
  totalTaxes,
  grandTotal,
  isBooking,
  formId = 'transport-booking-form',
}) {
  return (
    <div
      role="region"
      aria-label="Booking summary and action bar"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#0B111A]/95 backdrop-blur-md border-t border-white/[0.1] shadow-[0_-12px_32px_rgba(0,0,0,0.45)]"
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Selected Service & Summary */}
        <div className="hidden md:flex flex-col min-w-0 max-w-[38%]">
          <span className="text-xs font-medium text-white truncate">{serviceName}</span>
          <span className="text-[11px] text-[#9BA3B2] truncate">
            {paxCount} {paxCount === 1 ? 'Passenger' : 'Passengers'}
            {seatClass ? ` · ${seatClass}` : ''}
          </span>
        </div>

        {/* Center / Mobile-Left: Total Payable & Breakdown */}
        <div className="flex items-center justify-between sm:justify-center gap-4">
          <div className="sm:text-right md:text-center">
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] text-[#9BA3B2]">Total payable</span>
              <span className="text-xl font-mono font-semibold text-white tabular-nums">
                ₹{grandTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="text-[11px] text-[#8E96A3] font-mono tabular-nums">
              Base ₹{totalBase.toLocaleString('en-IN')}
              {totalTaxes > 0 ? ` + ₹${totalTaxes.toLocaleString('en-IN')} taxes` : ' · Inclusive of taxes'}
            </div>
          </div>

          {/* Right: Mobile inline button */}
          <button
            type="submit"
            form={formId}
            disabled={isBooking}
            className="sm:hidden h-10 px-4 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isBooking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            <span>{isBooking ? 'Booking...' : 'Continue'}</span>
          </button>
        </div>

        {/* Right: Desktop / Tablet Primary Action */}
        <button
          type="submit"
          form={formId}
          disabled={isBooking}
          className="hidden sm:inline-flex h-11 px-6 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold tracking-[0.04em] items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 shrink-0"
        >
          {isBooking ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Creating Booking...</span>
            </>
          ) : (
            <>
              <span>Continue to Payment</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
