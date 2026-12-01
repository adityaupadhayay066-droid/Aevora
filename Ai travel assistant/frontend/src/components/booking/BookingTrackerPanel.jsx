import React from 'react';
import {
  Ticket, CheckCircle2, Clock, XCircle, PlayCircle,
  RefreshCw, Radio
} from 'lucide-react';

const STATUS_BADGES = {
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  Confirmed: 'bg-[#315B40]/40 text-[#91B39A] border-[#91B39A]/40',
  'In Progress': 'bg-[#C4A77D]/20 text-[#C4A77D] border-[#C4A77D]/50',
  Completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  Cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
};

/**
 * Booking Lifecycle Tracker showing active/historical reservations,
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
    <div className="p-5 sm:p-6 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#17221A] border border-[#C4A77D]/30 flex items-center justify-center">
            <Ticket className="w-4 h-4 text-[#C4A77D]" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#F1F3ED]">
              Booking Lifecycle Tracker
            </h3>
            <p className="text-xs text-[#8F9E93]">
              Monitor pending, confirmed, active in-transit, completed, and cancelled trips.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#D4DDD6] flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync</span>
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#0B100D]/70 border border-white/10 text-center">
          <p className="text-xs font-medium text-[#D4DDD6] mb-1">
            No active bookings yet
          </p>
          <p className="text-[11px] text-[#8F9E93]">
            Select any multi-modal route above and click "Book / Configure" to create a reservation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((bk) => {
            const status = bk.booking_status || 'Confirmed';
            const badgeStyle = STATUS_BADGES[status] || STATUS_BADGES.Confirmed;
            const isCancelled = status === 'Cancelled';
            const isCompleted = status === 'Completed';

            return (
              <div
                key={bk.id}
                className="p-4 rounded-xl bg-[#0B100D]/80 border border-white/10 hover:border-[#C4A77D]/30 transition-colors space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10.5px] font-mono font-bold text-[#C4A77D]">
                        {bk.booking_reference || bk.pnr || `#${bk.id}`}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-mono ${badgeStyle}`}>
                        {status}
                      </span>
                      {bk.isLocalPreview && (
                        <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[9.5px] font-mono text-[#8F9E93]">
                          Itinerary Pass
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-semibold text-[#F1F3ED]">
                      {bk.route_name || `${bk.source_station_code || 'ORG'} → ${bk.destination_station_code || 'DST'}`}
                    </h4>
                    <p className="text-[11px] font-mono text-[#8F9E93] mt-0.5">
                      Service {bk.train_number || 'MULTI'} • Class {bk.travel_class || '3A'} • Date {String(bk.journey_date || bk.booking_date || '').slice(0, 10)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="block text-sm font-mono font-bold text-[#C4A77D]">
                      ₹{Number(bk.ticket_fare || 0).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-mono text-[#91B39A]">
                      {bk.payment_status || 'Paid'}
                    </span>
                  </div>
                </div>

                {/* Actions Row */}
                <div className="pt-2.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#8F9E93]">
                    {status === 'Confirmed' && <CheckCircle2 className="w-3.5 h-3.5 text-[#91B39A]" />}
                    {status === 'Pending' && <Clock className="w-3.5 h-3.5 text-amber-300" />}
                    {status === 'In Progress' && <PlayCircle className="w-3.5 h-3.5 text-[#C4A77D]" />}
                    {status === 'Cancelled' && <XCircle className="w-3.5 h-3.5 text-rose-400" />}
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
                        className="px-2.5 py-1 rounded-lg bg-[#17221A] hover:bg-[#315B40]/40 border border-[#C4A77D]/30 text-[11px] text-[#C4A77D] flex items-center gap-1 cursor-pointer"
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
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-[#D4DDD6] cursor-pointer"
                      >
                        {status === 'Confirmed' ? 'Start Trip' : 'Mark Completed'}
                      </button>
                    )}

                    {!isCancelled && !isCompleted && onCancelBooking && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(bk.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-[11px] text-rose-300 cursor-pointer"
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
