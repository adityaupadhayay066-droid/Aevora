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
} from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * Steps 8 & 9 — Passenger Details & Review/Confirm Booking Modal
 * Preserves all passenger inputs when navigating back from Review to Details.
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
}) {
  const [step, setStep] = useState(8); // 8 = Passenger Details, 9 = Review & Confirm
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
      setStep(8);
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
        y: 18,
        opacity: 0,
        duration: 0.45,
        ease: 'power3.out',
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

  const handleProceedToReview = (e) => {
    e.preventDefault();
    setLocalError('');
    for (let i = 0; i < passengerList.length; i += 1) {
      const p = passengerList[i];
      if (!p.name || p.name.trim().length < 2) {
        setLocalError(`Please enter a valid full name for Traveller ${i + 1}.`);
        return;
      }
      const ageNum = Number(p.age);
      if (!Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
        setLocalError(`Please enter a valid age (1–120) for Traveller ${i + 1}.`);
        return;
      }
    }
    setStep(9);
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
    }
  };

  const displayError = localError || error;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm font-atelier-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Booking Steps 8 and 9"
    >
      <div
        ref={modalRef}
        className="w-full max-w-xl rounded-2xl bg-[#0B100D]/95 border border-[#C4A77D]/30 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#C4A77D]/16 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C4A77D] block">
              {confirmation
                ? 'Reservation Complete'
                : step === 8
                ? 'Step 8 · Passenger Details'
                : 'Step 9 · Review & Confirm Booking'}
            </span>
            <h3 className="font-atelier text-xl sm:text-2xl font-light text-[#F1F3ED] mt-0.5">
              {route.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="p-2 rounded-lg border border-[#C4A77D]/20 text-[#8E9B90] hover:text-[#F1F3ED] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          {confirmation ? (
            <div className="py-6 text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-[#142219] border border-[#C4A77D]/45 flex items-center justify-center mx-auto text-[#91B39A]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-atelier text-3xl font-light text-[#F1F3ED]">
                  Reservation Confirmed
                </h4>
                <p className="text-xs font-mono tabular-nums text-[#C4A77D] mt-1.5">
                  Reference: {confirmation.booking?.booking_reference || confirmation.booking?.pnr}
                </p>
                <p className="text-xs text-[#8E9B90] mt-2 max-w-sm mx-auto leading-relaxed">
                  {confirmation.mode === 'live'
                    ? 'Persisted to Express backend reservation ledger.'
                    : 'Archived in your Aveora Booking Lifecycle Tracker.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="atelier-btn-ivory px-6 py-2.5 cursor-pointer"
              >
                Open Booking Ledger
              </button>
            </div>
          ) : step === 8 ? (
            <form onSubmit={handleProceedToReview} noValidate className="space-y-4">
              {displayError && (
                <div className="p-3 rounded-lg bg-[#1B1212] border border-[#9E5A5A]/45 text-xs text-[#E4B8B8] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{displayError}</span>
                </div>
              )}

              {/* Journey Summary Bar */}
              <div className="p-3.5 rounded-xl bg-[#111A14] border border-[#C4A77D]/18 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-mono tabular-nums flex items-center gap-2">
                  <span className="text-[#C4A77D]">
                    {route.origin.code} → {route.destination.code}
                  </span>
                  <span className="text-[#8E9B90] inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {journeyDate}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {classOptions.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setTravelClass(cls)}
                      className={`px-2 py-0.5 rounded text-[10.5px] font-mono border cursor-pointer ${
                        travelClass === cls
                          ? 'bg-[#315B40]/60 border-[#C4A77D] text-[#F1F3ED]'
                          : 'bg-transparent border-[#C4A77D]/16 text-[#8E9B90]'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              {/* Passenger Forms */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F1F3ED] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#C4A77D]" />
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
                      className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#C4A77D] hover:underline cursor-pointer"
                    >
                      + Add Traveller
                    </button>
                  )}
                </div>

                {passengerList.map((pax, idx) => (
                  <div
                    key={pax.id}
                    className="p-3.5 rounded-xl bg-[#111A14]/90 border border-[#C4A77D]/16 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8E9B90]">
                      <span>Traveller 0{idx + 1}</span>
                      {passengerList.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPassengerList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#C98B8B] hover:underline cursor-pointer"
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
                        className="atelier-input h-9 px-3 text-xs sm:col-span-2"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        max={120}
                        placeholder="Age"
                        value={pax.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        className="atelier-input h-9 px-3 text-xs font-mono tabular-nums"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={pax.gender}
                        onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                        className="atelier-input h-9 px-2.5 text-xs"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                      <select
                        value={pax.berth_preference}
                        onChange={(e) => updatePassenger(idx, 'berth_preference', e.target.value)}
                        className="atelier-input h-9 px-2.5 text-xs"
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

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#C4A77D] hover:bg-[#d3b992] text-[#0B100D] text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <span>Review &amp; Confirm Booking</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            /* Step 9 — Review & Confirm Booking */
            <div className="space-y-4">
              {displayError && (
                <div className="p-3 rounded-lg bg-[#1B1212] border border-[#9E5A5A]/45 text-xs text-[#E4B8B8] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{displayError}</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#111A14] border border-[#C4A77D]/20 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#8E9B90]">Corridor</span>
                  <span className="font-mono text-[#F1F3ED]">
                    {route.origin.city} ({route.origin.code}) → {route.destination.city} ({route.destination.code})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8E9B90]">Departure Date</span>
                  <span className="font-mono text-[#F1F3ED]">{journeyDate}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8E9B90]">Travel Class</span>
                  <span className="font-mono text-[#C4A77D]">{travelClass}</span>
                </div>
                {quota && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#8E9B90]">Quota / Concession</span>
                    <span className="font-mono text-[#F1F3ED]">
                      {quota}{concession && concession !== 'None' ? ` · ${concession}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Passenger Review List */}
              <div className="p-4 rounded-xl bg-[#111A14] border border-white/10 space-y-2">
                <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#8E9B90]">
                  Confirmed Travellers ({passengerList.length})
                </span>
                {passengerList.map((pax, idx) => (
                  <div
                    key={pax.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-b-0"
                  >
                    <span className="text-[#F1F3ED] font-medium">
                      {idx + 1}. {pax.name} ({pax.age}, {pax.gender})
                    </span>
                    <span className="font-mono text-[11px] text-[#91B39A]">
                      {pax.berth_preference}
                    </span>
                  </div>
                ))}
              </div>

              {/* Fare Confirmation */}
              <div className="p-4 rounded-xl bg-[#142219] border border-[#C4A77D]/30 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#A6B1A7]">
                  <span>Base Fare + Charges &amp; GST</span>
                  <span className="font-mono">
                    ₹{fareSummary?.baseTotal.toLocaleString('en-IN')} + ₹{((fareSummary?.serviceFee || 0) + (fareSummary?.taxes || 0)).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#8E9B90] block">
                      Total Payable
                    </span>
                    <span className="font-atelier text-2xl font-normal text-[#C4A77D] tabular-nums">
                      ₹{fareSummary?.grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#91B39A] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Idempotent Checkout
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep(8)}
                  disabled={isSubmitting}
                  className="px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-[#D4DDD6] flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  disabled={isSubmitting}
                  className="flex-1 py-3 rounded-xl bg-[#C4A77D] hover:bg-[#d3b992] text-[#0B100D] text-xs font-semibold uppercase tracking-[0.18em] disabled:opacity-45 cursor-pointer transition-colors"
                >
                  {isSubmitting ? 'Confirming Reservation...' : 'Confirm & Reserve'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
