import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';
import Container from '../components/ui/Container';
import { transportApi, walletApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RouteTransitionLoader } from '../components/ui/Skeleton';

function formatDuration(mins) {
  const m = Number(mins) || 0;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function TransportServiceDetailPage() {
  const { serviceId } = useParams();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();

  const initialDate = searchParams.get('date') || new Date().toISOString().slice(0, 10);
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

  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [createdBooking, setCreatedBooking] = useState(null);
  const [walletBalance, setWalletBalance] = useState(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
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
    setPassengerList((prev) => {
      if (n === prev.length) return prev;
      if (n < prev.length) return prev.slice(0, n);
      return [
        ...prev,
        ...Array.from({ length: n - prev.length }, () => ({ name: '', age: 28, gender: 'Other' })),
      ];
    });
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setBookingError('');
    setPaymentMessage('');

    const invalid = passengerList.some((p) => !p.name.trim() || Number(p.age) < 1 || Number(p.age) > 120);
    if (invalid) {
      setBookingError('Please enter valid full name and age (1–120) for every passenger.');
      return;
    }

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

  if (isLoading) return <RouteTransitionLoader />;

  if (errorMsg || !service) {
    return (
      <div className="min-h-[75vh] pt-28 pb-16 bg-[#05080D] text-white">
        <Container className="max-w-3xl mx-auto text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="font-atelier text-3xl">Service Unavailable</h1>
          <p className="text-xs text-[#9BA3B2]">{errorMsg || 'Transport service not found.'}</p>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#C7AD85] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Transport Search</span>
          </Link>
        </Container>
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

  return (
    <div className="min-h-screen bg-[#05080D] text-white pt-28 pb-20">
      <Container className="max-w-5xl mx-auto space-y-6">
        <Link to="/book" className="inline-flex items-center gap-2 text-xs text-[#C7AD85] hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Transport Search</span>
        </Link>

        {/* Header */}
        <div className="p-6 sm:p-8 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded bg-[#060A10] border border-[#C7AD85]/35 text-[11px] font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              {service.operator?.operator_name} · {service.transport_type}
            </span>
            <span className="px-3 py-1 rounded bg-[#142019] border border-[#C7AD85]/30 text-[11px] font-mono text-[#C7AD85]">
              {service.availability_status}
            </span>
          </div>

          <h1 className="font-atelier text-3xl sm:text-4xl text-white">{service.service_name}</h1>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/[0.08]">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#858D99] block">Departure</span>
              <span className="text-lg font-mono font-semibold">{service.departure_time}</span>
              <p className="text-xs text-[#B8BEC7]">{service.departure_location}</p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#858D99] block">Duration &amp; Distance</span>
              <span className="text-lg font-mono font-semibold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#C7AD85]" />
                {formatDuration(service.duration_minutes)}
              </span>
              <p className="text-xs text-[#B8BEC7]">{service.distance_km ? `${service.distance_km} km` : 'Intercity'}</p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#858D99] block">Arrival</span>
              <span className="text-lg font-mono font-semibold">{service.arrival_time}</span>
              <p className="text-xs text-[#B8BEC7]">{service.arrival_location}</p>
            </div>
          </div>
        </div>

        {/* Multi-Leg Connection Breakdown */}
        {Array.isArray(service.legs) && service.legs.length > 0 && (
          <div className="p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
              Multi-Leg Journey &amp; Transfer Breakdown
            </h2>
            <div className="space-y-3">
              {service.legs.map((leg) => (
                <div
                  key={leg.legOrder}
                  className="p-4 rounded-lg bg-[#060A10] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85]">
                      Leg 0{leg.legOrder} · {leg.mode}
                    </span>
                    <h3 className="text-sm font-medium text-white">{leg.serviceName}</h3>
                    <p className="text-xs text-[#9BA3B2]">
                      {leg.from} → {leg.to}
                    </p>
                  </div>
                  <div className="text-left sm:text-right font-mono text-xs">
                    <div className="text-white">
                      {leg.departureTime} → {leg.arrivalTime}
                    </div>
                    <div className="text-[#858D99]">{formatDuration(leg.durationMinutes)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Stops & Operator */}
          <div className="lg:col-span-6 p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
              Boarding, Intermediate Stops &amp; Dropping Points
            </h2>
            <div className="space-y-2.5">
              {(service.stops || []).map((stop) => (
                <div
                  key={stop.id || stop.stop_order}
                  className="flex items-center justify-between p-3 rounded bg-[#060A10] border border-white/[0.08] text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C7AD85]" />
                    <div>
                      <div className="text-white font-medium">{stop.stop_name}</div>
                      <div className="text-[#858D99]">{stop.stop_city}</div>
                    </div>
                  </div>
                  <div className="font-mono text-[#B8BEC7]">
                    {stop.arrival_time ? `Arr ${stop.arrival_time}` : 'Origin'}
                    {stop.departure_time ? ` · Dep ${stop.departure_time}` : ''}
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-white/[0.08] text-xs text-[#9BA3B2] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
              <span>{service.cancellation_policy}</span>
            </div>
          </div>

          {/* Right: Booking & Payment Checkout */}
          <div className="lg:col-span-6 p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-5">
            {createdBooking ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
                      {createdBooking.booking_status} · {createdBooking.payment_status}
                    </span>
                    <h2 className="font-atelier text-2xl text-white">
                      Ref: {createdBooking.booking_reference}
                    </h2>
                  </div>
                </div>

                {paymentMessage && (
                  <div className="p-3 rounded bg-[#142019] border border-emerald-500/40 text-xs text-emerald-300">
                    {paymentMessage}
                  </div>
                )}

                {bookingError && (
                  <div role="alert" className="p-3 rounded bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200">
                    {bookingError}
                  </div>
                )}

                <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.08] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#9BA3B2]">Travel Date</span>
                    <span className="font-mono text-white">{createdBooking.travel_date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9BA3B2]">Class</span>
                    <span className="text-white">{createdBooking.seat_class}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9BA3B2]">Passengers</span>
                    <span className="font-mono text-white">{createdBooking.passenger_count}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-white/[0.08] text-sm font-semibold">
                    <span>Total Amount</span>
                    <span className="font-mono text-[#C7AD85]">
                      ₹{Number(createdBooking.total_amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {createdBooking.payment_status !== 'Paid' && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={paymentBusy}
                      onClick={handleWalletPay}
                      className="w-full h-11 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>
                        {paymentBusy
                          ? 'Processing...'
                          : `Pay via Aveora Wallet${walletBalance !== null ? ` (₹${Number(walletBalance).toLocaleString('en-IN')})` : ''}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={paymentBusy}
                      onClick={handleDemoGatewayConfirm}
                      className="w-full h-10 rounded bg-[#060A10] hover:border-[#C7AD85] border border-white/[0.16] text-xs text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <CreditCard className="w-4 h-4 text-[#C7AD85]" />
                      <span>Verify Gateway Payment</span>
                    </button>
                  </div>
                )}

                <Link
                  to={`/book?to=${encodeURIComponent(
                    service.route?.destination_city?.city_name || service.arrival_location || 'Manali'
                  )}&date=${encodeURIComponent(createdBooking.travel_date || '')}&passengers=${
                    createdBooking.passenger_count || 1
                  }&step=2`}
                  className="w-full h-11 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2"
                >
                  <span>Continue to Hotel Booking</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  to="/dashboard/bookings"
                  className="w-full h-10 rounded bg-[#142019] border border-[#C7AD85]/35 text-xs font-mono uppercase tracking-[0.16em] text-[#C7AD85] flex items-center justify-center gap-2"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>View in My Trips &amp; Bookings</span>
                </Link>
              </div>
            ) : !service.is_bookable ? (
              <div className="space-y-4">
                <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                  Enquiry &amp; External Charter
                </h2>
                <p className="text-xs text-[#9BA3B2] leading-relaxed">
                  This private cab/charter service is enquiry-only. Contact the operator directly for live dispatch confirmation.
                </p>
                <div className="p-4 rounded bg-[#060A10] border border-white/[0.08] text-xs">
                  Estimated Fare: <span className="font-mono text-[#C7AD85]">₹{grandTotal.toLocaleString('en-IN')}</span>
                </div>
                {service.operator?.website && (
                  <a
                    href={service.operator.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded bg-[#C7AD85] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2"
                  >
                    <span>Proceed to Operator Website</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : (
              <form onSubmit={handleCreateBooking} className="space-y-4">
                <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                  Book Transport Ticket
                </h2>

                {bookingError && (
                  <div role="alert" className="p-3 rounded bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200">
                    {bookingError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#9BA3B2] mb-1">
                      Travel Date
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="aveora-date-input w-full h-10 px-3 rounded bg-[#060A10] border border-white/[0.14] text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#9BA3B2] mb-1">
                      Passengers
                    </label>
                    <select
                      value={paxCount}
                      onChange={(e) => handlePaxCountChange(e.target.value)}
                      className="w-full h-10 px-3 rounded bg-[#060A10] border border-white/[0.14] text-xs font-mono text-white"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Passenger' : 'Passengers'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(service.fares || []).length > 0 && (
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-[#9BA3B2] mb-1">
                      Seat / Cabin Class
                    </label>
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="w-full h-10 px-3 rounded bg-[#060A10] border border-white/[0.14] text-xs text-white"
                    >
                      {service.fares.map((f) => (
                        <option key={f.id} value={f.seat_class}>
                          {f.seat_class} — ₹{Math.round(f.total_price).toLocaleString('en-IN')}/pax
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {passengerList.map((pax, idx) => (
                    <div key={idx} className="p-3 rounded bg-[#060A10] border border-white/[0.08] grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        required
                        placeholder={`Passenger ${idx + 1} Full Name`}
                        value={pax.name}
                        onChange={(e) =>
                          setPassengerList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                          )
                        }
                        className="col-span-6 h-9 px-2.5 rounded bg-[#0B111A] border border-white/[0.12] text-xs text-white"
                      />
                      <input
                        type="number"
                        min={1}
                        max={120}
                        required
                        value={pax.age}
                        onChange={(e) =>
                          setPassengerList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, age: e.target.value } : item))
                          )
                        }
                        className="col-span-3 h-9 px-2 rounded bg-[#0B111A] border border-white/[0.12] text-xs font-mono text-white"
                      />
                      <select
                        value={pax.gender}
                        onChange={(e) =>
                          setPassengerList((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, gender: e.target.value } : item))
                          )
                        }
                        className="col-span-3 h-9 px-1.5 rounded bg-[#0B111A] border border-white/[0.12] text-xs text-white"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  ))}
                </div>

                {/* Fare Summary */}
                <div className="p-4 rounded bg-[#060A10] border border-white/[0.1] space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>Base Fare ({paxCount} pax)</span>
                    <span className="font-mono text-white">₹{totalBase.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-[#9BA3B2]">
                    <span>Taxes &amp; Fees</span>
                    <span className="font-mono text-white">₹{totalTaxes.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-white/[0.08] font-semibold">
                    <span>Total Payable</span>
                    <span className="font-mono text-lg text-[#C7AD85]">₹{grandTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBooking}
                  className="w-full h-11 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isBooking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ticket className="w-4 h-4" />}
                  <span>{isBooking ? 'Creating Booking...' : 'Book Now & Proceed to Payment'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
