import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  X,
  Users,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  Receipt,
} from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const STEPS = [
  { id: 1, label: 'Passenger Details' },
  { id: 2, label: 'Journey Review' },
  { id: 3, label: 'Fare Summary' },
  { id: 4, label: 'Confirmation' },
];

/**
 * 4-Step Sequential Booking Flow:
 * 1. Passenger Details -> 2. Journey Review -> 3. Fare Summary -> 4. Confirmation
 */
export default function BookingModal({
  isOpen,
  onClose,
  route,
  journeyDate,
  defaultClass = '3A',
  defaultPassengers = 1,
  defaultSeatPreference = 'No Preference',
  quota,
  concession,
  isSubmitting,
  error,
  onSubmitBooking,
  onBookingCompleted,
}) {
  const [step, setStep] = useState(1);
  const [travelClass, setTravelClass] = useState(defaultClass);
  const [passengerList, setPassengerList] = useState(() =>
    Array.from({ length: Math.max(1, defaultPassengers) }, (_, i) => ({
      name: '',
      age: 28,
      gender: 'Other',
      berth_preference: defaultSeatPreference || 'No Preference',
      id: i,
    }))
  );
  const [localError, setLocalError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const modalRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setLocalError('');
      setConfirmation(null);
      const classOptions = route?.availableClasses?.length ? route.availableClasses : ['3A'];
      setTravelClass(classOptions.includes(defaultClass) ? defaultClass : classOptions[0]);
      setPassengerList(
        Array.from({ length: Math.min(9, Math.max(1, Number(defaultPassengers) || 1)) }, (_, i) => ({
          name: '',
          age: 28,
          gender: 'Other',
          berth_preference: defaultSeatPreference || 'No Preference',
          id: i,
        }))
      );
    }
  }, [isOpen, route?.id, defaultClass, defaultPassengers, defaultSeatPreference]);

  useEffect(() => {
    if (!isOpen || reducedMotion || !modalRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(modalRef.current, {
        y: 14,
        opacity: 0,
        duration: 0.35,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, modalRef);
    return () => ctx.revert();
  }, [isOpen, reducedMotion]);

  if (!isOpen || !route) return null;

  const classOptions = route.availableClasses?.length ? route.availableClasses : ['3A', '2A', '1A', 'SL'];
  const fareSummary = calculateFareBreakdown(route, {
    travelClass,
    passengers: passengerList.length,
  });

  const updatePassenger = (idx, field, val) => {
    setLocalError('');
    setPassengerList((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: val } : p))
    );
  };

  const handleContinueFromPassengers = (e) => {
    e.preventDefault();
    setLocalError('');
    for (let i = 0; i < passengerList.length; i += 1) {
      const p = passengerList[i];
      if (!p.name || p.name.trim().length < 2) {
        setLocalError(`Enter a valid full name for Traveller ${i + 1}.`);
        return;
      }
      const ageNum = Number(p.age);
      if (!Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
        setLocalError(`Enter a valid age (1–120) for Traveller ${i + 1}.`);
        return;
      }
    }
    setStep(2);
  };

  const handleConfirmSubmit = async () => {
    setLocalError('');
    const res = await onSubmitBooking?.({
      route,
      travelClass,
      journeyDate,
      passengers: passengerList,
      fareSummary,
      quota,
      concession,
    });
    if (res?.success) {
      setConfirmation(res);
      setStep(4);
      onBookingCompleted?.(res);
    }
  };

  const displayError = localError || error;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm font-atelier-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Booking Checkout"
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.28] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header + 4-Step Indicator */}
        <div className="px-6 py-4 bg-[#111913] border-b border-[#CDB58F]/[0.18] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#CDB58F] block">
                Aveora Reservation Desk
              </span>
              <h3 className="font-atelier text-2xl font-normal text-[#F4F3ED] mt-0.5">
                {route.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close booking modal"
              className="p-2 rounded-sm border border-[#CDB58F]/[0.2] text-[#9BA99F] hover:text-[#F4F3ED] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2" aria-label="Booking progress">
            {STEPS.map((s) => {
              const isCurrent = step === s.id;
              const isDone = step > s.id || (s.id === 4 && confirmation);
              return (
                <div
                  key={s.id}
                  className={`pb-1.5 border-b-2 transition-colors ${
                    isCurrent
                      ? 'border-[#CDB58F] text-[#F4F3ED]'
                      : isDone
                      ? 'border-[#47765B] text-[#9BA99F]'
                      : 'border-[#CDB58F]/[0.15] text-[#9BA99F]/60'
                  }`}
                >
                  <span className="text-[9.5px] font-mono uppercase tracking-wider block truncate">
                    0{s.id}. {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {displayError && step !== 4 && (
            <div
              role="alert"
              className="p-3 rounded-sm bg-[#1B1212] border border-red-500/40 text-xs text-red-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{displayError}</span>
            </div>
          )}

          {/* STEP 1: Passenger Details */}
          {step === 1 && (
            <form onSubmit={handleContinueFromPassengers} noValidate className="space-y-4">
              <div className="p-3.5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-mono tabular-nums flex items-center gap-3">
                  <span className="text-[#CDB58F]">
                    {route.origin.code} &rarr; {route.destination.code}
                  </span>
                  <span className="text-[#9BA99F] inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {journeyDate}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {classOptions.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setTravelClass(cls)}
                      className={`px-2 py-0.5 rounded-sm text-[10.5px] font-mono border cursor-pointer ${
                        travelClass === cls
                          ? 'bg-[#47765B]/45 border-[#CDB58F] text-[#F4F3ED]'
                          : 'bg-[#0B100D] border-[#CDB58F]/[0.18] text-[#9BA99F]'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F4F3ED] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#CDB58F]" />
                    Traveller Manifest ({passengerList.length})
                  </span>
                  {passengerList.length < 9 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPassengerList((p) => [
                          ...p,
                          {
                            name: '',
                            age: 26,
                            gender: 'Other',
                            berth_preference: defaultSeatPreference || 'No Preference',
                            id: Date.now(),
                          },
                        ])
                      }
                      className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#CDB58F] hover:underline cursor-pointer"
                    >
                      + Add Traveller
                    </button>
                  )}
                </div>

                {passengerList.map((pax, idx) => (
                  <div
                    key={pax.id}
                    className="p-3.5 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.18] space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#9BA99F]">
                      <span>Traveller 0{idx + 1}</span>
                      {passengerList.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPassengerList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-300 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Full name"
                        value={pax.name}
                        onChange={(e) => updatePassenger(idx, 'name', e.target.value)}
                        className="h-9 px-3 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.2] focus:border-[#CDB58F] focus:outline-none text-xs text-[#F4F3ED] sm:col-span-2"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        max={120}
                        placeholder="Age"
                        value={pax.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        className="h-9 px-3 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.2] focus:border-[#CDB58F] focus:outline-none text-xs font-mono tabular-nums text-[#F4F3ED]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={pax.gender}
                        onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                        className="h-9 px-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.2] focus:border-[#CDB58F] focus:outline-none text-xs text-[#F4F3ED]"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                      <select
                        value={pax.berth_preference}
                        onChange={(e) => updatePassenger(idx, 'berth_preference', e.target.value)}
                        className="h-9 px-2.5 rounded-sm bg-[#0B100D] border border-[#CDB58F]/[0.2] focus:border-[#CDB58F] focus:outline-none text-xs text-[#F4F3ED]"
                      >
                        <option value="No Preference">No Preference</option>
                        <option value="Window / Lower">Window / Lower</option>
                        <option value="Aisle / Upper">Aisle / Upper</option>
                        <option value="Side Lower">Side Lower</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.2] text-xs text-[#9BA99F] hover:text-[#F4F3ED] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-sm bg-[#CDB58F] hover:bg-[#d7c29f] text-[#0B100D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Continue to Journey Review</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: Journey Review */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.18] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono uppercase tracking-wider text-[#CDB58F] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Route Segments
                  </span>
                  <span className="font-mono text-[#9BA99F]">
                    {formatDuration(route.totalDurationMin)} &bull; {route.totalDistanceKm} km
                  </span>
                </div>

                <div className="divide-y divide-[#CDB58F]/[0.12]">
                  {route.legs.map((leg, i) => {
                    const mm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
                    return (
                      <div key={leg.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="text-[#F4F3ED] font-medium">
                            {i + 1}. {leg.carrier}{' '}
                            <span className="text-[10.5px] font-mono text-[#9BA99F]">({mm.label})</span>
                          </p>
                          <p className="text-[11px] text-[#9BA99F]">
                            {leg.from.name} ({leg.from.code}) &rarr; {leg.to.name} ({leg.to.code})
                          </p>
                        </div>
                        <span className="font-mono text-[#9BA99F] shrink-0">
                          {formatDuration(leg.durationMin)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#9BA99F]">Departure Date</span>
                  <span className="font-mono text-[#F4F3ED]">{journeyDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9BA99F]">Travel Class</span>
                  <span className="font-mono text-[#CDB58F]">{travelClass}</span>
                </div>
                {quota && (
                  <div className="flex justify-between">
                    <span className="text-[#9BA99F]">Quota / Category</span>
                    <span className="font-mono text-[#F4F3ED]">
                      {quota}{concession && concession !== 'None' ? ` · ${concession}` : ''}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#CDB58F]/[0.12]">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#9BA99F] mb-1">
                    Passengers ({passengerList.length})
                  </span>
                  {passengerList.map((p, idx) => (
                    <div key={p.id} className="flex justify-between py-0.5 text-[#F4F3ED]">
                      <span>
                        {idx + 1}. {p.name} ({p.age}, {p.gender})
                      </span>
                      <span className="font-mono text-[11px] text-[#9BA99F]">{p.berth_preference}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.2] text-xs text-[#F4F3ED] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-sm bg-[#CDB58F] hover:bg-[#d7c29f] text-[#0B100D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Continue to Fare Summary</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Fare Summary */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.22] space-y-2.5 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#CDB58F]/[0.14]">
                  <Receipt className="w-4 h-4 text-[#CDB58F]" />
                  <span className="font-mono uppercase tracking-wider text-[#CDB58F]">
                    Itemized Fare Summary ({passengerList.length}x &bull; {travelClass})
                  </span>
                </div>

                {fareSummary?.legItems.map((item) => (
                  <div key={item.id} className="flex justify-between text-[#F4F3ED]">
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums">₹{item.amount.toLocaleString('en-IN')}</span>
                  </div>
                ))}

                <div className="flex justify-between text-[#9BA99F] pt-2 border-t border-[#CDB58F]/[0.12]">
                  <span>Platform &amp; Gateway Fee (2.5%)</span>
                  <span className="font-mono tabular-nums">₹{fareSummary?.serviceFee.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[#9BA99F]">
                  <span>GST &amp; Transit Levy (5%)</span>
                  <span className="font-mono tabular-nums">₹{fareSummary?.taxes.toLocaleString('en-IN')}</span>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#CDB58F]/[0.25]">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#9BA99F] block">
                      Total Payable
                    </span>
                    <span className="font-atelier text-3xl text-[#CDB58F] tabular-nums">
                      ₹{fareSummary?.grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9BA99F] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#47765B]" />
                    Idempotent Checkout
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.2] text-xs text-[#F4F3ED] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-sm bg-[#CDB58F] hover:bg-[#d7c29f] text-[#0B100D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{isSubmitting ? 'Confirming Reservation...' : 'Confirm & Reserve'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Confirmation */}
          {step === 4 && confirmation && (
            <div className="py-6 text-center space-y-5">
              <div className="w-12 h-12 rounded-sm bg-[#151F18] border border-[#CDB58F]/45 flex items-center justify-center mx-auto text-[#47765B]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-atelier text-3xl font-normal text-[#F4F3ED]">
                  Reservation Confirmed
                </h4>
                <p className="text-xs font-mono tabular-nums text-[#CDB58F] mt-1.5">
                  Reference: {confirmation.booking?.booking_reference || confirmation.booking?.pnr}
                </p>
                <p className="text-xs text-[#9BA99F] mt-2 max-w-sm mx-auto leading-relaxed">
                  {confirmation.mode === 'live'
                    ? 'Persisted to your Aveora backend reservation ledger.'
                    : 'Saved to your Booking Lifecycle & Refund Tracker.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-sm bg-[#CDB58F] hover:bg-[#d7c29f] text-[#0B100D] text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer"
              >
                View Reservation Ledger
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
