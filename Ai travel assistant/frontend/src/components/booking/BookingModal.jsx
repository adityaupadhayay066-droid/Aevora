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
  Building2,
  Calendar,
  Clock,
  CreditCard,
  Download,
  Loader2,
  Mail,
  MapPin,
  QrCode,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { calculateFareBreakdown } from '../../data/multiModalCatalog';
import { TRANSPORT_MODES, formatDuration } from '../../data/routeExplorerData';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useAuth } from '../../context/AuthContext';
import { bookingApi, walletApi } from '../../services/api';
import { initiateBookingCheckout } from '../../utils/razorpayCheckout';

const STEPS = [
  { id: 1, label: 'Passenger Details' },
  { id: 2, label: 'Journey Review' },
  { id: 3, label: 'Fare Summary' },
  { id: 4, label: 'Confirmation' },
];

/**
 * 4-Step Sequential Booking Flow — Aveora Midnight Obsidian & Champagne Gold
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
  stayDestinationName,
  onContinueToStayBooking,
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
  const { user } = useAuth();
  const [localError, setLocalError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState('card');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentStage, setPaymentStage] = useState('');
  const [paymentState, setPaymentState] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailStatus, setEmailStatus] = useState(null);
  const [walletInfo, setWalletInfo] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);

  // Lock background/body scrolling while reservation modal is open and restore cleanly on close/unmount
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || step !== 4) return;
    setWalletLoading(true);
    walletApi
      .getWallet()
      .then((res) => setWalletInfo(res?.data?.wallet || null))
      .catch(() => setWalletInfo(null))
      .finally(() => setWalletLoading(false));
  }, [isOpen, step]);

  const handleWalletCheckout = async () => {
    const bookingId = confirmation?.booking?.id;
    if (!bookingId || confirmation?.mode !== 'live' || paymentBusy) return;
    setPaymentBusy(true);
    setPaymentError('');
    setPaymentStage('Verifying and debiting Aveora Wallet...');
    try {
      const res = await walletApi.payBooking({ booking_id: bookingId });
      setWalletInfo(res.data?.wallet || null);
      setPaymentState({
        verified: true,
        failed: false,
        cancelled: false,
        message: res.data?.message || 'Payment verified & reservation confirmed via Aveora Wallet.',
      });
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
    } catch (err) {
      const msg = err?.response?.data?.message || 'Unable to complete wallet payment.';
      setPaymentError(msg);
      setPaymentState({ verified: false, failed: true, message: msg });
    } finally {
      setPaymentBusy(false);
      setPaymentStage('');
    }
  };
  const modalRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setLocalError('');
      setConfirmation(null);
      setSelectedPayMethod('card');
      setPaymentBusy(false);
      setPaymentStage('');
      setPaymentState(null);
      setPaymentError('');
      setPdfBusy(false);
      setEmailBusy(false);
      setEmailStatus(null);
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

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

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

  const handleCheckoutNow = async (methodOverride) => {
    const bookingId = confirmation?.booking?.id;
    if (!bookingId || confirmation?.mode !== 'live' || paymentBusy) return;
    const methodToUse = methodOverride || selectedPayMethod;
    if (methodToUse === 'wallet') {
      return handleWalletCheckout();
    }
    setPaymentBusy(true);
    setPaymentError('');
    setPaymentStage('Creating server payment order...');
    try {
      const result = await initiateBookingCheckout({
        bookingId,
        preferredMethod: methodToUse,
        prefill: {
          name: user?.name || passengerList[0]?.name,
          email: user?.email,
          contact: user?.phone || user?.phone_number,
        },
        onStatusChange: (stage) => {
          if (stage === 'creating-order') setPaymentStage('Creating server payment order...');
          else if (stage === 'recording-pending') setPaymentStage('Recording gateway status...');
          else if (stage === 'verifying-signature') setPaymentStage('Verifying Razorpay signature...');
        },
      });
      setPaymentState(result);
      if (result?.failed) {
        setPaymentError(result.message || 'Payment failed.');
      }
    } catch (err) {
      const msg = err?.message || 'Unable to complete payment checkout.';
      setPaymentError(msg);
      setPaymentState({ verified: false, failed: true, message: msg });
    } finally {
      setPaymentBusy(false);
      setPaymentStage('');
    }
  };

  const handleResendTicketEmail = async () => {
    const bookingId = confirmation?.booking?.id;
    if (!bookingId || emailBusy) return;
    setEmailBusy(true);
    setEmailStatus(null);
    try {
      const res = await bookingApi.resendTicketEmail(bookingId);
      setEmailStatus({ ok: true, message: res?.data?.message || 'Confirmed ticket sent to your registered email.' });
    } catch (err) {
      setEmailStatus({
        ok: false,
        message: err?.response?.data?.message || 'Unable to send ticket email right now. Your booking remains confirmed.',
      });
    } finally {
      setEmailBusy(false);
    }
  };

  const handleDownloadTicketPdf = async () => {
    const bookingId = confirmation?.booking?.id;
    if (!bookingId) return;
    setPdfBusy(true);
    setPaymentError('');
    try {
      const res = await bookingApi.getTicketPdf(bookingId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora-Ticket-${confirmation.booking?.booking_reference || bookingId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPaymentError(err?.response?.data?.message || 'Unable to download PDF e-ticket.');
    } finally {
      setPdfBusy(false);
    }
  };

  const displayError = localError || error;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05080D]/80 backdrop-blur-md font-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Booking Checkout"
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl rounded-xl bg-[#0B111A] border border-white/[0.14] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Header + 4-Step Indicator (fixed at top while body scrolls) */}
        <div className="shrink-0 px-6 py-4 bg-[#060A10] border-b border-white/[0.08] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85] block">
                Aveora Reservation Desk
              </span>
              <h3 className="font-atelier text-2xl font-normal text-white mt-0.5">
                {route.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close booking modal"
              className="p-2 rounded-full border border-white/[0.12] text-[#858D99] hover:text-white cursor-pointer"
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
                      ? 'border-[#C7AD85] text-white'
                      : isDone
                      ? 'border-[#C7AD85]/40 text-[#B8BEC7]'
                      : 'border-white/[0.1] text-[#858D99]'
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

        {/* Body (isolated internal scroll container with overscroll-contain) */}
        <div
          className="flex-1 min-h-0 p-6 overflow-y-auto overscroll-contain space-y-4"
          onWheel={(e) => e.stopPropagation()}
        >
          {displayError && step !== 4 && (
            <div
              role="alert"
              className="p-3 rounded-md bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{displayError}</span>
            </div>
          )}

          {/* STEP 1: Passenger Details */}
          {step === 1 && (
            <form onSubmit={handleContinueFromPassengers} noValidate className="space-y-4">
              <div className="p-3.5 rounded-md bg-[#060A10] border border-white/[0.1] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-mono tabular-nums flex items-center gap-3">
                  <span className="text-[#C7AD85]">
                    {route.origin.code} &rarr; {route.destination.code}
                  </span>
                  <span className="text-[#B8BEC7] inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {journeyDate}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {classOptions.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setTravelClass(cls)}
                      className={`px-2.5 py-0.5 rounded text-[10.5px] font-mono border cursor-pointer ${
                        travelClass === cls
                          ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                          : 'bg-[#0B111A] border-white/[0.12] text-[#B8BEC7]'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#C7AD85]" />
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
                      className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#C7AD85] hover:underline cursor-pointer"
                    >
                      + Add Traveller
                    </button>
                  )}
                </div>

                {passengerList.map((pax, idx) => (
                  <div
                    key={pax.id}
                    className="p-3.5 rounded-md bg-[#060A10] border border-white/[0.1] space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#858D99]">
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
                        className="h-9 px-3 rounded-md bg-[#0B111A] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white sm:col-span-2"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        max={120}
                        placeholder="Age"
                        value={pax.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        className="h-9 px-3 rounded-md bg-[#0B111A] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono tabular-nums text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={pax.gender}
                        onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                        className="h-9 px-2.5 rounded-md bg-[#0B111A] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                      <select
                        value={pax.berth_preference}
                        onChange={(e) => updatePassenger(idx, 'berth_preference', e.target.value)}
                        className="h-9 px-2.5 rounded-md bg-[#0B111A] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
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
                  className="px-4 py-2.5 rounded-full bg-[#060A10] border border-white/[0.14] text-xs text-[#B8BEC7] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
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
              <div className="p-4 rounded-md bg-[#060A10] border border-white/[0.1] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono uppercase tracking-wider text-[#C7AD85] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Route Segments
                  </span>
                  <span className="font-mono text-[#858D99]">
                    {formatDuration(route.totalDurationMin)} &bull; {route.totalDistanceKm} km
                  </span>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {route.legs.map((leg, i) => {
                    const mm = TRANSPORT_MODES[leg.mode] || TRANSPORT_MODES.rail;
                    return (
                      <div key={leg.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="text-white font-medium">
                            {i + 1}. {leg.carrier}{' '}
                            <span className="text-[10.5px] font-mono text-[#858D99]">({mm.label})</span>
                          </p>
                          <p className="text-[11px] text-[#B8BEC7]">
                            {leg.from.name} ({leg.from.code}) &rarr; {leg.to.name} ({leg.to.code})
                          </p>
                        </div>
                        <span className="font-mono text-[#B8BEC7] shrink-0">
                          {formatDuration(leg.durationMin)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-md bg-[#060A10] border border-white/[0.1] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#858D99]">Departure Date</span>
                  <span className="font-mono text-white">{journeyDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#858D99]">Travel Class</span>
                  <span className="font-mono text-[#C7AD85]">{travelClass}</span>
                </div>
                {quota && (
                  <div className="flex justify-between">
                    <span className="text-[#858D99]">Quota / Category</span>
                    <span className="font-mono text-white">
                      {quota}{concession && concession !== 'None' ? ` · ${concession}` : ''}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-white/[0.08]">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#858D99] mb-1">
                    Passengers ({passengerList.length})
                  </span>
                  {passengerList.map((p, idx) => (
                    <div key={p.id} className="flex justify-between py-0.5 text-white">
                      <span>
                        {idx + 1}. {p.name} ({p.age}, {p.gender})
                      </span>
                      <span className="font-mono text-[11px] text-[#B8BEC7]">{p.berth_preference}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-full bg-[#060A10] border border-white/[0.14] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-5 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer"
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
              <div className="p-4 rounded-md bg-[#060A10] border border-white/[0.12] space-y-2.5 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-white/[0.08]">
                  <Receipt className="w-4 h-4 text-[#C7AD85]" />
                  <span className="font-mono uppercase tracking-wider text-[#C7AD85]">
                    Itemized Fare Summary ({passengerList.length}x &bull; {travelClass})
                  </span>
                </div>

                {fareSummary?.legItems.map((item) => (
                  <div key={item.id} className="flex justify-between text-white">
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums">₹{item.amount.toLocaleString('en-IN')}</span>
                  </div>
                ))}

                <div className="flex justify-between text-[#858D99] pt-2 border-t border-white/[0.06]">
                  <span>Platform &amp; Gateway Fee (2.5%)</span>
                  <span className="font-mono tabular-nums">₹{fareSummary?.serviceFee.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[#858D99]">
                  <span>GST &amp; Transit Levy (5%)</span>
                  <span className="font-mono tabular-nums">₹{fareSummary?.taxes.toLocaleString('en-IN')}</span>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/[0.14]">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#858D99] block">
                      Total Payable
                    </span>
                    <span className="font-atelier text-3xl text-[#C7AD85] tabular-nums">
                      ₹{fareSummary?.grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#B8BEC7] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C7AD85]" />
                    Idempotent Checkout
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-full bg-[#060A10] border border-white/[0.14] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{isSubmitting ? 'Confirming Reservation...' : 'Confirm & Reserve'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Conditional Confirmation & Payment Flow */}
          {step === 4 && confirmation && (() => {
            const payableAmount = Number(confirmation.booking?.ticket_fare || fareSummary.grandTotal || 0);
            const isLiveBooking = confirmation.mode === 'live' && Boolean(confirmation.booking?.id);
            const isPaidAndConfirmed =
              Boolean(paymentState?.verified) ||
              (confirmation.booking?.payment_status === 'Paid' && confirmation.booking?.booking_status === 'Confirmed');
            const isPaymentFailed = Boolean(paymentState?.failed);
            const isPaymentCancelled = Boolean(paymentState?.cancelled);
            const walletBalance = Number(walletInfo?.balance || 0);
            const walletActive = walletInfo?.status === 'ACTIVE';
            const walletSufficient = Boolean(walletInfo) && walletActive && walletBalance >= payableAmount;

            return (
            <div className="py-2 space-y-5">
              {/* Top Status Header */}
              <div className="text-center space-y-2">
                {paymentBusy ? (
                  <>
                    <div className="w-12 h-12 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/45 flex items-center justify-center mx-auto text-[#C7AD85]">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                    <h4 className="font-atelier text-3xl font-normal text-white">Payment Processing</h4>
                    <p className="text-xs text-[#B8BEC7] max-w-md mx-auto">
                      {paymentStage || 'Please wait while we verify your transaction.'}
                    </p>
                  </>
                ) : isPaidAndConfirmed ? (
                  <>
                    <div className="w-12 h-12 rounded-full bg-[#0F2419] border border-[#4E8B63]/60 flex items-center justify-center mx-auto text-[#6EE7B7]">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h4 className="font-atelier text-3xl font-normal text-white">Reservation Confirmed</h4>
                    <p className="text-xs font-mono tabular-nums text-[#C7AD85]">
                      Reference: {confirmation.booking?.booking_reference || confirmation.booking?.pnr}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0F1D18] border border-[#4E8B63]/50 font-mono text-[10px] uppercase tracking-wider text-[#6EE7B7]">
                        Payment Status: Paid
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/45 font-mono text-[10px] uppercase tracking-wider text-[#C7AD85]">
                        Booking Status: Confirmed
                      </span>
                    </div>
                  </>
                ) : isPaymentFailed || isPaymentCancelled ? (
                  <>
                    <div className="w-12 h-12 rounded-full bg-[#1D0B0E] border border-red-500/50 flex items-center justify-center mx-auto text-red-400">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <h4 className="font-atelier text-3xl font-normal text-white">
                      {isPaymentFailed ? 'Payment Failed' : 'Payment Cancelled'}
                    </h4>
                    <p className="text-xs font-mono tabular-nums text-[#C7AD85]">
                      Reference: {confirmation.booking?.booking_reference || confirmation.booking?.pnr}
                    </p>
                    <p className="text-xs text-red-200/90 max-w-md mx-auto">
                      {paymentError || paymentState?.message || 'Transaction did not complete. Your reservation is still held as Pending Payment.'}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/45 flex items-center justify-center mx-auto text-[#C7AD85]">
                      <Clock className="w-6 h-6" />
                    </div>
                    <h4 className="font-atelier text-3xl font-normal text-white">
                      {isLiveBooking ? 'Complete Payment to Confirm' : 'Itinerary Saved'}
                    </h4>
                    <p className="text-xs font-mono tabular-nums text-[#C7AD85]">
                      Reference: {confirmation.booking?.booking_reference || confirmation.booking?.pnr}
                    </p>
                    {isLiveBooking && (
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#19150B] border border-[#C7AD85]/45 font-mono text-[10px] uppercase tracking-wider text-[#E5D3B3]">
                        Payment Status: Pending Payment
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* Reservation Summary Card */}
              <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.1] text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                  <span className="font-medium text-white">
                    {route.origin?.name || route.origin?.code} &rarr; {route.destination?.name || route.destination?.code}
                  </span>
                  <span className="font-mono text-[#C7AD85]">
                    {journeyDate} &bull; {travelClass}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[#B8BEC7]">
                  <span>
                    Travellers ({passengerList.length}): {passengerList.map((p) => p.name).filter(Boolean).join(', ')}
                  </span>
                  <span className="font-mono text-white font-semibold">
                    ₹{payableAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Live Express Payment Methods & Actions */}
              {isLiveBooking && (
                <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] text-left space-y-3.5">
                  {!isPaidAndConfirmed && (
                    <>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
                          Choose Payment Method
                        </span>
                        <span className="font-mono text-white">
                          ₹{payableAmount.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {[
                          {
                            id: 'card',
                            title: 'Card Payment',
                            subtitle: 'Visa, Mastercard, RuPay · Bank OTP',
                            icon: CreditCard,
                            disabled: paymentBusy,
                          },
                          {
                            id: 'upi',
                            title: 'Pay with UPI',
                            subtitle: 'Dynamic UPI QR (Desktop) / UPI App',
                            icon: QrCode,
                            disabled: paymentBusy,
                          },
                          {
                            id: 'netbanking',
                            title: 'Net Banking',
                            subtitle: 'All major Indian banks via Razorpay',
                            icon: Building2,
                            disabled: paymentBusy,
                          },
                          {
                            id: 'wallet',
                            title: 'Aveora Wallet',
                            subtitle: walletLoading
                              ? 'Checking live balance...'
                              : walletInfo
                                ? `Balance: ₹${walletBalance.toLocaleString('en-IN')}${!walletActive ? ' (Frozen)' : !walletSufficient ? ' · Insufficient' : ''}`
                                : 'Wallet unavailable',
                            icon: Wallet,
                            disabled: paymentBusy || walletLoading || !walletSufficient,
                          },
                        ].map((opt) => {
                          const Icon = opt.icon;
                          const isSelected = selectedPayMethod === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={opt.disabled}
                              onClick={() => setSelectedPayMethod(opt.id)}
                              className={`p-3 rounded-md border text-left transition-colors flex items-start gap-2.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                isSelected
                                  ? 'bg-[#C7AD85]/12 border-[#C7AD85] text-white'
                                  : 'bg-[#0B111A] border-white/[0.12] text-[#B8BEC7] hover:border-white/[0.25]'
                              }`}
                            >
                              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isSelected ? 'text-[#C7AD85]' : 'text-[#858D99]'}`} />
                              <div className="min-w-0">
                                <p className="font-medium text-white">{opt.title}</p>
                                <p className="text-[10.5px] text-[#858D99] truncate">{opt.subtitle}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {selectedPayMethod === 'wallet' && walletInfo && !walletSufficient && (
                        <div className="p-2.5 rounded bg-[#19150B] border border-[#C7AD85]/40 text-[11px] text-[#E5D3B3]">
                          Insufficient Aveora Wallet balance (need ₹{(payableAmount - walletBalance).toLocaleString('en-IN')} more). Please select Card, UPI, or Net Banking.
                        </div>
                      )}

                      {paymentError && (
                        <div className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200 flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                          <span>{paymentError}</span>
                        </div>
                      )}

                      {paymentState?.message && !paymentError && (
                        <div className="p-2.5 rounded bg-[#19150B] border border-[#C7AD85]/40 text-[11px] text-[#E5D3B3]">
                          {paymentState.message}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {(isPaymentFailed || isPaymentCancelled) && (
                          <button
                            type="button"
                            disabled={paymentBusy}
                            onClick={() => setStep(2)}
                            className="px-4 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] text-xs text-[#B8BEC7] hover:text-white cursor-pointer"
                          >
                            Return to Booking Details
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={paymentBusy || (selectedPayMethod === 'wallet' && !walletSufficient)}
                          onClick={() => handleCheckoutNow(selectedPayMethod)}
                          className="ml-auto px-5 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {paymentBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isPaymentFailed || isPaymentCancelled ? (
                            <RefreshCw className="w-3.5 h-3.5" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {paymentBusy
                              ? paymentStage || 'Processing...'
                              : isPaymentFailed || isPaymentCancelled
                                ? 'Retry Payment'
                                : 'Complete Payment'}
                          </span>
                        </button>
                      </div>
                    </>
                  )}

                  {isPaidAndConfirmed && (
                    <div className="space-y-3">
                      {emailStatus && (
                        <div
                          className={`p-2.5 rounded border text-[11px] ${
                            emailStatus.ok
                              ? 'bg-[#0F1D18] border-[#4E8B63]/45 text-[#91B39A]'
                              : 'bg-[#1D0B0E] border-red-500/40 text-red-200'
                          }`}
                        >
                          {emailStatus.message}
                        </div>
                      )}
                      {paymentError && (
                        <div className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
                          {paymentError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={pdfBusy}
                          onClick={handleDownloadTicketPdf}
                          className="px-4 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                          <span>Download PDF Ticket</span>
                        </button>

                        <button
                          type="button"
                          disabled={emailBusy}
                          onClick={handleResendTicketEmail}
                          className="px-4 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] hover:border-[#C7AD85] text-white text-[10.5px] font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {emailBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                          <span>{emailStatus?.ok ? 'Resend Ticket Email' : 'Send Ticket Email'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {onContinueToStayBooking && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onContinueToStayBooking(confirmation);
                    }}
                    className="px-6 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer"
                  >
                    Book Hotel / Hostel in {stayDestinationName || route?.destination?.city || 'Destination'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full bg-[#060A10] border border-white/[0.16] hover:border-[#C7AD85] text-white text-[11px] font-mono uppercase tracking-[0.16em] cursor-pointer"
                >
                  View Booking Details
                </button>
              </div>
            </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
