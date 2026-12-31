import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';
import { transportApi, walletApi } from '../services/api';
import { getSafeExternalUrl } from '../utils/safeUrl';
import { useAuth } from '../context/AuthContext';
import { SkeletonBlock } from '../components/ui/Skeleton';
import TransportOverview from '../components/transport/detail/TransportOverview';
import JourneyTimeline from '../components/transport/detail/JourneyTimeline';
import BookingSummaryBar from '../components/transport/detail/BookingSummaryBar';

function DetailPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#05080D] pt-24 sm:pt-28 pb-28">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <SkeletonBlock className="h-4 w-44" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-lg bg-[#0B111A] border border-white/[0.08] overflow-hidden">
              <SkeletonBlock className="h-44 w-full rounded-none" />
              <div className="p-6 space-y-4">
                <SkeletonBlock className="h-7 w-3/4" />
                <SkeletonBlock className="h-12 w-full" />
              </div>
            </div>
            <div className="rounded-lg bg-[#0B111A] border border-white/[0.08] p-6 space-y-4">
              <SkeletonBlock className="h-4 w-40" />
              <SkeletonBlock className="h-10 w-full" />
              <SkeletonBlock className="h-10 w-full" />
              <SkeletonBlock className="h-10 w-full" />
            </div>
          </div>
          <div className="lg:col-span-7 rounded-lg bg-[#0B111A] border border-white/[0.08] p-6 sm:p-8 space-y-6">
            <SkeletonBlock className="h-6 w-48" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SkeletonBlock className="h-11 w-full" />
              <SkeletonBlock className="h-11 w-full" />
            </div>
            <SkeletonBlock className="h-11 w-full" />
            <SkeletonBlock className="h-28 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TransportServiceDetailPage() {
  const { serviceId } = useParams();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();

  const todayISO = new Date().toISOString().slice(0, 10);
  const initialDate = searchParams.get('date') || todayISO;
  const initialPax = Math.max(1, Math.min(8, Number(searchParams.get('passengers')) || 1));

  const [service, setService] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [travelDate, setTravelDate] = useState(initialDate);
  const [selectedClass, setSelectedClass] = useState('');
  const [passengerList, setPassengerList] = useState(() =>
    Array.from({ length: initialPax }, (_, idx) => ({
      name: idx === 0 ? user?.name || '' : '',
      age: 28,
      gender: 'Other',
    }))
  );
  const [fieldErrors, setFieldErrors] = useState({});

  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [createdBooking, setCreatedBooking] = useState(null);
  const [walletBalance, setWalletBalance] = useState(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMsg('');
    transportApi
      .getServiceById(serviceId)
      .then((res) => {
        if (!active) return;
        const svc = res?.service || null;
        setService(svc);
        if (svc?.fares?.length) {
          setSelectedClass(svc.fares[0].seat_class);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err?.response?.data?.message || 'Unable to load transport service details.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serviceId]);

  useEffect(() => {
    if (!isAuthenticated) return;
    walletApi
      .getWallet()
      .then((res) => setWalletBalance(res?.data?.wallet?.balance ?? null))
      .catch(() => {});
  }, [isAuthenticated]);

  const handlePaxCountChange = (count) => {
    const n = Math.max(1, Math.min(8, Number(count) || 1));
    setFieldErrors({});
    setPassengerList((prev) => {
      if (n === prev.length) return prev;
      if (n < prev.length) return prev.slice(0, n);
      return [
        ...prev,
        ...Array.from({ length: n - prev.length }, () => ({ name: '', age: 28, gender: 'Other' })),
      ];
    });
  };

  const updatePassengerField = (idx, field, value) => {
    setPassengerList((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
    const errKey = `${idx}.${field}`;
    if (fieldErrors[errKey]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[errKey];
        return next;
      });
    }
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setBookingError('');
    setPaymentMessage('');

    const nextErrors = {};
    if (!travelDate || travelDate < todayISO) {
      nextErrors.travelDate = 'Please select today or a future travel date.';
    }
    passengerList.forEach((p, idx) => {
      if (!p.name.trim()) {
        nextErrors[`${idx}.name`] = 'Full name is required.';
      }
      const ageNum = Number(p.age);
      if (!Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
        nextErrors[`${idx}.age`] = 'Age must be between 1 and 120.';
      }
    });

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setBookingError('Please fix the highlighted passenger and booking details below.');
      return;
    }

    setFieldErrors({});
    setIsBooking(true);
    try {
      const res = await transportApi.createBooking({
        service_id: service.id,
        travel_date: travelDate,
        seat_class: selectedClass || 'Standard',
        passenger_details: passengerList.map((p) => ({
          name: p.name.trim(),
          age: Number(p.age),
          gender: p.gender,
        })),
      });
      setCreatedBooking(res?.booking || null);
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setBookingError(err?.response?.data?.message || 'Unable to create transport booking.');
    } finally {
      setIsBooking(false);
    }
  };

  const handleWalletPay = async () => {
    if (!createdBooking?.id) return;
    setPaymentBusy(true);
    setBookingError('');
    try {
      const res = await transportApi.payBookingWithWallet(createdBooking.id);
      setCreatedBooking(res?.booking || createdBooking);
      if (res?.wallet?.balance !== undefined) setWalletBalance(res.wallet.balance);
      setPaymentMessage(res?.message || 'Booking confirmed & paid via Aveora Wallet.');
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
    } catch (err) {
      setBookingError(err?.response?.data?.message || 'Wallet payment failed.');
    } finally {
      setPaymentBusy(false);
    }
  };

  const handleDemoGatewayConfirm = async () => {
    if (!createdBooking?.id) return;
    setPaymentBusy(true);
    setBookingError('');
    try {
      const ref = `PG-${Date.now()}`;
      const res = await transportApi.confirmBookingPayment(createdBooking.id, ref);
      setCreatedBooking(res?.booking || createdBooking);
      setPaymentMessage(res?.message || 'Payment verified & booking confirmed.');
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
    } catch (err) {
      setBookingError(err?.response?.data?.message || 'Payment verification failed.');
    } finally {
      setPaymentBusy(false);
    }
  };

  if (isLoading) return <DetailPageSkeleton />;

  if (errorMsg || !service) {
    return (
      <div className="min-h-[75vh] pt-28 pb-16 bg-[#05080D] text-white px-4">
        <div className="max-w-lg mx-auto rounded-lg bg-[#0B111A] border border-white/[0.08] p-8 text-center space-y-4">
          <AlertCircle className="w-9 h-9 text-red-400 mx-auto" />
          <h1 className="font-atelier text-3xl text-white">Service Unavailable</h1>
          <p className="text-xs text-[#9BA3B2] leading-relaxed">
            {errorMsg || 'The requested transport service could not be found.'}
          </p>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 h-10 px-5 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Transport Search</span>
          </Link>
        </div>
      </div>
    );
  }

  const activeFare =
    (service.fares || []).find((f) => f.seat_class === selectedClass) ||
    service.fares?.[0] || {
      seat_class: 'Standard',
      base_price: service.base_fare,
      taxes: service.taxes || 0,
      total_price: service.total_price || service.base_fare,
    };

  const paxCount = passengerList.length;
  const totalBase = Math.round(Number(activeFare.base_price) * paxCount);
  const totalTaxes = Math.round(Number(activeFare.taxes) * paxCount);
  const grandTotal = Math.round(Number(activeFare.total_price) * paxCount);
  const showBottomBar = service.is_bookable && !createdBooking;

  return (
    <div
      className={`min-h-screen bg-[#05080D] text-white pt-24 sm:pt-28 ${
        showBottomBar ? 'pb-36 sm:pb-28' : 'pb-20'
      }`}
    >
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Back Breadcrumb */}
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/book"
            className="inline-flex items-center gap-2 text-xs text-[#9BA3B2] hover:text-[#C7AD85] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Transport Search</span>
          </Link>
          <span className="text-[11px] text-[#8E96A3] hidden sm:inline">
            Secure Reservation &middot; Verified Aveora Checkout
          </span>
        </div>

        {/* Wide Split-Screen Layout (42:58 ratio) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT COLUMN (42%): Transport Overview + Dynamic Vehicle Visual + Journey Timeline */}
          <div className="lg:col-span-5 space-y-5">
            <TransportOverview service={service} />
            <JourneyTimeline service={service} />
          </div>

          {/* RIGHT COLUMN (58%): Passenger Form / Enquiry / Confirmation & Payment */}
          <div className="lg:col-span-7">
            {createdBooking ? (
              <section className="rounded-lg bg-[#0B111A] border border-white/[0.08] p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-3.5 pb-5 border-b border-white/[0.08]">
                  <div className="w-10 h-10 rounded-full bg-[#132219] border border-[#91B39A]/35 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-[#91B39A]" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#91B39A]">
                      {createdBooking.booking_status} &middot; {createdBooking.payment_status}
                    </div>
                    <h2 className="font-atelier text-2xl sm:text-3xl text-white">
                      Booking Reference: <span className="font-mono text-[#C7AD85]">{createdBooking.booking_reference}</span>
                    </h2>
                  </div>
                </div>

                {paymentMessage && (
                  <div className="p-3.5 rounded-md bg-[#112017] border border-[#91B39A]/35 text-xs text-[#BCE0C5]">
                    {paymentMessage}
                  </div>
                )}

                {bookingError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-md bg-[#1A0D10] border border-red-500/35 text-xs text-red-200 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>{bookingError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-white/[0.08] text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[#8E96A3] block">Travel Date</span>
                    <span className="font-mono text-white">{createdBooking.travel_date}</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[#8E96A3] block">Class</span>
                    <span className="text-white">{createdBooking.seat_class}</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-[#8E96A3] block">Passengers</span>
                    <span className="font-mono text-white">{createdBooking.passenger_count}</span>
                  </div>
                  <div className="space-y-0.5 sm:text-right">
                    <span className="text-[#8E96A3] block">Total Amount</span>
                    <span className="font-mono text-base font-semibold text-[#C7AD85] tabular-nums">
                      ₹{Number(createdBooking.total_amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {createdBooking.payment_status !== 'Paid' && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-white">Complete Payment</h3>
                    <button
                      type="button"
                      disabled={paymentBusy}
                      onClick={handleWalletPay}
                      className="w-full h-11 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>
                        {paymentBusy
                          ? 'Processing...'
                          : `Pay via Aveora Wallet${
                              walletBalance !== null
                                ? ` (Balance: ₹${Number(walletBalance).toLocaleString('en-IN')})`
                                : ''
                            }`}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={paymentBusy}
                      onClick={handleDemoGatewayConfirm}
                      className="w-full h-10 rounded bg-[#070B11] hover:border-[#C7AD85]/60 border border-white/[0.14] text-xs text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <CreditCard className="w-4 h-4 text-[#C7AD85]" />
                      <span>Verify Gateway Payment</span>
                    </button>
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <Link
                    to={`/book?to=${encodeURIComponent(
                      service.route?.destination_city?.city_name || service.arrival_location || 'Manali'
                    )}&date=${encodeURIComponent(createdBooking.travel_date || '')}&passengers=${
                      createdBooking.passenger_count || 1
                    }&step=2`}
                    className="flex-1 h-11 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Continue to Hotel Booking</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    to="/dashboard/bookings"
                    className="flex-1 h-11 rounded bg-[#070B11] hover:border-white/[0.28] border border-white/[0.14] text-xs text-[#E5E7EB] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Ticket className="w-4 h-4 text-[#C7AD85]" />
                    <span>View in My Bookings</span>
                  </Link>
                </div>
              </section>
            ) : !service.is_bookable ? (
              <section className="rounded-lg bg-[#0B111A] border border-white/[0.08] p-6 sm:p-8 space-y-5">
                <div className="space-y-1.5 border-b border-white/[0.08] pb-4">
                  <span className="text-xs font-medium text-[#C7AD85]">Enquiry &amp; External Charter</span>
                  <h2 className="font-atelier text-2xl sm:text-3xl text-white">Direct Operator Booking</h2>
                </div>
                <p className="text-sm text-[#9BA3B2] leading-relaxed">
                  This service is enquiry-only. Contact the operator directly to confirm live vehicle availability and dispatch timing.
                </p>
                <div className="flex items-center justify-between py-4 border-y border-white/[0.08] text-sm">
                  <span className="text-[#9BA3B2]">Estimated Fare</span>
                  <span className="font-mono text-xl font-semibold text-[#C7AD85] tabular-nums">
                    ₹{grandTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {getSafeExternalUrl(service.operator?.website) ? (
                  <a
                    href={getSafeExternalUrl(service.operator.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 px-6 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold items-center justify-center gap-2 transition-colors"
                  >
                    <span>Proceed to Operator Website</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <p className="text-xs text-[#8E96A3]">
                    Contact helpline details listed in operator records to request a quote.
                  </p>
                )}
              </section>
            ) : (
              <form
                id="transport-booking-form"
                onSubmit={handleCreateBooking}
                noValidate
                className="rounded-lg bg-[#0B111A] border border-white/[0.08] p-6 sm:p-8 space-y-7"
              >
                {/* Section 1: Booking Details */}
                <div className="space-y-4">
                  <div className="border-b border-white/[0.08] pb-3">
                    <h2 className="font-atelier text-2xl text-white">Booking Details</h2>
                    <p className="text-xs text-[#8E96A3] mt-0.5">
                      Choose your travel date, passenger count, and preferred seat or cabin class.
                    </p>
                  </div>

                  {bookingError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-md bg-[#1A0D10] border border-red-500/35 text-xs text-red-200 flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="bk-travel-date" className="block text-xs font-medium text-[#D1D5DB]">
                        Travel Date
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-[#8E96A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="bk-travel-date"
                          type="date"
                          min={todayISO}
                          value={travelDate}
                          onChange={(e) => {
                            setTravelDate(e.target.value);
                            if (fieldErrors.travelDate) {
                              setFieldErrors((prev) => ({ ...prev, travelDate: undefined }));
                            }
                          }}
                          className={`aveora-date-input w-full h-11 pl-10 pr-3 rounded-md bg-[#070B11] border text-sm font-mono text-white focus:outline-none transition-colors ${
                            fieldErrors.travelDate
                              ? 'border-red-500/60 focus:border-red-400'
                              : 'border-white/[0.12] focus:border-[#C7AD85]'
                          }`}
                        />
                      </div>
                      {fieldErrors.travelDate && (
                        <p className="text-[11px] text-red-300">{fieldErrors.travelDate}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="bk-pax-count" className="block text-xs font-medium text-[#D1D5DB]">
                        Passengers
                      </label>
                      <div className="relative">
                        <Users className="w-4 h-4 text-[#8E96A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          id="bk-pax-count"
                          value={paxCount}
                          onChange={(e) => handlePaxCountChange(e.target.value)}
                          className="w-full h-11 pl-10 pr-3 rounded-md bg-[#070B11] border border-white/[0.12] focus:border-[#C7AD85] focus:outline-none text-sm text-white transition-colors"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? 'Passenger' : 'Passengers'}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {(service.fares || []).length > 0 && (
                    <div className="space-y-1.5">
                      <label htmlFor="bk-seat-class" className="block text-xs font-medium text-[#D1D5DB]">
                        Seat / Cabin Class
                      </label>
                      <select
                        id="bk-seat-class"
                        value={selectedClass}
                        onChange={(e) => setSelectedClass(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-md bg-[#070B11] border border-white/[0.12] focus:border-[#C7AD85] focus:outline-none text-sm text-white transition-colors"
                      >
                        {service.fares.map((f) => (
                          <option key={f.id || f.seat_class} value={f.seat_class}>
                            {f.seat_class} — ₹{Math.round(f.total_price).toLocaleString('en-IN')} / passenger
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Section 2: Passenger Information */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                    <div>
                      <h2 className="font-atelier text-2xl text-white">Passenger Information</h2>
                      <p className="text-xs text-[#8E96A3] mt-0.5">
                        Enter details matching government-issued ID for all travellers.
                      </p>
                    </div>
                    <span className="text-xs text-[#9BA3B2] font-mono">
                      {paxCount} {paxCount === 1 ? 'Traveller' : 'Travellers'}
                    </span>
                  </div>

                  <div className="divide-y divide-white/[0.08]">
                    {passengerList.map((pax, idx) => {
                      const nameErr = fieldErrors[`${idx}.name`];
                      const ageErr = fieldErrors[`${idx}.age`];

                      return (
                        <div key={idx} className="py-5 first:pt-1 last:pb-1 space-y-3.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-[#C7AD85]">
                              Passenger {idx + 1}
                              {idx === 0 ? ' (Primary Contact)' : ''}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                            <div className="sm:col-span-6 space-y-1">
                              <label
                                htmlFor={`pax-name-${idx}`}
                                className="block text-xs text-[#9BA3B2]"
                              >
                                Full Name
                              </label>
                              <input
                                id={`pax-name-${idx}`}
                                type="text"
                                required
                                placeholder="e.g. Aarav Sharma"
                                value={pax.name}
                                onChange={(e) => updatePassengerField(idx, 'name', e.target.value)}
                                className={`w-full h-11 px-3.5 rounded-md bg-[#070B11] border text-sm text-white placeholder:text-[#555E6D] focus:outline-none transition-colors ${
                                  nameErr
                                    ? 'border-red-500/60 focus:border-red-400'
                                    : 'border-white/[0.12] focus:border-[#C7AD85]'
                                }`}
                              />
                              {nameErr && <p className="text-[11px] text-red-300">{nameErr}</p>}
                            </div>

                            <div className="sm:col-span-3 space-y-1">
                              <label
                                htmlFor={`pax-age-${idx}`}
                                className="block text-xs text-[#9BA3B2]"
                              >
                                Age
                              </label>
                              <input
                                id={`pax-age-${idx}`}
                                type="number"
                                min={1}
                                max={120}
                                required
                                placeholder="28"
                                value={pax.age}
                                onChange={(e) => updatePassengerField(idx, 'age', e.target.value)}
                                className={`w-full h-11 px-3.5 rounded-md bg-[#070B11] border text-sm font-mono text-white focus:outline-none transition-colors ${
                                  ageErr
                                    ? 'border-red-500/60 focus:border-red-400'
                                    : 'border-white/[0.12] focus:border-[#C7AD85]'
                                }`}
                              />
                              {ageErr && <p className="text-[11px] text-red-300">{ageErr}</p>}
                            </div>

                            <div className="sm:col-span-3 space-y-1">
                              <label
                                htmlFor={`pax-gender-${idx}`}
                                className="block text-xs text-[#9BA3B2]"
                              >
                                Gender
                              </label>
                              <select
                                id={`pax-gender-${idx}`}
                                value={pax.gender}
                                onChange={(e) => updatePassengerField(idx, 'gender', e.target.value)}
                                className="w-full h-11 px-3 rounded-md bg-[#070B11] border border-white/[0.12] focus:border-[#C7AD85] focus:outline-none text-sm text-white transition-colors"
                              >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section 3: Authoritative Fare Breakdown */}
                <div className="pt-5 border-t border-white/[0.08] space-y-2.5 text-sm">
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>
                      Base Fare ({paxCount} {paxCount === 1 ? 'passenger' : 'passengers'})
                    </span>
                    <span className="font-mono text-white tabular-nums">
                      ₹{totalBase.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>Taxes &amp; Applicable Charges</span>
                    <span className="font-mono text-white tabular-nums">
                      ₹{totalTaxes.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline pt-3 border-t border-white/[0.08]">
                    <span className="font-medium text-white">Total Payable</span>
                    <span className="font-mono text-2xl font-semibold text-[#C7AD85] tabular-nums">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Fixed Bottom Booking Summary & Action Bar */}
      {showBottomBar && (
        <BookingSummaryBar
          serviceName={service.service_name}
          seatClass={activeFare.seat_class}
          paxCount={paxCount}
          totalBase={totalBase}
          totalTaxes={totalTaxes}
          grandTotal={grandTotal}
          isBooking={isBooking}
          formId="transport-booking-form"
        />
      )}
    </div>
  );
}
