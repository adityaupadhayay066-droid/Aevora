import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bed,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Mail,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../services/api/dashboardApi';
import { addLocalDaysISO, getTodayLocalISO } from '../../data/destinationBookingMeta';
import { openHotelInvoicePrint } from '../../utils/hotelInvoice';
import MockPaymentGateway from './MockPaymentGateway';

function openDatePicker(e) {
  try {
    e.currentTarget.showPicker?.();
  } catch {
    // Ignore restricted environments
  }
}

export default function StayReservationModal({
  isOpen,
  onClose,
  stay,
  initialRoomId = '',
  cityQuery,
  defaultCheckIn,
  defaultCheckOut,
  defaultGuests = 1,
  onReservationCreated,
}) {
  const { user, isAuthenticated } = useAuth();
  const dialogRef = useRef(null);
  const titleId = useId();
  const baseId = useId();
  const todayISO = useMemo(() => getTodayLocalISO(), []);

  const initialIn =
    defaultCheckIn && defaultCheckIn >= todayISO
      ? defaultCheckIn
      : addLocalDaysISO(todayISO, 1);
  const initialOut =
    defaultCheckOut && defaultCheckOut > initialIn
      ? defaultCheckOut
      : addLocalDaysISO(initialIn, 2);

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [checkInDate, setCheckInDate] = useState(initialIn);
  const [checkOutDate, setCheckOutDate] = useState(initialOut);
  const [unitsCount, setUnitsCount] = useState(1);
  const [guestsCount, setGuestsCount] = useState(Math.max(1, Number(defaultGuests) || 1));
  const [mealPlan, setMealPlan] = useState('Room Only');
  const [promoCode, setPromoCode] = useState('');
  const [guestName, setGuestName] = useState(user?.name || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [govIdType, setGovIdType] = useState('Aadhaar Card');
  const [govIdNumber, setGovIdNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Pay at Property');

  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingPaymentReservation, setPendingPaymentReservation] = useState(null);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [invoiceEmailSent, setInvoiceEmailSent] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState([]);

  const roomOptions = useMemo(() => {
    if (Array.isArray(stay?.roomTypes) && stay.roomTypes.length > 0) {
      return stay.roomTypes;
    }
    const fallbackPrice = Math.max(499, Math.round(stay?.price || 1200));
    return [
      {
        id: 'standard-unit',
        name: stay?.isHostel ? 'Standard Mixed Dorm Bed' : 'Deluxe Comfort Room',
        bedType: stay?.isHostel ? '1 Bunk Bed with Locker' : '1 Queen Bed',
        capacity: stay?.isHostel ? '1 Guest' : '2 Guests',
        pricePerNight: fallbackPrice,
        availableUnits: 5,
      },
    ];
  }, [stay]);

  // Reset modal form cleanly whenever opening for a new property
  useEffect(() => {
    if (!isOpen || !stay) return;
    const nextIn =
      defaultCheckIn && defaultCheckIn >= todayISO ? defaultCheckIn : addLocalDaysISO(todayISO, 1);
    const nextOut =
      defaultCheckOut && defaultCheckOut > nextIn ? defaultCheckOut : addLocalDaysISO(nextIn, 2);

    setSelectedRoomId(initialRoomId || roomOptions[0]?.id || roomOptions[0]?.name || '');
    setCheckInDate(nextIn);
    setCheckOutDate(nextOut);
    setUnitsCount(1);
    setGuestsCount(Math.max(1, Number(defaultGuests) || 1));
    setMealPlan('Room Only');
    setPromoCode('');
    setGuestName(user?.name || '');
    setGuestEmail(user?.email || '');
    setGuestPhone(user?.phone || '');
    setGovIdNumber('');
    setPaymentMethod('Pay at Property');
    setErrorMsg('');
    setPendingPaymentReservation(null);
    setConfirmedReservation(null);
    setInvoiceEmailSent(false);
  }, [isOpen, stay?.id, initialRoomId, defaultCheckIn, defaultCheckOut, defaultGuests, todayISO, user, roomOptions]);

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    let active = true;
    dashboardApi
      .getCoupons()
      .then((res) => {
        if (active && Array.isArray(res?.coupons)) {
          setAvailableCoupons(res.coupons.slice(0, 4));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated]);

  // Native <dialog> showModal lifecycle + light-dismiss fallback for browsers without closedby
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return undefined;

    if (isOpen && !el.open) {
      el.showModal();
    } else if (!isOpen && el.open) {
      el.close();
    }

    if ('closedBy' in HTMLDialogElement.prototype) return undefined;

    let pressedOutside = false;
    const isOutside = (e) => {
      const r = el.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        el.close();
      }
      pressedOutside = false;
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, [isOpen]);

  const activeRoom =
    roomOptions.find((r) => r.id === selectedRoomId || r.name === selectedRoomId) || roomOptions[0];

  const pricingEstimate = useMemo(() => {
    const d1 = new Date(checkInDate);
    const d2 = new Date(checkOutDate);
    const rawDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
    const nights = Number.isFinite(rawDays) && rawDays >= 1 ? Math.min(30, rawDays) : 1;
    const rate = Math.round(activeRoom?.pricePerNight || stay?.price || 1200);
    const baseTotal = rate * nights * unitsCount;

    const mealLower = mealPlan.toLowerCase();
    let mealsTotal = 0;
    if (mealLower.includes('breakfast')) mealsTotal = 250 * guestsCount * nights;
    else if (mealLower.includes('all')) mealsTotal = 750 * guestsCount * nights;

    const cleanPromo = promoCode.trim().toUpperCase();
    let discount = 0;
    if (['AEVORA10', 'AEVORA', 'TRAVELIQ10', 'WELCOME10'].includes(cleanPromo)) {
      discount = Math.round(baseTotal * 0.1);
    } else if (cleanPromo === 'SUPERSTAY20') {
      discount = Math.round(baseTotal * 0.2);
    }

    const taxable = Math.max(0, baseTotal + mealsTotal - discount);
    const taxes = Math.round(taxable * 0.12);
    const grandTotal = taxable + taxes;

    return { nights, rate, baseTotal, mealsTotal, discount, taxes, grandTotal };
  }, [checkInDate, checkOutDate, activeRoom, stay?.price, unitsCount, mealPlan, guestsCount, promoCode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isAuthenticated) {
      setErrorMsg('Please sign in with your Aveora account to confirm a reservation.');
      return;
    }

    if (!checkInDate || checkInDate < todayISO) {
      setErrorMsg('Check-in date must be today or in the future.');
      return;
    }
    if (!checkOutDate || checkOutDate <= checkInDate) {
      setErrorMsg('Check-out date must be after the check-in date.');
      return;
    }
    if (!guestName.trim() || !guestEmail.trim() || !guestPhone.trim()) {
      setErrorMsg('Please fill in Guest Name, Email, and Phone Number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await dashboardApi.reserveHotel({
        hotelName: stay.name,
        city: cityQuery || stay.city,
        category: stay.category,
        isHostel: Boolean(stay.isHostel),
        roomType: activeRoom?.name || activeRoom?.id || 'Standard',
        unitsCount: Number(unitsCount) || 1,
        guestsCount: Number(guestsCount) || 1,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        govIdType,
        govIdNumber: govIdNumber.trim(),
        checkInDate,
        checkOutDate,
        mealPlan,
        paymentMethod,
        promoCode: promoCode.trim(),
      });

      const created = res?.reservation || res;
      if (paymentMethod !== 'Pay at Property' && String(created?.status || '').toUpperCase() === 'PENDING') {
        setPendingPaymentReservation(created);
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      } else {
        setInvoiceEmailSent(Boolean(res?.invoiceEmailSent));
        setConfirmedReservation(created);
        onReservationCreated?.(created);
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'Unable to complete stay reservation. Please verify dates and details.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!stay) return null;

  const isHostel = Boolean(stay.isHostel);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={onClose}
      className="aveora-dialog w-full font-sans text-[#F3F1E9]"
    >
      <div className="w-full rounded-xl bg-[#0B111A] border border-white/[0.14] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[88dvh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#060A10] border-b border-white/[0.08] flex items-start justify-between gap-4 shrink-0">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C8AD80]">
              {isHostel ? <Bed className="w-3.5 h-3.5" /> : <Building2 className="w-3.5 h-3.5" />}
              <span>{isHostel ? 'Hostel & Dormitory Desk' : 'Aveora Stay Reservation'}</span>
            </span>
            <h1 id={titleId} className="font-atelier text-2xl font-normal text-white mt-0.5">
              {stay.name}
            </h1>
            <p className="text-[11px] font-mono text-[#9BA3B2] mt-0.5 capitalize">
              {stay.city} &bull; {stay.category || (isHostel ? 'Hostel & Dormitory' : 'Verified Stay')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stay booking modal"
            className="p-2 rounded-full border border-white/[0.12] text-[#9BA3B2] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {confirmedReservation ? (
          <div className="p-6 overflow-y-auto aveora-scroll space-y-5">
            <div className="py-2 space-y-5">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-[#C8AD80]/15 border border-[#C8AD80]/45 flex items-center justify-center mx-auto text-[#C8AD80]">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="font-atelier text-3xl text-white">
                  {confirmedReservation.status === 'PENDING'
                    ? 'Stay Reserved — Payment Pending'
                    : 'Booking Confirmed'}
                </h2>
                <p className="text-xs font-mono text-[#C8AD80]">
                  Booking ID: {confirmedReservation.bookingReference || confirmedReservation.id}
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#142019] border border-[#91B39A]/35 text-[11px] text-[#91B39A]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>
                    {invoiceEmailSent
                      ? `Tax invoice delivered to ${confirmedReservation.guestEmail || guestEmail}`
                      : `Invoice generated for ${confirmedReservation.guestEmail || guestEmail}`}
                  </span>
                </div>
              </div>

              {/* MMT-Style Tax Invoice Summary */}
              <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] text-xs space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                  <span className="font-mono uppercase tracking-[0.16em] text-[10px] text-[#C8AD80]">
                    Tax Invoice Summary
                  </span>
                  <span className="font-mono text-[10px] text-[#91B39A]">
                    {confirmedReservation.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div>
                    <span className="text-[#858D99] block">Check-In</span>
                    <span className="text-white">{confirmedReservation.checkInDate} ({stay.checkIn || '12:00 PM'})</span>
                  </div>
                  <div>
                    <span className="text-[#858D99] block">Check-Out</span>
                    <span className="text-white">{confirmedReservation.checkOutDate} ({stay.checkOut || '11:00 AM'})</span>
                  </div>
                  <div>
                    <span className="text-[#858D99] block">Room &amp; Plan</span>
                    <span className="text-white">{confirmedReservation.roomType} &bull; {confirmedReservation.mealPlan}</span>
                  </div>
                  <div>
                    <span className="text-[#858D99] block">Payment Mode</span>
                    <span className="text-white">{confirmedReservation.paymentMethod}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.08] space-y-1 font-mono">
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>Base ({confirmedReservation.nights} night/s)</span>
                    <span className="text-white">₹{Number(confirmedReservation.pricing?.baseTotal || 0).toLocaleString('en-IN')}</span>
                  </div>
                  {Number(confirmedReservation.pricing?.mealsTotal || 0) > 0 && (
                    <div className="flex justify-between text-[#9BA3B2]">
                      <span>Meal Plan</span>
                      <span className="text-white">₹{Number(confirmedReservation.pricing.mealsTotal).toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {Number(confirmedReservation.pricing?.discount || 0) > 0 && (
                    <div className="flex justify-between text-[#91B39A]">
                      <span>Promo Discount</span>
                      <span>-₹{Number(confirmedReservation.pricing.discount).toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>GST (12%)</span>
                    <span className="text-white">₹{Number(confirmedReservation.pricing?.taxes || 0).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-white/[0.1] text-sm font-semibold">
                    <span className="text-white">Grand Total</span>
                    <span className="text-[#C8AD80]">
                      ₹{Number(confirmedReservation.pricing?.grandTotal || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.08] flex justify-between text-[10.5px] font-mono">
                  <span className="text-[#858D99]">Check-In Token</span>
                  <span className="text-[#C8AD80] truncate max-w-[230px]">{confirmedReservation.qrCheckInCode}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openHotelInvoicePrint(confirmedReservation)}
                  className="px-4 py-2.5 rounded-full bg-[#142019] hover:bg-[#1a2b21] border border-[#C8AD80]/45 text-[#F3F1E9] text-[11px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#C8AD80]" />
                  <span>Download / Print Invoice</span>
                </button>
                <Link
                  to="/dashboard/bookings"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-full bg-[#060A10] border border-white/[0.16] hover:border-[#C8AD80]/60 text-[#F3F1E9] text-[11px] uppercase tracking-[0.15em]"
                >
                  View in My Bookings
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-full bg-[#C8AD80] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.18em] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
          ) : pendingPaymentReservation ? (
            <div className="p-6 overflow-y-auto aveora-scroll space-y-5">
              <div className="p-4 rounded-lg bg-[#060A10] border border-[#C8AD80]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] block">
                    Payment Pending &bull; {pendingPaymentReservation.bookingReference || pendingPaymentReservation.id}
                  </span>
                  <p className="text-[#C7D0C7] mt-0.5">
                    Complete simulated payment to confirm {pendingPaymentReservation.hotelName || stay.name} ({pendingPaymentReservation.checkInDate} &rarr; {pendingPaymentReservation.checkOutDate}).
                  </p>
                </div>
                <span className="font-mono text-base font-semibold text-[#C8AD80] tabular-nums">
                  ₹{Number(pendingPaymentReservation.pricing?.grandTotal ?? pricingEstimate.grandTotal).toLocaleString('en-IN')}
                </span>
              </div>

              <MockPaymentGateway
                hotelReservation={pendingPaymentReservation}
                payableAmount={pendingPaymentReservation.pricing?.grandTotal ?? pricingEstimate.grandTotal}
                onPaymentSuccess={(data) => {
                  const settled = {
                    ...pendingPaymentReservation,
                    status: 'CONFIRMED',
                    paymentStatus: 'PAID',
                    paymentMethod: data?.payment_method || 'Online Simulated Checkout',
                    paymentTransactionId: data?.payment_id || data?.gateway_ref || '',
                  };
                  setPendingPaymentReservation(null);
                  setConfirmedReservation(settled);
                  onReservationCreated?.(settled);
                  window.dispatchEvent(new CustomEvent('aveora:data-changed'));
                }}
              />

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-full bg-[#060A10] border border-white/[0.14] text-xs text-[#9BA3B2] hover:text-white cursor-pointer"
                >
                  Save Pending Reservation &amp; Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
              <div className="p-6 overflow-y-auto aveora-scroll space-y-5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#142019]/75 border border-[#C8AD80]/25 text-xs">
                <span className="text-[#C7D0C7] text-[11px]">
                  Instant MMT-style booking with email tax invoice &amp; My Bookings sync.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setGuestName(user?.name || 'Aarav Sharma');
                    setGuestEmail(user?.email || 'adityaupadhyay066@gmail.com');
                    setGuestPhone(user?.phone || '9876543210');
                    setMealPlan('Breakfast Included');
                    setPromoCode('AEVORA10');
                    setGovIdType('Aadhaar Card');
                    setGovIdNumber('4829');
                    setPaymentMethod('Pay at Property');
                  }}
                  className="px-3 py-1 rounded-full bg-[#C8AD80]/15 hover:bg-[#C8AD80]/25 border border-[#C8AD80]/45 text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#C8AD80] cursor-pointer"
                >
                  Fill Sample MMT Booking
                </button>
              </div>
              {!isAuthenticated && (
                <div className="p-4 rounded-lg bg-[#142019] border border-[#C8AD80]/35 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[#F3F1E9]">
                    Sign in to submit your reservation directly to `/api/hotels/reserve`.
                  </span>
                  <Link
                    to="/login"
                    className="px-4 py-1.5 rounded-full bg-[#C8AD80] text-[#05080D] font-semibold uppercase tracking-[0.15em] text-[10.5px]"
                  >
                    Sign In
                  </Link>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-md bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Room / Dorm Selection */}
              <fieldset className="space-y-2.5">
                <legend className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C8AD80]">
                  {isHostel ? 'Select Dormitory Bed / Pod Category' : 'Select Room Category'}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {roomOptions.map((room) => {
                    const checked =
                      activeRoom?.id === room.id || activeRoom?.name === room.name;
                    return (
                      <label
                        key={room.id || room.name}
                        className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer block ${
                          checked
                            ? 'bg-[#101927] border-[#C8AD80] shadow-[inset_2px_0_0_#C8AD80]'
                            : 'bg-[#060A10] border-white/[0.1] hover:border-white/[0.24]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="stayRoomType"
                          checked={checked}
                          onChange={() => setSelectedRoomId(room.id || room.name)}
                          className="sr-only"
                        />
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-medium text-white leading-snug">
                            {room.name}
                          </span>
                          <span className="font-mono text-xs text-[#C8AD80] shrink-0">
                            ₹{Number(room.pricePerNight || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#858D99] mt-1">{room.bedType}</p>
                        {room.availableUnits && (
                          <span className="inline-block mt-1.5 text-[10px] font-mono text-[#91B39A]">
                            {room.availableUnits} available
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Dates, Units & Guests */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor={`${baseId}-in`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Check-In *
                  </label>
                  <div className="relative">
                    <input
                      id={`${baseId}-in`}
                      name="checkInDate"
                      type="date"
                      required
                      min={todayISO}
                      value={checkInDate}
                      onClick={openDatePicker}
                      onChange={(e) => {
                        setErrorMsg('');
                        const val = e.target.value;
                        setCheckInDate(val);
                        if (/^\d{4}-\d{2}-\d{2}$/.test(val) && checkOutDate <= val) {
                          setCheckOutDate(addLocalDaysISO(val, 1));
                        }
                      }}
                      className="aveora-date-input w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${baseId}-out`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Check-Out *
                  </label>
                  <input
                    id={`${baseId}-out`}
                    name="checkOutDate"
                    type="date"
                    required
                    min={addLocalDaysISO(checkInDate, 1)}
                    value={checkOutDate}
                    onClick={openDatePicker}
                    onChange={(e) => {
                      setErrorMsg('');
                      setCheckOutDate(e.target.value);
                    }}
                    className="aveora-date-input w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label htmlFor={`${baseId}-units`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    {isHostel ? 'Beds / Pods' : 'Rooms'}
                  </label>
                  <select
                    id={`${baseId}-units`}
                    name="unitsCount"
                    value={unitsCount}
                    onChange={(e) => setUnitsCount(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} {isHostel ? (n === 1 ? 'Bed' : 'Beds') : n === 1 ? 'Room' : 'Rooms'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${baseId}-guests`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Guests
                  </label>
                  <select
                    id={`${baseId}-guests`}
                    name="guestsCount"
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Guest Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor={`${baseId}-name`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Full Name *
                  </label>
                  <input
                    id={`${baseId}-name`}
                    name="guestName"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Lead guest name"
                    value={guestName}
                    onChange={(e) => {
                      setErrorMsg('');
                      setGuestName(e.target.value);
                    }}
                    className="w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  />
                </div>
                <div>
                  <label htmlFor={`${baseId}-email`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Email *
                  </label>
                  <input
                    id={`${baseId}-email`}
                    name="guestEmail"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@domain.com"
                    value={guestEmail}
                    onChange={(e) => {
                      setErrorMsg('');
                      setGuestEmail(e.target.value);
                    }}
                    className="w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  />
                </div>
                <div>
                  <label htmlFor={`${baseId}-phone`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Phone *
                  </label>
                  <input
                    id={`${baseId}-phone`}
                    name="guestPhone"
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="+91 98XXXXXXXX"
                    value={guestPhone}
                    onChange={(e) => {
                      setErrorMsg('');
                      setGuestPhone(e.target.value);
                    }}
                    className="w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
              </div>

              {/* Meal Plan, Promo & Payment */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor={`${baseId}-meal`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Meal Plan
                  </label>
                  <select
                    id={`${baseId}-meal`}
                    name="mealPlan"
                    value={mealPlan}
                    onChange={(e) => setMealPlan(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  >
                    <option value="Room Only">Room Only</option>
                    <option value="Breakfast Included">Breakfast Included (+₹250/guest/nt)</option>
                    <option value="All Meals Included">All Meals Included (+₹750/guest/nt)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={`${baseId}-promo`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Promo Code
                  </label>
                  <input
                    id={`${baseId}-promo`}
                    name="promoCode"
                    type="text"
                    placeholder="AEVORA10 / SUPERSTAY20"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    className="w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono uppercase text-white"
                  />
                  {availableCoupons.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {availableCoupons.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => setPromoCode(c.code)}
                          className="px-1.5 py-0.5 rounded bg-[#C8AD80]/10 border border-[#C8AD80]/30 text-[9.5px] font-mono text-[#C8AD80] hover:bg-[#C8AD80]/20 cursor-pointer"
                          title={c.description || `Apply ${c.code}`}
                        >
                          {c.code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor={`${baseId}-pay`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Payment Mode
                  </label>
                  <select
                    id={`${baseId}-pay`}
                    name="paymentMethod"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  >
                    <option value="Pay at Property">Pay at Property (Instant Confirm)</option>
                    <option value="Online Payment (UPI/Cards)">Online Simulated Payment (Card OTP / UPI / Wallet)</option>
                  </select>
                </div>
              </div>

              {/* Optional Check-In KYC */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${baseId}-idtype`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    Check-In ID Type
                  </label>
                  <select
                    id={`${baseId}-idtype`}
                    name="govIdType"
                    value={govIdType}
                    onChange={(e) => setGovIdType(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                  >
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Voter ID">Voter ID</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={`${baseId}-idnum`} className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#9BA3B2] mb-1">
                    ID Number (masked server-side)
                  </label>
                  <input
                    id={`${baseId}-idnum`}
                    name="govIdNumber"
                    type="text"
                    placeholder="Last 4 digits shown only"
                    value={govIdNumber}
                    onChange={(e) => setGovIdNumber(e.target.value)}
                    className="w-full h-10 px-3 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                  />
                </div>
              </div>

              {/* Authoritative Estimate Box */}
              <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.1] space-y-2 text-xs">
                <div className="flex justify-between text-[#9BA3B2]">
                  <span>
                    Base ({pricingEstimate.nights} night × {unitsCount} {isHostel ? 'bed' : 'unit'} × ₹{pricingEstimate.rate.toLocaleString('en-IN')})
                  </span>
                  <span className="font-mono text-white">₹{pricingEstimate.baseTotal.toLocaleString('en-IN')}</span>
                </div>
                {pricingEstimate.mealsTotal > 0 && (
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>Meal Plan</span>
                    <span className="font-mono text-white">₹{pricingEstimate.mealsTotal.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {pricingEstimate.discount > 0 && (
                  <div className="flex justify-between text-[#91B39A]">
                    <span className="inline-flex items-center gap-1"><Tag className="w-3 h-3" /> Promo Applied</span>
                    <span className="font-mono">-₹{pricingEstimate.discount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#9BA3B2]">
                  <span>GST (12%)</span>
                  <span className="font-mono text-white">₹{pricingEstimate.taxes.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.12]">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#858D99] block">
                      Estimated Total (Server-Authoritative)
                    </span>
                    <span className="font-atelier text-2xl text-[#C8AD80] tabular-nums">
                      ₹{pricingEstimate.grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[#9BA3B2] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C8AD80]" /> Free Cancellation
                  </span>
                </div>
              </div>
              </div>

              <div className="px-6 py-4 bg-[#060A10] border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#858D99] block">
                    Total Payable
                  </span>
                  <span className="font-atelier text-xl text-[#C8AD80] tabular-nums">
                    ₹{pricingEstimate.grandTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-full bg-[#0B111A] border border-white/[0.14] text-xs text-[#B8BEC7] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 rounded-full bg-[#C8AD80] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isSubmitting ? 'Confirming...' : `Confirm ${isHostel ? 'Hostel Bed' : 'Stay'}`}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
      </div>
    </dialog>
  );
}
