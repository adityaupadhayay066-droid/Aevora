import React from 'react';
import { Receipt, Users, ArrowRight } from 'lucide-react';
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
    <div className="p-4 sm:p-5 rounded-[2px] bg-[#111A14]/85 backdrop-blur-md border border-[#C4A77D]/18 space-y-4 font-atelier-sans">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C4A77D]/14">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[2px] bg-[#142219] border border-[#C4A77D]/25 flex items-center justify-center">
            <Receipt className="w-3.5 h-3.5 text-[#C4A77D]" />
          </div>
          <div>
            <h4 className="text-[10.5px] uppercase tracking-[0.2em] text-[#F1F3ED] font-medium">
              Fare Ledger
            </h4>
            <p className="text-[10px] font-mono text-[#8E9B90]">
              Telescopic + Multi-Leg
            </p>
          </div>
        </div>

        {/* Passenger Counter */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/20">
          <Users className="w-3 h-3 text-[#91B39A]" />
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.max(1, passengers - 1))}
            className="w-5 h-5 rounded-[2px] hover:bg-[#142219] text-xs text-[#F1F3ED] cursor-pointer"
            aria-label="Decrease passengers"
          >
            -
          </button>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#F1F3ED] w-4 text-center">
            {passengers}
          </span>
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.min(6, passengers + 1))}
            className="w-5 h-5 rounded-[2px] hover:bg-[#142219] text-xs text-[#F1F3ED] cursor-pointer"
            aria-label="Increase passengers"
          >
            +
          </button>
        </div>
      </div>

      {/* Class / Tier Selector */}
      <div>
        <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5">
          Cabin / Seat Class
        </span>
        <div className="flex flex-wrap gap-1.5">
          {classOptions.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => onChangeClass?.(cls)}
              className={`px-2.5 py-1 rounded-[2px] text-[10.5px] font-mono border transition-colors cursor-pointer ${
                activeClass === cls
                  ? 'bg-[#142219] border-[#C4A77D] text-[#F1F3ED]'
                  : 'bg-transparent border-[#C4A77D]/16 text-[#8E9B90] hover:text-[#F1F3ED]'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {/* Per-Leg Breakdown */}
      <div className="space-y-2 pt-2.5 border-t border-[#C4A77D]/14 text-xs">
        {breakdown.legItems.map((item) => {
          const modeMeta = TRANSPORT_MODES[item.mode] || TRANSPORT_MODES.rail;
          return (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[#F1F3ED] block truncate">
                  {item.label}{' '}
                  <span className="text-[10px] font-mono text-[#8E9B90]">({modeMeta.label})</span>
                </span>
              </div>
              <span className="font-mono tabular-nums text-[#D4DDD6] shrink-0">
                ₹{item.amount.toLocaleString('en-IN')}
              </span>
            </div>
          );
        })}

        <div className="flex items-center justify-between text-[#8E9B90] pt-2 border-t border-[#C4A77D]/10 text-[11px]">
          <span>Platform & Gateway Fee (2.5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.serviceFee.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center justify-between text-[#8E9B90] text-[11px]">
          <span>GST & Transit Levy (5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.taxes.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Grand Total */}
      <div className="pt-3 border-t border-[#C4A77D]/25 flex items-center justify-between gap-3">
        <div>
          <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90]">
            Total ({passengers} {passengers === 1 ? 'Patron' : 'Patrons'})
          </span>
          <span className="font-atelier text-2xl font-normal text-[#C4A77D] tabular-nums">
            ₹{breakdown.grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {onProceedToBook && (
          <button
            type="button"
            onClick={() => onProceedToBook(breakdown)}
            className="px-4 py-2.5 rounded-[2px] bg-[#C4A77D] hover:bg-[#d3b992] text-[#0B100D] text-[10.5px] font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Reserve</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
