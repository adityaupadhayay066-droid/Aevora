import React from 'react';
import {
  Ticket,
  CheckCircle2,
  Clock,
  XCircle,
  PlayCircle,
  RefreshCw,
  Radio,
  X,
} from 'lucide-react';
import { AtelierStatusDot } from '../../features/ai-studio/components/StudioPrimitives';

const STATUS_TONES = {
  Pending: 'standby',
  Confirmed: 'live',
  'In Progress': 'standby',
  Completed: 'live',
  Cancelled: 'offline',
};

/**
 * Secondary Travel Operations Panel — Aveora Midnight Obsidian & Champagne Gold
 */
export default function BookingTrackerPanel({
  bookings = [],
  isLoading,
  onRefresh,
  onCancelBooking,
  onAdvanceStatus,
  onTrackLive,
  onClose,
}) {
  return (
    <div className="p-5 sm:p-6 bg-[#060A10] space-y-5 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-[#0B111A] border border-[#C7AD85]/35 flex items-center justify-center">
            <Ticket className="w-4 h-4 text-[#C7AD85]" />
          </div>
          <div>
            <h3 className="font-atelier text-2xl font-normal text-white">
              Booking History &amp; <span className="italic text-[#C7AD85]">Ledger</span>
            </h3>
            <p className="text-xs text-[#858D99]">
              Monitor active reservations, live rail telemetry, cancellations, and refund states.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="px-3.5 py-1.5 rounded-full bg-[#0B111A] hover:border-[#C7AD85]/55 border border-white/[0.14] text-[11px] font-mono uppercase tracking-[0.14em] text-[#C7AD85] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close booking tracker"
              className="p-1.5 rounded-full border border-white/[0.14] bg-[#0B111A] text-[#858D99] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 rounded-md bg-[#0B111A] animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="p-8 rounded-md bg-[#0B111A] border border-white/[0.08] text-center space-y-1.5">
          <p className="font-atelier text-xl text-white">
            No Active Reservations
          </p>
          <p className="text-xs text-[#858D99]">
            Select any corridor above and open Fare Configuration to reserve an itinerary.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.08] border-y border-white/[0.1]">
          {bookings.map((bk) => {
            const status = bk.booking_status || 'Confirmed';
            const tone = STATUS_TONES[status] || 'live';
            const isCancelled = status === 'Cancelled';
            const isCompleted = status === 'Completed';
            const paymentStatus = isCancelled
              ? bk.refund_status || bk.payment_status || 'Refund Initiated'
              : bk.payment_status || 'Paid';

            return (
              <div key={bk.id} className="py-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-3 mb-1">
                      <span className="text-[10.5px] font-mono tabular-nums font-semibold text-[#C7AD85]">
                        {bk.booking_reference || bk.pnr || `#${bk.id}`}
                      </span>
                      <AtelierStatusDot tone={tone} label={status} />
                      {bk.isLocalPreview && (
                        <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#858D99]">
                          Itinerary Pass
                        </span>
                      )}
                    </div>

                    <h4 className="font-atelier text-lg text-white">
                      {bk.route_name || `${bk.source_station_code || 'ORG'} → ${bk.destination_station_code || 'DST'}`}
                    </h4>
                    <p className="text-[11px] font-mono tabular-nums text-[#858D99] mt-0.5">
                      Service {bk.train_number || 'MULTI'} &bull; Class {bk.travel_class || '3A'} &bull; Date {String(bk.journey_date || bk.booking_date || '').slice(0, 10)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-atelier text-xl text-[#C7AD85] tabular-nums block">
                      ₹{Number(bk.ticket_fare || 0).toLocaleString('en-IN')}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wider ${
                        isCancelled ? 'text-[#C7AD85]' : 'text-[#B8BEC7]'
                      }`}
                    >
                      {paymentStatus}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#858D99]">
                    {status === 'Confirmed' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    {status === 'Pending' && <Clock className="w-3.5 h-3.5 text-[#C7AD85]" />}
                    {status === 'In Progress' && <PlayCircle className="w-3.5 h-3.5 text-[#C7AD85]" />}
                    {status === 'Cancelled' && <XCircle className="w-3.5 h-3.5 text-red-400" />}
                    <span>
                      {Array.isArray(bk.passengers) && bk.passengers.length > 0
                        ? `${bk.passengers.length} Traveller(s)`
                        : 'Verified Ticket'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onTrackLive && bk.train_number && bk.train_number !== 'MULTI' && !isCancelled && (
                      <button
                        type="button"
                        onClick={() => onTrackLive(bk.train_number)}
                        className="px-3 py-1 rounded-full bg-[#0B111A] border border-white/[0.14] text-[10.5px] font-mono uppercase tracking-wider text-[#C7AD85] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Radio className="w-3 h-3" />
                        <span>Live Track</span>
                      </button>
                    )}

                    {bk.isLocalPreview && !isCancelled && !isCompleted && onAdvanceStatus && (
                      <button
                        type="button"
                        onClick={() =>
                          onAdvanceStatus(
                            bk.id,
                            status === 'Confirmed' ? 'In Progress' : 'Completed'
                          )
                        }
                        className="px-3 py-1 rounded-full border border-white/[0.14] text-[10.5px] font-mono uppercase tracking-wider text-[#B8BEC7] hover:text-white cursor-pointer"
                      >
                        {status === 'Confirmed' ? 'Start Trip' : 'Mark Completed'}
                      </button>
                    )}

                    {!isCancelled && !isCompleted && onCancelBooking && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(bk.id)}
                        className="px-3 py-1 rounded-full border border-red-500/40 text-red-300 hover:bg-[#1D0B0E] text-[10px] uppercase tracking-[0.16em] cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
