import React from 'react';
import { Receipt, Users, ArrowRight, Armchair } from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { TRANSPORT_MODES } from '../../data/routeExplorerData';

const SEAT_PREFERENCES = ['No Preference', 'Window / Lower', 'Aisle / Upper', 'Side Lower'];

/**
 * Compact Selected Journey & Fare Configuration Ledger
 * Styled in Aveora's Cosmic Obsidian (#0B111A / #060A10) & Champagne Gold (#C7AD85).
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
    <aside
      aria-label="Selected Journey and Fare Configuration"
      className="p-5 rounded-lg bg-[#0B111A] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-4 font-sans"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-[#060A10] border border-[#C7AD85]/35 flex items-center justify-center shrink-0 mt-0.5">
            <Receipt className="w-4 h-4 text-[#C7AD85]" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
              Fare Configuration
            </span>
            <h3 className="font-atelier text-xl font-normal text-white truncate">
              {route.name}
            </h3>
            <p className="text-[11px] font-mono text-[#858D99]">
              {route.origin.code} &rarr; {route.destination.code}
              {isRailRoute && quota ? ` • Quota: ${quota}` : ''}
            </p>
          </div>
        </div>

        {/* Passenger Count Control */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#060A10] border border-white/[0.12] shrink-0">
          <Users className="w-3.5 h-3.5 text-[#C7AD85]" />
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.max(1, paxCount - 1))}
            disabled={paxCount <= 1}
            className="w-5 h-5 rounded hover:bg-[#131C2A] text-xs text-white disabled:opacity-30 cursor-pointer"
            aria-label="Decrease passengers"
          >
            -
          </button>
          <span className="text-xs font-mono tabular-nums font-semibold text-white w-4 text-center">
            {paxCount}
          </span>
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.min(9, paxCount + 1))}
            disabled={paxCount >= 9}
            className="w-5 h-5 rounded hover:bg-[#131C2A] text-xs text-white disabled:opacity-30 cursor-pointer"
            aria-label="Increase passengers"
          >
            +
          </button>
        </div>
      </div>

      {/* Selected Class & Seat Preference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99] mb-1.5">
            Selected Class
          </span>
          <div className="flex flex-wrap gap-1.5">
            {classOptions.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => onChangeClass?.(cls)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                  activeClass === cls
                    ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                    : 'bg-[#060A10] border-white/[0.12] text-[#B8BEC7] hover:text-white'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        {onChangeSeatPreference && (
          <div>
            <label
              htmlFor="fare-seat-pref"
              className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99] mb-1.5"
            >
              <Armchair className="w-3 h-3 text-[#C7AD85]" />
              <span>Seat / Berth</span>
            </label>
            <select
              id="fare-seat-pref"
              value={seatPreference}
              onChange={(e) => onChangeSeatPreference(e.target.value)}
              className="w-full h-9 px-3 rounded-md bg-[#060A10] border border-white/[0.12] focus:border-[#C7AD85] focus:outline-none text-xs text-[#F5F3EF] cursor-pointer"
            >
              {SEAT_PREFERENCES.map((pref) => (
                <option key={pref} value={pref} className="bg-[#0B111A]">
                  {pref}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Individual Leg Fares & Applicable Fees */}
      <div className="space-y-2 pt-3 border-t border-white/[0.08] text-xs">
        {breakdown.legItems.map((item) => {
          const modeMeta = TRANSPORT_MODES[item.mode] || TRANSPORT_MODES.rail;
          return (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <span className="text-[#F5F3EF] truncate">
                {item.label}{' '}
                <span className="text-[10.5px] font-mono text-[#858D99]">({modeMeta.label})</span>
              </span>
              <span className="font-mono tabular-nums text-[#F5F3EF] shrink-0">
                ₹{item.amount.toLocaleString('en-IN')}
              </span>
            </div>
          );
        })}

        <div className="flex items-center justify-between text-[#858D99] pt-2 border-t border-white/[0.06] text-[11px]">
          <span>Platform &amp; Gateway Fee (2.5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.serviceFee.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center justify-between text-[#858D99] text-[11px]">
          <span>GST &amp; Transit Levy (5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.taxes.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Total Fare & Continue */}
      <div className="pt-3.5 border-t border-white/[0.12] flex items-center justify-between gap-3">
        <div>
          <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99]">
            Total Fare ({paxCount} {paxCount === 1 ? 'Traveller' : 'Travellers'})
          </span>
          <span className="font-atelier text-2xl font-normal text-[#C7AD85] tabular-nums">
            ₹{breakdown.grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {onProceedToBook && (
          <button
            type="button"
            onClick={() => onProceedToBook(breakdown)}
            className="px-4 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-sans font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>Book Journey</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </aside>
  );
}
