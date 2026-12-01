import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { X, Users, ShieldCheck, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * Booking Creation Modal for single-mode rail tickets and multi-modal itineraries.
 */
export default function BookingModal({
  isOpen,
  onClose,
  route,
  journeyDate,
  defaultClass = '3A',
  defaultPassengers = 1,
  isSubmitting,
  error,
  onSubmitBooking,
}) {
  const [travelClass, setTravelClass] = useState(defaultClass);
  const [passengerList, setPassengerList] = useState(() =>
    Array.from({ length: defaultPassengers }, (_, i) => ({
      name: '',
      age: 28,
      gender: 'Other',
      berth_preference: 'No Preference',
      id: i,
    }))
  );
  const [confirmation, setConfirmation] = useState(null);
  const modalRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (isOpen) {
      setConfirmation(null);
      const classOptions = route?.availableClasses?.length ? route.availableClasses : ['3A'];
      setTravelClass(classOptions.includes(defaultClass) ? defaultClass : classOptions[0]);
      setPassengerList(
        Array.from({ length: Math.max(1, defaultPassengers) }, (_, i) => ({
          name: '',
          age: 28,
          gender: 'Other',
          berth_preference: 'No Preference',
          id: i,
        }))
      );
    }
  }, [isOpen, route?.id, defaultClass, defaultPassengers]);

  useEffect(() => {
    if (!isOpen || reducedMotion || !modalRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(modalRef.current, {
        scale: 0.96,
        y: 16,
        opacity: 0,
        duration: 0.35,
        ease: 'power3.out',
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
    setPassengerList((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: val } : p))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await onSubmitBooking?.({
      route,
      travelClass,
      journeyDate,
      passengers: passengerList,
      fareSummary,
    });
    if (res?.success) {
      setConfirmation(res);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Create Multi-Modal Booking"
    >
      <div
        ref={modalRef}
        className="w-full max-w-xl rounded-2xl bg-[#0B100D]/95 border border-[#C4A77D]/35 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D]">
              Aveora Itinerary Checkout
            </span>
            <h3 className="font-display text-base font-bold text-[#F1F3ED]">
              {route.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#A6B1A7] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {confirmation ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#315B40]/35 border border-[#91B39A]/50 flex items-center justify-center mx-auto text-[#91B39A]">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="font-display text-xl font-bold text-[#F1F3ED]">
                  Booking Confirmed
                </h4>
                <p className="text-xs font-mono text-[#C4A77D] mt-1">
                  Reference: {confirmation.booking?.booking_reference || confirmation.booking?.pnr}
                </p>
                <p className="text-xs text-[#A6B1A7] mt-2 max-w-sm mx-auto">
                  {confirmation.mode === 'live'
                    ? 'Synced with Express backend booking engine.'
                    : 'Saved to your Aveora Booking Lifecycle Tracker.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] cursor-pointer"
              >
                View in Booking Tracker
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Journey Summary Bar */}
              <div className="p-3.5 rounded-xl bg-[#17221A]/80 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono text-[#C4A77D]">
                    {route.origin.code} → {route.destination.code}
                  </span>
                  <span className="text-[#8F9E93] ml-2 font-mono">{journeyDate}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {classOptions.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setTravelClass(cls)}
                      className={`px-2 py-0.5 rounded text-[10.5px] font-mono border cursor-pointer ${
                        travelClass === cls
                          ? 'bg-[#315B40] border-[#C4A77D]/60 text-white'
                          : 'bg-[#0B100D] border-white/10 text-[#8F9E93]'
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
                  <span className="text-xs font-semibold text-[#F1F3ED] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#C4A77D]" />
                    Passenger Details ({passengerList.length})
                  </span>
                  {passengerList.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPassengerList((p) => [
                          ...p,
                          { name: '', age: 26, gender: 'Other', berth_preference: 'No Preference', id: Date.now() },
                        ])
                      }
                      className="text-[11px] font-mono text-[#91B39A] hover:text-white cursor-pointer"
                    >
                      + Add Traveller
                    </button>
                  )}
                </div>

                {passengerList.map((pax, idx) => (
                  <div
                    key={pax.id}
                    className="p-3.5 rounded-xl bg-[#111A14]/90 border border-white/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8F9E93]">
                      <span>Traveller #{idx + 1}</span>
                      {passengerList.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPassengerList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-400 hover:text-rose-300 cursor-pointer"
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
                        className="glass-input h-9 px-3 text-xs sm:col-span-2"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        max={120}
                        placeholder="Age"
                        value={pax.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        className="glass-input h-9 px-3 text-xs font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={pax.gender}
                        onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                        className="glass-input h-9 px-2.5 text-xs"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                      <select
                        value={pax.berth_preference}
                        onChange={(e) => updatePassenger(idx, 'berth_preference', e.target.value)}
                        className="glass-input h-9 px-2.5 text-xs"
                      >
                        <option value="No Preference">No Preference</option>
                        <option value="Lower">Lower / Window</option>
                        <option value="Upper">Upper / Aisle</option>
                        <option value="Side Lower">Side Lower</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              {/* Fare Confirmation */}
              <div className="p-4 rounded-xl bg-[#17221A]/80 border border-[#C4A77D]/30 flex items-center justify-between">
                <div>
                  <span className="block text-[10px] font-mono uppercase text-[#8F9E93]">
                    Authoritative Total Fare
                  </span>
                  <span className="text-lg font-display font-bold text-[#C4A77D]">
                    ₹{fareSummary?.grandTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <span className="text-[10.5px] font-mono text-[#91B39A] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Idempotent Checkout
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C4A77D]" />
                <span>{isSubmitting ? 'Confirming Reservation...' : 'Confirm & Create Booking'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
