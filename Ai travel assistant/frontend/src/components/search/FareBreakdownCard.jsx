import React from 'react';
import { Receipt, Users, ArrowRight, Armchair } from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { TRANSPORT_MODES } from '../../data/routeExplorerData';

const SEAT_PREFERENCES = ['No Preference', 'Window / Lower', 'Aisle / Upper', 'Side Lower'];

/**
 * Step 7 — Booking Configuration & Fare Ledger
 * Displayed only after a route is selected; updates automatically when
 * travel class, passenger count, or seat preferences change.
 */
export default function FareBreakdownCard({
  route,
  travelClass,
  onChangeClass,
  passengers = 1,
  onChangePassengers,
  seatPreference = 'No Preference',
  onChangeSeatPreference,
  quota,
  onProceedToBook,
}) {
  if (!route) return null;

  const classOptions = route.availableClasses?.length ? route.availableClasses : ['3A', '2A', '1A', 'SL'];
  const activeClass = classOptions.includes(travelClass) ? travelClass : classOptions[0];
  const paxCount = Math.min(9, Math.max(1, Number(passengers) || 1));

  const breakdown = calculateFareBreakdown(route, {
    travelClass: activeClass,
    passengers: paxCount,
  });

  if (!breakdown) return null;

  const isRailRoute = route.legs?.some((l) => l.mode === 'rail');

  return (
    <div className="p-5 rounded-2xl bg-[#111A14]/90 backdrop-blur-md border border-[#C4A77D]/25 space-y-4 font-atelier-sans shadow-xl">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#C4A77D]/15">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#142219] border border-[#C4A77D]/30 flex items-center justify-center">
            <Receipt className="w-4 h-4 text-[#C4A77D]" />
          </div>
          <div>
            <span className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D] block">
              Step 7 &bull; Booking Configuration
            </span>
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F1F3ED]">
              Fare Ledger &bull; {route.origin.code} → {route.destination.code}
            </h4>
          </div>
        </div>

        {/* Passenger Counter */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B100D] border border-[#C4A77D]/25">
          <Users className="w-3.5 h-3.5 text-[#91B39A]" />
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.max(1, paxCount - 1))}
            disabled={paxCount <= 1}
            className="w-5 h-5 rounded hover:bg-[#142219] text-xs text-[#F1F3ED] disabled:opacity-30 cursor-pointer"
            aria-label="Decrease passengers"
          >
            -
          </button>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#F1F3ED] w-4 text-center">
            {paxCount}
          </span>
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.min(9, paxCount + 1))}
            disabled={paxCount >= 9}
            className="w-5 h-5 rounded hover:bg-[#142219] text-xs text-[#F1F3ED] disabled:opacity-30 cursor-pointer"
            aria-label="Increase passengers"
          >
            +
          </button>
        </div>
      </div>

      {/* Travel Class Selector */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#8E9B90]">
            Travel Class
          </span>
          {isRailRoute && quota && (
            <span className="text-[10px] font-mono text-[#91B39A]">
              Quota: {quota}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {classOptions.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => onChangeClass?.(cls)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                activeClass === cls
                  ? 'bg-[#315B40]/60 border-[#C4A77D] text-[#F1F3ED]'
                  : 'bg-[#0B100D]/60 border-white/10 text-[#8E9B90] hover:text-[#F1F3ED]'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {/* Seat / Berth Selection */}
      {onChangeSeatPreference && (
        <div>
          <label
            htmlFor="fare-seat-pref"
            className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#8E9B90] mb-1.5"
          >
            <Armchair className="w-3 h-3 text-[#C4A77D]" />
            <span>Seat / Berth Preference</span>
          </label>
          <select
            id="fare-seat-pref"
            value={seatPreference}
            onChange={(e) => onChangeSeatPreference(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#0B100D] border border-white/15 focus:border-[#C4A77D] focus:outline-none text-xs text-[#F1F3ED] cursor-pointer"
          >
            {SEAT_PREFERENCES.map((pref) => (
              <option key={pref} value={pref} className="bg-[#0B100D]">
                {pref}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Per-Leg Breakdown & Additional Charges */}
      <div className="space-y-2 pt-3 border-t border-[#C4A77D]/15 text-xs">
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
          <span>Base Fare Subtotal ({paxCount}x)</span>
          <span className="font-mono tabular-nums">₹{breakdown.baseTotal.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center justify-between text-[#8E9B90] text-[11px]">
          <span>Platform & Gateway Fee (2.5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.serviceFee.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center justify-between text-[#8E9B90] text-[11px]">
          <span>GST & Transit Levy (5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.taxes.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Grand Total */}
      <div className="pt-3.5 border-t border-[#C4A77D]/25 flex items-center justify-between gap-3">
        <div>
          <span className="block text-[9.5px] uppercase tracking-[0.2em] text-[#8E9B90]">
            Total Amount ({paxCount} {paxCount === 1 ? 'Traveller' : 'Travellers'})
          </span>
          <span className="font-atelier text-2xl font-normal text-[#C4A77D] tabular-nums">
            ₹{breakdown.grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {onProceedToBook && (
          <button
            type="button"
            onClick={() => onProceedToBook(breakdown)}
            className="px-4 py-2.5 rounded-xl bg-[#C4A77D] hover:bg-[#d3b992] text-[#0B100D] text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>Passenger Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
