import React from 'react';
import { Receipt, Users, Sparkles } from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { TRANSPORT_MODES } from '../../data/routeExplorerData';

/**
 * Interactive Fare Calculator Card breaking down base leg fares,
 * class tiers, service fees, taxes, and per-passenger/total costs.
 */
export default function FareBreakdownCard({
  route,
  travelClass,
  onChangeClass,
  passengers = 1,
  onChangePassengers,
  onProceedToBook,
}) {
  if (!route) return null;

  const classOptions = route.availableClasses?.length ? route.availableClasses : ['3A', '2A', '1A', 'SL'];
  const activeClass = classOptions.includes(travelClass) ? travelClass : classOptions[0];
  const breakdown = calculateFareBreakdown(route, {
    travelClass: activeClass,
    passengers,
  });

  if (!breakdown) return null;

  return (
    <div className="p-5 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#17221A] border border-[#C4A77D]/30 flex items-center justify-center">
            <Receipt className="w-4 h-4 text-[#C4A77D]" />
          </div>
          <div>
            <h4 className="font-display text-sm font-bold text-[#F1F3ED]">
              Fare Calculator
            </h4>
            <p className="text-[10.5px] font-mono text-[#8F9E93]">
              Telescopic + Multi-Leg Breakdown
            </p>
          </div>
        </div>

        {/* Passenger Counter */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0B100D] border border-white/10">
          <Users className="w-3.5 h-3.5 text-[#91B39A]" />
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.max(1, passengers - 1))}
            className="w-5 h-5 rounded bg-white/5 hover:bg-white/15 text-xs text-white cursor-pointer"
            aria-label="Decrease passengers"
          >
            -
          </button>
          <span className="text-xs font-mono font-semibold text-[#F1F3ED] w-4 text-center">
            {passengers}
          </span>
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.min(6, passengers + 1))}
            className="w-5 h-5 rounded bg-white/5 hover:bg-white/15 text-xs text-white cursor-pointer"
            aria-label="Increase passengers"
          >
            +
          </button>
        </div>
      </div>

      {/* Class / Tier Selector */}
      <div>
        <span className="block text-[10px] font-mono uppercase tracking-wider text-[#8F9E93] mb-1.5">
          Cabin / Seat Class
        </span>
        <div className="flex flex-wrap gap-1.5">
          {classOptions.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => onChangeClass?.(cls)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                activeClass === cls
                  ? 'bg-[#315B40] border-[#C4A77D]/60 text-[#F1F3ED] font-semibold'
                  : 'bg-[#0B100D]/70 border-white/10 text-[#A6B1A7] hover:text-white'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {/* Per-Leg Breakdown */}
      <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
        {breakdown.legItems.map((item) => {
          const modeMeta = TRANSPORT_MODES[item.mode] || TRANSPORT_MODES.rail;
          return (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[#F1F3ED] font-medium block truncate">
                  {item.label} <span className="text-[10px] font-mono text-[#8F9E93]">({modeMeta.label})</span>
                </span>
              </div>
              <span className="font-mono text-[#D4DDD6] shrink-0">
                ₹{item.amount.toLocaleString('en-IN')}
              </span>
            </div>
          );
        })}

        <div className="flex items-center justify-between text-[#8F9E93] pt-2 border-t border-white/5">
          <span>Platform & Gateway Reservation Fee (2.5%)</span>
          <span className="font-mono">₹{breakdown.serviceFee.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center justify-between text-[#8F9E93]">
          <span>GST & Transit Levy (5%)</span>
          <span className="font-mono">₹{breakdown.taxes.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Grand Total */}
      <div className="pt-3 border-t border-[#C4A77D]/25 flex items-center justify-between">
        <div>
          <span className="block text-[10px] font-mono uppercase text-[#8F9E93]">
            Total ({passengers} {passengers === 1 ? 'Traveller' : 'Travellers'})
          </span>
          <span className="text-lg font-display font-bold text-[#C4A77D]">
            ₹{breakdown.grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {onProceedToBook && (
          <button
            type="button"
            onClick={() => onProceedToBook(breakdown)}
            className="px-4 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-[#F1F3ED] text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-lg cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>Create Booking</span>
          </button>
        )}
      </div>
    </div>
  );
}
