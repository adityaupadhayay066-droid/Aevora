import React from 'react';
import { Receipt, Users, ArrowRight, Armchair } from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { TRANSPORT_MODES } from '../../data/routeExplorerData';

const SEAT_PREFERENCES = ['No Preference', 'Window / Lower', 'Aisle / Upper', 'Side Lower'];

/**
 * Compact Selected Journey & Fare Configuration Ledger.
 * Updates totals dynamically when travel class, passengers, or seat preferences change.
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
      className="p-5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] space-y-4 font-atelier-sans"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#CDB58F]/[0.16]">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.25] flex items-center justify-center shrink-0 mt-0.5">
            <Receipt className="w-4 h-4 text-[#CDB58F]" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#CDB58F] block">
              Fare Configuration
            </span>
            <h3 className="font-atelier text-xl font-normal text-[#F4F3ED] truncate">
              {route.name}
            </h3>
            <p className="text-[11px] font-mono text-[#9BA99F]">
              {route.origin.code} &rarr; {route.destination.code}
              {isRailRoute && quota ? ` • Quota: ${quota}` : ''}
            </p>
          </div>
        </div>

        {/* Passenger Count Control */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.22] shrink-0">
          <Users className="w-3.5 h-3.5 text-[#47765B]" />
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.max(1, paxCount - 1))}
            disabled={paxCount <= 1}
            className="w-5 h-5 rounded-sm hover:bg-[#151F18] text-xs text-[#F4F3ED] disabled:opacity-30 cursor-pointer"
            aria-label="Decrease passengers"
          >
            -
          </button>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#F4F3ED] w-4 text-center">
            {paxCount}
          </span>
          <button
            type="button"
            onClick={() => onChangePassengers?.(Math.min(9, paxCount + 1))}
            disabled={paxCount >= 9}
            className="w-5 h-5 rounded-sm hover:bg-[#151F18] text-xs text-[#F4F3ED] disabled:opacity-30 cursor-pointer"
            aria-label="Increase passengers"
          >
            +
          </button>
        </div>
      </div>

      {/* Selected Class & Seat Preference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#9BA99F] mb-1.5">
            Selected Class
          </span>
          <div className="flex flex-wrap gap-1.5">
            {classOptions.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => onChangeClass?.(cls)}
                className={`px-2.5 py-1.5 rounded-sm text-[11px] font-mono border transition-colors cursor-pointer ${
                  activeClass === cls
                    ? 'bg-[#47765B]/40 border-[#CDB58F] text-[#F4F3ED]'
                    : 'bg-[#151F18] border-[#CDB58F]/[0.18] text-[#9BA99F] hover:text-[#F4F3ED]'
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
              className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#9BA99F] mb-1.5"
            >
              <Armchair className="w-3 h-3 text-[#CDB58F]" />
              <span>Seat / Berth</span>
            </label>
            <select
              id="fare-seat-pref"
              value={seatPreference}
              onChange={(e) => onChangeSeatPreference(e.target.value)}
              className="w-full h-9 px-3 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.22] focus:border-[#CDB58F] focus:outline-none text-xs text-[#F4F3ED] cursor-pointer"
            >
              {SEAT_PREFERENCES.map((pref) => (
                <option key={pref} value={pref} className="bg-[#0B100D]">
                  {pref}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Individual Leg Fares & Applicable Fees */}
      <div className="space-y-2 pt-3 border-t border-[#CDB58F]/[0.14] text-xs">
        {breakdown.legItems.map((item) => {
          const modeMeta = TRANSPORT_MODES[item.mode] || TRANSPORT_MODES.rail;
          return (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <span className="text-[#F4F3ED] truncate">
                {item.label}{' '}
                <span className="text-[10.5px] font-mono text-[#9BA99F]">({modeMeta.label})</span>
              </span>
              <span className="font-mono tabular-nums text-[#F4F3ED] shrink-0">
                ₹{item.amount.toLocaleString('en-IN')}
              </span>
            </div>
          );
        })}

        <div className="flex items-center justify-between text-[#9BA99F] pt-2 border-t border-[#CDB58F]/[0.12] text-[11px]">
          <span>Platform &amp; Gateway Fee (2.5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.serviceFee.toLocaleString('en-IN')}</span>
        </div>
        <div className="flex items-center justify-between text-[#9BA99F] text-[11px]">
          <span>GST &amp; Transit Levy (5%)</span>
          <span className="font-mono tabular-nums">₹{breakdown.taxes.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Total Fare & Continue */}
      <div className="pt-3.5 border-t border-[#CDB58F]/[0.22] flex items-center justify-between gap-3">
        <div>
          <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#9BA99F]">
            Total Fare ({paxCount} {paxCount === 1 ? 'Traveller' : 'Travellers'})
          </span>
          <span className="font-atelier text-2xl font-normal text-[#CDB58F] tabular-nums">
            ₹{breakdown.grandTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {onProceedToBook && (
          <button
            type="button"
            onClick={() => onProceedToBook(breakdown)}
            className="px-4 py-2.5 rounded-sm bg-[#CDB58F] hover:bg-[#d7c29f] text-[#0B100D] text-[11px] font-sans font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>Book Journey</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </aside>
  );
}
