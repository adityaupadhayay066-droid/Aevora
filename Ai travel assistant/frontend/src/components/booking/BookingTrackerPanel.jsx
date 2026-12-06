import React from 'react';
import {
  Ticket,
  CheckCircle2,
  Clock,
  XCircle,
  PlayCircle,
  RefreshCw,
  Radio,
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
 * Secondary Travel Operations Panel: Booking History, Cancellation & Refund Status,
 * and Live Telemetry triggers.
 */
export default function BookingTrackerPanel({
  bookings = [],
  isLoading,
  onRefresh,
  onCancelBooking,
  onAdvanceStatus,
  onTrackLive,
}) {
  return (
    <div className="p-5 sm:p-6 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] space-y-5 font-atelier-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#CDB58F]/[0.16]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.25] flex items-center justify-center">
            <Ticket className="w-4 h-4 text-[#CDB58F]" />
          </div>
          <div>
            <h3 className="font-atelier text-2xl font-normal text-[#F4F3ED]">
              Booking History &amp; <span className="italic text-[#CDB58F]">Ledger</span>
            </h3>
            <p className="text-xs text-[#9BA99F]">
              Monitor active reservations, live rail telemetry, cancellations, and refund states.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="px-3.5 py-1.5 rounded-sm bg-[#151F18] hover:border-[#CDB58F]/50 border border-[#CDB58F]/[0.25] text-[11px] font-mono uppercase tracking-[0.14em] text-[#CDB58F] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync</span>
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 rounded-sm bg-[#151F18] animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="p-8 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.14] text-center space-y-1.5">
          <p className="font-atelier text-xl text-[#F4F3ED]">
            No Active Reservations
          </p>
          <p className="text-xs text-[#9BA99F]">
            Select any corridor above and open Fare Configuration to reserve an itinerary.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#CDB58F]/[0.14] border-y border-[#CDB58F]/[0.16]">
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
                      <span className="text-[10.5px] font-mono tabular-nums font-semibold text-[#CDB58F]">
                        {bk.booking_reference || bk.pnr || `#${bk.id}`}
                      </span>
                      <AtelierStatusDot tone={tone} label={status} />
                      {bk.isLocalPreview && (
                        <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#9BA99F]">
                          Itinerary Pass
                        </span>
                      )}
                    </div>

                    <h4 className="font-atelier text-lg text-[#F4F3ED]">
                      {bk.route_name || `${bk.source_station_code || 'ORG'} → ${bk.destination_station_code || 'DST'}`}
                    </h4>
                    <p className="text-[11px] font-mono tabular-nums text-[#9BA99F] mt-0.5">
                      Service {bk.train_number || 'MULTI'} &bull; Class {bk.travel_class || '3A'} &bull; Date {String(bk.journey_date || bk.booking_date || '').slice(0, 10)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-atelier text-xl text-[#CDB58F] tabular-nums block">
                      ₹{Number(bk.ticket_fare || 0).toLocaleString('en-IN')}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wider ${
                        isCancelled ? 'text-[#CDB58F]' : 'text-[#9BA99F]'
                      }`}
                    >
                      {paymentStatus}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#9BA99F]">
                    {status === 'Confirmed' && <CheckCircle2 className="w-3.5 h-3.5 text-[#47765B]" />}
                    {status === 'Pending' && <Clock className="w-3.5 h-3.5 text-[#CDB58F]" />}
                    {status === 'In Progress' && <PlayCircle className="w-3.5 h-3.5 text-[#CDB58F]" />}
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
                        className="px-2.5 py-1 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.25] text-[10.5px] font-mono uppercase tracking-wider text-[#CDB58F] inline-flex items-center gap-1 cursor-pointer"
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
                        className="px-2.5 py-1 rounded-sm border border-[#CDB58F]/[0.2] text-[10.5px] font-mono uppercase tracking-wider text-[#9BA99F] hover:text-[#F4F3ED] cursor-pointer"
                      >
                        {status === 'Confirmed' ? 'Start Trip' : 'Mark Completed'}
                      </button>
                    )}

                    {!isCancelled && !isCompleted && onCancelBooking && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(bk.id)}
                        className="px-2.5 py-1 rounded-sm border border-red-500/40 text-red-300 hover:bg-[#1B1212] text-[10px] uppercase tracking-[0.16em] cursor-pointer"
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
