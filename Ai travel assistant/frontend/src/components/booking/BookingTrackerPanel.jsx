import React from 'react';
import {
  Ticket, CheckCircle2, Clock, XCircle, PlayCircle,
  RefreshCw, Radio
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
 * Architectural Booking Lifecycle Tracker showing active/historical reservations,
 * status progression, live tracking shortcut, and cancellation controls.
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
    <div className="p-5 sm:p-6 rounded-[2px] bg-[#0E1511]/95 backdrop-blur-md border border-[#C4A77D]/25 space-y-5 font-atelier-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#C4A77D]/16">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[2px] bg-[#142219] border border-[#C4A77D]/25 flex items-center justify-center">
            <Ticket className="w-4 h-4 text-[#C4A77D]" />
          </div>
          <div>
            <h3 className="font-atelier text-2xl font-light text-[#F1F3ED]">
              Reservation <span className="italic text-[#C4A77D]">Ledger</span>
            </h3>
            <p className="text-xs text-[#8E9B90]">
              Monitor pending, confirmed, in-transit, completed, and cancelled reservations.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="atelier-btn-brass px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync</span>
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 rounded-[2px] bg-[#142219]/60 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="p-8 rounded-[2px] bg-[#111A14]/75 border border-[#C4A77D]/14 text-center space-y-1.5">
          <p className="font-atelier text-xl text-[#F1F3ED]">
            No Active Reservations
          </p>
          <p className="text-xs text-[#8E9B90]">
            Select any corridor and open Fare & Book to reserve an itinerary.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#C4A77D]/14 border-y border-[#C4A77D]/16">
          {bookings.map((bk) => {
            const status = bk.booking_status || 'Confirmed';
            const tone = STATUS_TONES[status] || 'live';
            const isCancelled = status === 'Cancelled';
            const isCompleted = status === 'Completed';

            return (
              <div key={bk.id} className="py-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-3 mb-1">
                      <span className="text-[10.5px] font-mono tabular-nums font-semibold text-[#C4A77D]">
                        {bk.booking_reference || bk.pnr || `#${bk.id}`}
                      </span>
                      <AtelierStatusDot tone={tone} label={status} />
                      {bk.isLocalPreview && (
                        <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#8E9B90]">
                          Itinerary Pass
                        </span>
                      )}
                    </div>

                    <h4 className="font-atelier text-lg text-[#F1F3ED]">
                      {bk.route_name || `${bk.source_station_code || 'ORG'} → ${bk.destination_station_code || 'DST'}`}
                    </h4>
                    <p className="text-[11px] font-mono tabular-nums text-[#8E9B90] mt-0.5">
                      Service {bk.train_number || 'MULTI'} • Class {bk.travel_class || '3A'} • Date {String(bk.journey_date || bk.booking_date || '').slice(0, 10)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-atelier text-xl text-[#C4A77D] tabular-nums block">
                      ₹{Number(bk.ticket_fare || 0).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#91B39A]">
                      {bk.payment_status || 'Paid'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#8E9B90]">
                    {status === 'Confirmed' && <CheckCircle2 className="w-3.5 h-3.5 text-[#91B39A]" />}
                    {status === 'Pending' && <Clock className="w-3.5 h-3.5 text-[#C4A77D]" />}
                    {status === 'In Progress' && <PlayCircle className="w-3.5 h-3.5 text-[#C4A77D]" />}
                    {status === 'Cancelled' && <XCircle className="w-3.5 h-3.5 text-[#C98B8B]" />}
                    <span>
                      {Array.isArray(bk.passengers) && bk.passengers.length > 0
                        ? `${bk.passengers.length} Patron(s)`
                        : 'Verified Ticket'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onTrackLive && bk.train_number && bk.train_number !== 'MULTI' && !isCancelled && (
                      <button
                        type="button"
                        onClick={() => onTrackLive(bk.train_number)}
                        className="atelier-btn-brass px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer"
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
                        className="atelier-btn-ghost px-2.5 py-1 cursor-pointer"
                      >
                        {status === 'Confirmed' ? 'Start Trip' : 'Mark Completed'}
                      </button>
                    )}

                    {!isCancelled && !isCompleted && onCancelBooking && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(bk.id)}
                        className="px-2.5 py-1 rounded-[2px] border border-[#9E5A5A]/45 text-[#C98B8B] hover:bg-[#1B1212] text-[10px] uppercase tracking-[0.16em] cursor-pointer"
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
