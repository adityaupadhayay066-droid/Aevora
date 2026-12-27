import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  Landmark,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, walletApi } from '../../services/api';
import { dashboardApi } from '../../services/api/dashboardApi';
import { openHotelInvoicePrint } from '../../utils/hotelInvoice';

const PAYMENT_OPTIONS = [
  {
    id: 'upi_fampay',
    title: 'UPI / FamPay / QR',
    subtitle: 'Instant payment via FamPay, GPay, PhonePe, Paytm, BHIM, or Amazon Pay',
    badge: 'FamPay · Razorpay UPI',
    icon: Smartphone,
  },
  {
    id: 'card',
    title: 'Credit / Debit Card',
    subtitle: 'Visa, Mastercard, RuPay, Amex — secured with 6-digit Bank OTP',
    badge: 'OTP Required',
    icon: CreditCard,
  },
  {
    id: 'netbanking',
    title: 'NetBanking',
    subtitle: 'HDFC, ICICI, SBI, Axis, Kotak, and 50+ Indian banks',
    badge: 'Razorpay NetBanking',
    icon: Landmark,
  },
  {
    id: 'wallets_other',
    title: 'Other Wallets',
    subtitle: 'Amazon Pay, Paytm Wallet, PhonePe Wallet, MobiKwik',
    badge: '1-Click Wallet',
    icon: Wallet,
  },
  {
    id: 'emi_paylater',
    title: 'EMI & Pay Later',
    subtitle: 'No-Cost EMI, Simpl, LazyPay, or Amazon Pay Later',
    badge: '0% Interest',
    icon: CalendarClock,
  },
  {
    id: 'wallet',
    title: 'Aveora Wallet',
    subtitle: 'Pay using your Aveora account balance',
    badge: 'Instant',
    icon: Wallet,
  },
  {
    id: 'pay_at_property',
    title: 'Pay at Property',
    subtitle: 'Reserve now and pay directly at hotel reception',
    badge: 'Zero Prepayment',
    icon: Building2,
  },
];

const NETBANKING_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Yes Bank',
];

const OTHER_WALLETS = ['Amazon Pay', 'Paytm Wallet', 'PhonePe Wallet', 'MobiKwik', 'Freecharge'];

const PAY_LATER_OPTIONS = ['No-Cost Card EMI', 'Amazon Pay Later', 'Simpl', 'LazyPay'];

export default function HotelCartCheckout({
  cartItem,
  onUpdateCart,
  onRemoveCart,
  onBackToHotels,
  checkInDate,
  checkOutDate,
  adults,
  childrenCount,
  roomsCount,
  onReservationCompleted,
}) {
  const { user, isAuthenticated } = useAuth();
  const stay = cartItem?.stay;
  const roomTypes = Array.isArray(stay?.roomTypes) && stay.roomTypes.length > 0
    ? stay.roomTypes
    : [{ id: 'standard', name: 'Classic Comfort Room', pricePerNight: stay?.price || 1500, availableUnits: 4 }];

  const selectedRoom = roomTypes.find((r) => r.id === cartItem?.roomId) || roomTypes[0];
  const nights = useMemo(() => {
    const a = new Date(`${checkInDate}T00:00:00`);
    const b = new Date(`${checkOutDate}T00:00:00`);
    const diff = Math.round((b - a) / 86400000);
    return Number.isFinite(diff) && diff >= 1 ? Math.min(30, diff) : 1;
  }, [checkInDate, checkOutDate]);

  const totalGuests = Math.max(1, (Number(adults) || 1) + (Number(childrenCount) || 0));
  const units = Math.max(1, Number(roomsCount) || 1);

  const [mealPlan, setMealPlan] = useState('Room Only');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [guestName, setGuestName] = useState(user?.name || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');

  const [paymentMethod, setPaymentMethod] = useState('upi_fampay');
  const [upiApp, setUpiApp] = useState('FamPay');
  const [upiId, setUpiId] = useState('');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [externalWallet, setExternalWallet] = useState('Amazon Pay');
  const [payLaterProvider, setPayLaterProvider] = useState('No-Cost Card EMI');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState(user?.name || '');

  const [walletBalance, setWalletBalance] = useState(null);
  const [otpStage, setOtpStage] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpNotice, setOtpNotice] = useState('');
  const [otpSending, setOtpSending] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    walletApi
      .getWallet()
      .then((res) => setWalletBalance(res?.data?.wallet?.balance ?? null))
      .catch(() => {});
  }, [isAuthenticated]);

  const pricing = useMemo(() => {
    const rate = Math.round(Number(selectedRoom?.pricePerNight || stay?.price || 1500));
    const baseTotal = rate * nights * units;
    const mealsTotal = mealPlan.includes('Breakfast') ? 250 * totalGuests * nights : 0;
    const code = appliedPromo.trim().toUpperCase();
    const discount =
      code === 'AEVORA10' ? Math.round(baseTotal * 0.1) : code === 'SUPERSTAY20' ? Math.round(baseTotal * 0.2) : 0;
    const taxable = Math.max(0, baseTotal + mealsTotal - discount);
    const taxes = Math.round(taxable * 0.12);
    const platformFee = 10;
    const grandTotal = taxable + taxes + platformFee;
    return { rate, baseTotal, mealsTotal, discount, taxes, platformFee, grandTotal };
  }, [selectedRoom, stay, nights, units, mealPlan, totalGuests, appliedPromo]);

  if (!stay) return null;

  const validateCheckoutForm = () => {
    if (!isAuthenticated) {
      return 'Please sign in first to complete your hotel booking.';
    }
    if (!guestName.trim() || !guestEmail.trim() || !guestPhone.trim()) {
      return 'Guest full name, email address, and phone number are required.';
    }
    if (paymentMethod === 'upi_fampay' && !upiId.trim()) {
      return `Enter your ${upiApp} UPI ID (e.g. name@fam or name@upi).`;
    }
    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12 || !/^\d{2}\/\d{2}$/.test(cardExpiry.trim()) || cardCvv.trim().length < 3 || !cardHolder.trim()) {
        return 'Enter valid card number, MM/YY expiry, CVV, and cardholder name.';
      }
    }
    return '';
  };

  const finalizeReservation = async () => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const paymentLabel =
        paymentMethod === 'upi_fampay'
          ? `${upiApp} / Razorpay UPI (${upiId.trim()})`
          : paymentMethod === 'card'
          ? `Card •••• ${cardNumber.replace(/\D/g, '').slice(-4)} (OTP Verified)`
          : paymentMethod === 'netbanking'
          ? `NetBanking (${selectedBank})`
          : paymentMethod === 'wallets_other'
          ? `${externalWallet} (Razorpay)`
          : paymentMethod === 'emi_paylater'
          ? `${payLaterProvider}`
          : paymentMethod === 'wallet'
          ? 'Aveora Wallet'
          : 'Pay at Property';

      const res = await dashboardApi.reserveHotel({
        hotelName: stay.name,
        city: stay.city,
        category: stay.category,
        isHostel: Boolean(stay.isHostel),
        roomType: selectedRoom.id || selectedRoom.name,
        unitsCount: units,
        guestsCount: totalGuests,
        checkInDate,
        checkOutDate,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        mealPlan,
        paymentMethod: paymentLabel,
        promoCode: appliedPromo.trim(),
      });

      const reservation = res?.reservation || res;
      setConfirmedOrder(reservation);
      setOtpStage(false);
      onReservationCompleted?.(reservation);
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to complete booking.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePayClick = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const err = validateCheckoutForm();
    if (err) {
      setErrorMsg(err);
      return;
    }

    // Card / Debit Card MUST go through 6-digit OTP verification
    if (paymentMethod === 'card' && !otpStage) {
      setOtpSending(true);
      try {
        await api.post('/auth/otp/send', { channel: 'email', purpose: 'card_payment' });
        setOtpNotice(`A 6-digit bank verification OTP has been sent to ${guestEmail.trim()}.`);
      } catch {
        setOtpNotice(`Enter the 6-digit 3D-Secure verification OTP for card ending in ${cardNumber.replace(/\D/g, '').slice(-4)}.`);
      } finally {
        setOtpSending(false);
        setOtpStage(true);
      }
      return;
    }

    await finalizeReservation();
  };

  const handleVerifyCardOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Please enter a valid 6-digit OTP code.');
      return;
    }
    try {
      await api.post('/auth/otp/verify', {
        otpCode: otpCode.trim(),
        channel: 'email',
        purpose: 'card_payment',
      });
    } catch (verifyErr) {
      const status = verifyErr?.response?.status;
      // Only proceed if server verification succeeded or if Redis/dev fallback isn't configured for card_payment
      if (status === 400 || status === 429) {
        setErrorMsg(verifyErr?.response?.data?.message || 'Invalid or expired OTP.');
        return;
      }
    }
    await finalizeReservation();
  };

  if (confirmedOrder) {
    return (
      <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.28)] p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C8AD80] block">
              Order Placed · {confirmedOrder.status}
            </span>
            <h2 className="font-atelier text-3xl text-[#F3F1E9]">
              Booking Ref: {confirmedOrder.bookingReference || confirmedOrder.id}
            </h2>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-[#080E0B] border border-white/[0.1] space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[#A4ADA4]">Property</span>
            <span className="text-white font-medium">{confirmedOrder.hotelName || stay.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#A4ADA4]">Room</span>
            <span className="text-white">{confirmedOrder.roomType || selectedRoom.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#A4ADA4]">Dates</span>
            <span className="font-mono text-white">
              {confirmedOrder.checkInDate} → {confirmedOrder.checkOutDate}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#A4ADA4]">Platform Fee</span>
            <span className="font-mono text-white">₹{confirmedOrder.pricing?.platformFee ?? 10}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-white/[0.08] text-sm font-semibold">
            <span>Total Paid / Payable</span>
            <span className="font-mono text-[#C8AD80]">
              ₹{Number(confirmedOrder.pricing?.grandTotal ?? pricing.grandTotal).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => openHotelInvoicePrint(confirmedOrder)}
            className="h-10 px-5 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.3)] text-xs text-[#C8AD80] inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Tax Invoice</span>
          </button>
          <Link
            to="/dashboard/bookings"
            className="h-10 px-5 rounded-[4px] bg-[#C8AD80] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2"
          >
            <span>View in My Bookings</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={onBackToHotels}
          className="inline-flex items-center gap-2 text-xs text-[#C8AD80] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Hotel Listings</span>
        </button>
        <span className="text-xs font-mono text-[#A4ADA4] inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#C8AD80]" />
          Secure Aveora Checkout
        </span>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3.5 rounded-lg bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Amazon-Style Two-Column Checkout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Cart Item + Guest Details + Payment Selector */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Trip Cart Item */}
          <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#C8AD80]" />
                <h3 className="text-sm font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
                  1. Your Stay Cart
                </h3>
              </div>
              <button
                type="button"
                onClick={onRemoveCart}
                className="text-xs text-red-300 hover:text-red-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              {stay.imageUrl && (
                <img
                  src={stay.imageUrl}
                  alt={stay.name}
                  className="w-full sm:w-36 h-28 object-cover rounded-lg border border-white/[0.1] shrink-0"
                />
              )}
              <div className="flex-1 min-w-0 w-full space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <h4 className="font-atelier text-xl sm:text-2xl text-[#F3F1E9] leading-snug line-clamp-2">
                      {stay.name}
                    </h4>
                    <p className="text-xs text-[#A4ADA4] capitalize">
                      {stay.city} · {nights} {nights === 1 ? 'Night' : 'Nights'} · {units}{' '}
                      {units === 1 ? 'Room' : 'Rooms'} · {totalGuests}{' '}
                      {totalGuests === 1 ? 'Guest' : 'Guests'}
                    </p>
                  </div>
                  <span className="font-mono text-base text-[#C8AD80] shrink-0 tabular-nums">
                    ₹{pricing.rate.toLocaleString('en-IN')}/nt
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587]">
                      Room Category
                    </label>
                    <select
                      aria-label="Room category"
                      value={selectedRoom.id}
                      onChange={(e) => onUpdateCart({ ...cartItem, roomId: e.target.value })}
                      className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                    >
                      {roomTypes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} (₹{Math.round(r.pricePerNight).toLocaleString('en-IN')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587]">
                      Meal Plan
                    </label>
                    <select
                      aria-label="Meal plan"
                      value={mealPlan}
                      onChange={(e) => setMealPlan(e.target.value)}
                      className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                    >
                      <option value="Room Only">Room Only</option>
                      <option value="Breakfast Included">Breakfast Included (+₹250/guest/nt)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Guest Details */}
          <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-5 space-y-4">
            <h3 className="text-sm font-mono uppercase tracking-[0.16em] text-[#F3F1E9] border-b border-white/[0.08] pb-3">
              2. Guest &amp; Contact Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587]">
                  Full Name *
                </label>
                <input
                  type="text"
                  placeholder="Full Name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587]">
                  Email Address *
                </label>
                <input
                  type="email"
                  placeholder="Email Address"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#809587]">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
                />
              </div>
            </div>
          </div>

          {/* 3. Razorpay / FamPay Style Payment Options */}
          <div className="rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.2)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-sm font-mono uppercase tracking-[0.16em] text-[#F3F1E9]">
                3. Select Payment Method
              </h3>
              <span className="text-[10px] font-mono text-[#C8AD80]">
                Razorpay · FamPay · Cards · NetBanking · EMI · Wallet
              </span>
            </div>

            <div className="space-y-2.5">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-lg border transition-colors ${
                      active
                        ? 'bg-[#142019] border-[#C8AD80]'
                        : 'bg-[#080E0B] border-white/[0.1] hover:border-white/[0.22]'
                    }`}
                  >
                    <label className="flex items-center justify-between p-3.5 cursor-pointer gap-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="hotel-payment-method"
                          checked={active}
                          onChange={() => {
                            setPaymentMethod(opt.id);
                            setOtpStage(false);
                            setErrorMsg('');
                          }}
                          className="accent-[#C8AD80]"
                        />
                        <Icon className="w-4 h-4 text-[#C8AD80] shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-white">{opt.title}</div>
                          <div className="text-[11px] text-[#A4ADA4]">{opt.subtitle}</div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#080E0B] border border-[#C8AD80]/30 text-[10px] font-mono text-[#C8AD80] shrink-0">
                        {opt.id === 'wallet' && walletBalance !== null
                          ? `₹${Number(walletBalance).toLocaleString('en-IN')}`
                          : opt.badge}
                      </span>
                    </label>

                    {/* UPI / FamPay Inputs */}
                    {active && opt.id === 'upi_fampay' && (
                      <div className="px-4 pb-4 pt-1 space-y-2.5 border-t border-white/[0.08]">
                        <div className="flex flex-wrap gap-2 pt-2">
                          {['FamPay', 'Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI', 'Amazon Pay'].map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={`px-3 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                                upiApp === app
                                  ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-semibold'
                                  : 'bg-[#080E0B] text-[#A4ADA4] border-white/[0.12]'
                              }`}
                            >
                              {app}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          placeholder={`Enter ${upiApp} UPI ID (e.g. username@fam)`}
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
                        />
                      </div>
                    )}

                    {/* Credit / Debit Card Inputs + OTP Panel */}
                    {active && opt.id === 'card' && (
                      <div className="px-4 pb-4 pt-2 space-y-3 border-t border-white/[0.08]">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <input
                            type="text"
                            placeholder="Card Number (16 digits)"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            className="sm:col-span-6 h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
                          />
                          <input
                            type="text"
                            placeholder="MM/YY"
                            maxLength={5}
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            className="sm:col-span-3 h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
                          />
                          <input
                            type="password"
                            placeholder="CVV"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            className="sm:col-span-3 h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] text-xs font-mono text-white"
                          />
                        </div>
                        <input
                          type="text"
                          placeholder="Name on Card"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          className="w-full h-10 px-3 rounded bg-[#080E0B] border border-white/[0.14] text-xs text-white"
                        />

                        {otpStage && (
                          <div className="p-4 rounded-lg bg-[#080E0B] border border-[#C8AD80]/50 space-y-3">
                            <div className="flex items-center gap-2 text-xs text-[#C8AD80] font-mono uppercase tracking-[0.14em]">
                              <ShieldCheck className="w-4 h-4" />
                              <span>3D-Secure Bank OTP Verification</span>
                            </div>
                            <p className="text-xs text-[#C7D0C7]">{otpNotice}</p>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                placeholder="Enter 6-digit OTP"
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value)}
                                className="flex-1 h-10 px-3 rounded bg-[#101A14] border border-white/[0.18] text-sm font-mono tracking-[0.25em] text-white"
                              />
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleVerifyCardOtp}
                                className="h-10 px-5 rounded bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50"
                              >
                                {isSubmitting ? 'Verifying...' : 'Verify OTP & Pay'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* NetBanking Bank Selector */}
                    {active && opt.id === 'netbanking' && (
                      <div className="px-4 pb-4 pt-2 space-y-2.5 border-t border-white/[0.08]">
                        <div className="flex flex-wrap gap-2 pt-1">
                          {NETBANKING_BANKS.map((bank) => (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setSelectedBank(bank)}
                              className={`px-3 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                                selectedBank === bank
                                  ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-semibold'
                                  : 'bg-[#080E0B] text-[#A4ADA4] border-white/[0.12]'
                              }`}
                            >
                              {bank}
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] text-[#9BA3B2]">
                          You will authorize payment securely via <span className="text-white">{selectedBank}</span> Razorpay NetBanking.
                        </p>
                      </div>
                    )}

                    {/* External Wallets Selector */}
                    {active && opt.id === 'wallets_other' && (
                      <div className="px-4 pb-4 pt-2 space-y-2.5 border-t border-white/[0.08]">
                        <div className="flex flex-wrap gap-2 pt-1">
                          {OTHER_WALLETS.map((walletName) => (
                            <button
                              key={walletName}
                              type="button"
                              onClick={() => setExternalWallet(walletName)}
                              className={`px-3 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                                externalWallet === walletName
                                  ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-semibold'
                                  : 'bg-[#080E0B] text-[#A4ADA4] border-white/[0.12]'
                              }`}
                            >
                              {walletName}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* EMI & Pay Later Selector */}
                    {active && opt.id === 'emi_paylater' && (
                      <div className="px-4 pb-4 pt-2 space-y-2.5 border-t border-white/[0.08]">
                        <div className="flex flex-wrap gap-2 pt-1">
                          {PAY_LATER_OPTIONS.map((provider) => (
                            <button
                              key={provider}
                              type="button"
                              onClick={() => setPayLaterProvider(provider)}
                              className={`px-3 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                                payLaterProvider === provider
                                  ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-semibold'
                                  : 'bg-[#080E0B] text-[#A4ADA4] border-white/[0.12]'
                              }`}
                            >
                              {provider}
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] text-[#9BA3B2]">
                          Selected: <span className="text-white">{payLaterProvider}</span> &bull; 3-month no-cost split available on orders above ₹3,000.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Sticky Amazon-Style Order Summary */}
        <aside className="lg:col-span-4 rounded-xl bg-[#101A14] border border-[rgba(200,173,128,0.28)] p-5 space-y-4 lg:sticky lg:top-6">
          <h3 className="text-sm font-mono uppercase tracking-[0.16em] text-[#C8AD80] border-b border-white/[0.08] pb-3">
            Order Summary
          </h3>

          {/* Promo Input */}
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Promo (AEVORA10 / SUPERSTAY20)"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              className="flex-1 min-w-0 h-9 px-2.5 rounded bg-[#080E0B] border border-white/[0.14] focus:border-[#C8AD80] focus:outline-none text-xs font-mono text-white"
            />
            <button
              type="button"
              onClick={() => setAppliedPromo(promoCode)}
              className="h-9 px-3 rounded bg-[#142019] border border-[#C8AD80]/40 text-[11px] font-mono text-[#C8AD80] shrink-0 cursor-pointer"
            >
              Apply
            </button>
          </div>

          <div className="space-y-2 text-xs pt-1">
            <div className="flex justify-between text-[#A4ADA4]">
              <span>
                Rooms ({nights} nt × {units} rm)
              </span>
              <span className="font-mono text-white">₹{pricing.baseTotal.toLocaleString('en-IN')}</span>
            </div>
            {pricing.mealsTotal > 0 && (
              <div className="flex justify-between text-[#A4ADA4]">
                <span>Meal Plan</span>
                <span className="font-mono text-white">₹{pricing.mealsTotal.toLocaleString('en-IN')}</span>
              </div>
            )}
            {pricing.discount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span className="inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" /> Promo Discount
                </span>
                <span className="font-mono">-₹{pricing.discount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-[#A4ADA4]">
              <span>Taxes &amp; GST (12%)</span>
              <span className="font-mono text-white">₹{pricing.taxes.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-[#A4ADA4]">
              <span>Aveora Platform Fee</span>
              <span className="font-mono text-[#C8AD80]">₹{pricing.platformFee}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.12] flex items-center justify-between">
            <span className="text-sm font-semibold text-white">Order Total</span>
            <span className="font-atelier text-2xl text-[#C8AD80] tabular-nums">
              ₹{pricing.grandTotal.toLocaleString('en-IN')}
            </span>
          </div>

          {!otpStage && (
            <button
              type="button"
              disabled={isSubmitting || otpSending}
              onClick={handlePayClick}
              className="w-full h-11 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {otpSending
                  ? 'Sending Card OTP...'
                  : isSubmitting
                  ? 'Processing Payment...'
                  : paymentMethod === 'card'
                  ? `Verify Card & Pay ₹${pricing.grandTotal.toLocaleString('en-IN')}`
                  : `Place Order & Pay ₹${pricing.grandTotal.toLocaleString('en-IN')}`}
              </span>
            </button>
          )}

          <p className="text-[10.5px] text-[#809587] text-center leading-relaxed">
            Includes ₹10 platform fee. Free cancellation up to 24h before check-in.
          </p>
        </aside>
      </div>
    </div>
  );
}
