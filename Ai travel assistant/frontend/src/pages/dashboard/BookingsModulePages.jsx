import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CreditCard,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Search,
  Ticket,
  XCircle,
} from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import { transportApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { initiateBookingCheckout } from '../../utils/razorpayCheckout';
import { openHotelInvoicePrint } from '../../utils/hotelInvoice';
import {
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 02 / My Bookings (/dashboard/bookings)
 */
export function DashboardBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [hotelReservations, setHotelReservations] = useState([]);
  const [transportBookings, setTransportBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [kindFilter, setKindFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [railRes, hotelRes, transRes] = await Promise.allSettled([
        dashboardApi.getBookings({ page: 1, limit: 40 }),
        dashboardApi.getHotelReservations({ page: 1, limit: 40, scope: 'mine' }),
        transportApi.getBookings(),
      ]);
      if (railRes.status === 'fulfilled') {
        setBookings(railRes.value?.bookings || []);
      }
      if (hotelRes.status === 'fulfilled') {
        setHotelReservations(hotelRes.value?.reservations || []);
      }
      if (transRes.status === 'fulfilled') {
        setTransportBookings(transRes.value?.bookings || []);
      }
      if (railRes.status === 'rejected' && hotelRes.status === 'rejected' && transRes.status === 'rejected') {
        setError('Unable to load bookings.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setActionMsg('');
    setError('');
    try {
      const res = await dashboardApi.cancelBooking(bookingId);
      setActionMsg(res?.message || 'Booking cancelled.');
      loadBookings();
    } catch (err) {
      setError(err?.response?.data?.message || 'Cancellation failed.');
    }
  };

  const handleCancelStay = async (stayId) => {
    setActionMsg('');
    setError('');
    try {
      const res = await dashboardApi.cancelHotelReservation(stayId, 'Cancelled from My Bookings');
      setActionMsg(res?.message || 'Stay reservation cancelled.');
      loadBookings();
    } catch (err) {
      setError(err?.response?.data?.message || 'Stay cancellation failed.');
    }
  };

  const handleDownloadPdf = async (booking) => {
    setError('');
    try {
      const blob = await dashboardApi.downloadTicketPdf(booking.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora_Ticket_${booking.booking_reference || booking.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to generate ticket PDF.');
    }
  };

  const combinedItems = useMemo(() => {
    const railItems = bookings.map((bk) => ({
      ...bk,
      _kind: 'rail',
      _key: `rail-${bk.id}`,
      _status: bk.booking_status || 'Pending',
      _ref: bk.booking_reference || `BK-${bk.id}`,
      _sortDate: bk.created_at || bk.journey_date || '',
    }));

    const stayItems = hotelReservations.map((hr) => ({
      ...hr,
      _kind: 'stay',
      _key: `stay-${hr.reservation_code || hr.bookingReference || hr.id}`,
      _status:
        String(hr.status || '').toUpperCase() === 'CONFIRMED'
          ? 'Confirmed'
          : String(hr.status || '').toUpperCase() === 'CANCELLED'
          ? 'Cancelled'
          : 'Pending',
      _ref: hr.reservation_code || hr.bookingReference || `HT-${hr.id}`,
      _sortDate: hr.created_at || hr.check_in_date || hr.checkInDate || '',
    }));

    const transItems = transportBookings.map((tb) => ({
      ...tb,
      _kind: 'transport',
      _key: `transport-${tb.id}`,
      _status: tb.booking_status || 'Pending',
      _ref: tb.booking_reference || `TR-${tb.id}`,
      _sortDate: tb.created_at || tb.travel_date || '',
    }));

    return [...railItems, ...stayItems, ...transItems].sort((a, b) =>
      String(b._sortDate).localeCompare(String(a._sortDate))
    );
  }, [bookings, hotelReservations, transportBookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combinedItems.filter((item) => {
      const matchKind =
        kindFilter === 'All' ||
        (kindFilter === 'Rail' && item._kind === 'rail') ||
        (kindFilter === 'Stays' && item._kind === 'stay');
      const matchStatus = statusFilter === 'All' || item._status === statusFilter;
      const matchQuery =
        !q ||
        String(item._ref || '').toLowerCase().includes(q) ||
        String(item.train_number || '').toLowerCase().includes(q) ||
        String(item.source_station_code || '').toLowerCase().includes(q) ||
        String(item.destination_station_code || '').toLowerCase().includes(q) ||
        String(item.hotel_name || item.hotelName || '').toLowerCase().includes(q) ||
        String(item.city || '').toLowerCase().includes(q);
      return matchKind && matchStatus && matchQuery;
    });
  }, [combinedItems, kindFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="02"
        category="Travel & Bookings"
        title="My Bookings"
        subtitle="Manage your verified railway bookings, inspect payment statuses, download official PDF tickets, or process cancellations."
        actions={
          <div className="flex items-center gap-2">
            <Link to="/explore" className="atelier-btn-brass px-4 py-2 text-xs">
              + New Booking
            </Link>
            <button
              type="button"
              onClick={loadBookings}
              disabled={loading}
              className="atelier-btn-ghost px-3 py-2 cursor-pointer"
              aria-label="Refresh bookings"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {error && <CapabilityNotice mode="error" title="Action Error" description={error} />}
      {actionMsg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {actionMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by reference, train #, or station..."
            className="atelier-input w-full h-10 pl-9 pr-3 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', 'Rail', 'Stays'].map((kd) => (
            <button
              key={kd}
              type="button"
              onClick={() => setKindFilter(kd)}
              className={`px-3 py-1.5 rounded-[2px] text-[10.5px] font-mono uppercase border cursor-pointer ${
                kindFilter === kd
                  ? 'bg-[#C4A77D]/15 border-[#C4A77D] text-[#C4A77D]'
                  : 'bg-[#111A14] border-[#C4A77D]/16 text-[#8E9B90]'
              }`}
            >
              {kd}
            </button>
          ))}
          {['All', 'Confirmed', 'Pending', 'Cancelled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-[2px] text-[10.5px] font-mono uppercase border cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#142219] border-[#C4A77D] text-[#F1F3ED]'
                  : 'bg-[#111A14] border-[#C4A77D]/16 text-[#8E9B90]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : filtered.length === 0 ? (
        <CapabilityNotice
          mode="empty"
          title="No Matching Bookings"
          description="You do not have any bookings under this filter yet."
          action={
            <Link to="/explore" className="atelier-btn-brass px-5 py-2">
              Search Routes
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) =>
            item._kind === 'transport' ? (
              <div
                key={item._key}
                className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#C4A77D]" />
                    <span className="font-mono text-xs text-[#C4A77D]">{item._ref}</span>
                    <span className="px-2 py-0.5 rounded bg-[#0B100D] border border-white/10 text-[10px] font-mono text-white">
                      {item.booking_status}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0B100D] border border-white/10 text-[10px] font-mono text-[#91B39A]">
                      {item.payment_status}
                    </span>
                  </div>
                  <h3 className="font-atelier text-xl text-[#F1F3ED]">
                    {item.Service?.service_name || 'Transport Booking'} &bull; {item.seat_class}
                  </h3>
                  <p className="text-xs font-mono text-[#8E9B90]">
                    {item.travel_date} &bull; {item.passenger_count} Pax &bull; Total: ₹
                    {Number(item.total_amount || 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/transport/${item.service_id}`}
                    className="atelier-btn-ghost px-3.5 py-2 text-[11px] inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Service</span>
                  </Link>
                  {item._status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await transportApi.cancelBooking(item.id);
                          setActionMsg('Transport booking cancelled.');
                          loadBookings();
                        } catch (err) {
                          setError(err?.response?.data?.message || 'Cancellation failed.');
                        }
                      }}
                      className="px-3.5 py-2 rounded-[2px] border border-[#8B2635]/60 text-[#E4B8B8] hover:bg-[#8B2635]/20 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            ) : item._kind === 'stay' ? (
              <div
                key={item._key}
                className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#C4A77D]" />
                    <span className="font-mono text-xs text-[#C4A77D]">{item._ref}</span>
                    <span className="px-2 py-0.5 rounded bg-[#0B100D] border border-white/10 text-[10px] font-mono text-white">
                      {item.status || item._status}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0B100D] border border-white/10 text-[10px] font-mono text-[#91B39A]">
                      {item.paymentStatus || item.payment_status || 'STAY'}
                    </span>
                  </div>
                  <h3 className="font-atelier text-xl text-[#F1F3ED]">
                    {item.hotelName || item.hotel_name} &bull; {item.city || 'India'}
                  </h3>
                  <p className="text-xs font-mono text-[#8E9B90]">
                    {item.roomType || item.room_type} &bull; {item.checkInDate || item.check_in_date} &rarr;{' '}
                    {item.checkOutDate || item.check_out_date} &bull; Total: ₹
                    {Number(item.pricing?.grandTotal ?? item.grand_total ?? 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openHotelInvoicePrint(item)}
                    className="atelier-btn-brass px-3.5 py-2 text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Tax Invoice</span>
                  </button>
                  <Link
                    to="/dashboard/hotels"
                    className="atelier-btn-ghost px-3.5 py-2 text-[11px] inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Manage Stay</span>
                  </Link>
                  {item._status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleCancelStay(item._ref)}
                      className="px-3.5 py-2 rounded-[2px] border border-[#8B2635]/60 text-[#E4B8B8] hover:bg-[#8B2635]/20 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div
                key={item._key}
                className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#C4A77D]" />
                    <span className="font-mono text-xs text-[#C4A77D]">{item._ref}</span>
                    <span className="px-2 py-0.5 rounded bg-[#0B100D] border border-white/10 text-[10px] font-mono text-white">
                      {item.booking_status}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0B100D] border border-white/10 text-[10px] font-mono text-[#91B39A]">
                      {item.payment_status}
                    </span>
                  </div>
                  <h3 className="font-atelier text-xl text-[#F1F3ED]">
                    {item.source_station_code} &rarr; {item.destination_station_code} &bull; Train #
                    {item.train_number}
                  </h3>
                  <p className="text-xs font-mono text-[#8E9B90]">
                    Class: {item.travel_class} &bull; Date: {item.journey_date || 'Scheduled'} &bull; Fare: ₹
                    {Number(item.ticket_fare || 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/dashboard/bookings/${item.id}`}
                    className="atelier-btn-brass px-3.5 py-2 text-[11px] inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Details &amp; Pay</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(item)}
                    className="atelier-btn-ghost px-3.5 py-2 text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF Ticket</span>
                  </button>
                  {item.booking_status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleCancel(item.id)}
                      className="px-3.5 py-2 rounded-[2px] border border-[#8B2635]/60 text-[#E4B8B8] hover:bg-[#8B2635]/20 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 03 / Booking Details & Payment Checkout (/dashboard/bookings/:id)
 */
export function DashboardBookingDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [ticketHtml, setTicketHtml] = useState('');
  const [orderResult, setOrderResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getBookings({ page: 1, limit: 50 });
      const list = res?.bookings || [];
      const target =
        id === 'latest'
          ? list[0]
          : list.find((b) => String(b.id) === String(id) || b.booking_reference === id);

      if (!target) {
        setBooking(null);
        setLoading(false);
        return;
      }
      setBooking(target);

      const pStatus = await dashboardApi.getPaymentStatus(target.id).catch(() => null);
      setPaymentInfo(pStatus);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load booking details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleRazorpayCheckout = async () => {
    if (!booking) return;
    setBusy(true);
    setError('');
    setStatusMsg('');
    try {
      const result = await initiateBookingCheckout({
        bookingId: booking.id,
        prefill: {
          name: user?.name || booking.passengers?.[0]?.name,
          email: user?.email,
          contact: user?.phone || user?.phone_number,
        },
        onStatusChange: (stage) => {
          if (stage === 'creating-order') setStatusMsg('Creating authoritative Razorpay order...');
          else if (stage === 'recording-pending') setStatusMsg('Recording server gateway status...');
          else if (stage === 'verifying-signature') setStatusMsg('Verifying Razorpay cryptographic signature...');
        },
      });
      if (result?.order) setOrderResult(result.order);
      setStatusMsg(result?.message || 'Payment checkout updated.');
      loadDetails();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not initiate payment checkout.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!booking) return;
    setBusy(true);
    setError('');
    try {
      const blobData = await dashboardApi.downloadTicketPdf(booking.id);
      const blob = new Blob([blobData], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora-Ticket-${booking.booking_reference || booking.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to download PDF e-ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefund = async () => {
    if (!booking) return;
    setBusy(true);
    setError('');
    try {
      const res = await dashboardApi.requestRefund({
        booking_id: booking.id,
        reason: 'Requested from Traveler Dashboard',
      });
      setStatusMsg(res?.message || 'Refund processed.');
      loadDetails();
    } catch (err) {
      setError(err?.response?.data?.message || 'Refund request rejected.');
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewHtml = async () => {
    if (!booking) return;
    setError('');
    try {
      const html = await dashboardApi.fetchTicketHtml(booking.id);
      setTicketHtml(typeof html === 'string' ? html : '');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to render HTML ticket.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="03"
        category="Travel & Bookings"
        title="Booking Dossier & Checkout"
        subtitle="Inspect fare settlement, gateway order binding, passenger manifest, and downloadable tickets."
        actions={
          <button
            type="button"
            onClick={() => navigate('/dashboard/bookings')}
            className="atelier-btn-ghost px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Bookings</span>
          </button>
        }
      />

      {error && <CapabilityNotice mode="error" title="Booking Action Error" description={error} />}
      {statusMsg && (
        <div className="p-4 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : !booking ? (
        <CapabilityNotice
          mode="empty"
          title="Booking Not Found"
          description="No matching reservation record was found for your account."
          action={
            <Link to="/dashboard/bookings" className="atelier-btn-brass px-5 py-2">
              View My Bookings
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/20 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#C4A77D]">
                Reference {booking.booking_reference || booking.id}
              </span>
              <h2 className="font-atelier text-2xl text-[#F1F3ED]">
                {booking.source_station_code} &rarr; {booking.destination_station_code}
              </h2>
              <p className="font-mono text-[#8E9B90]">
                Train #{booking.train_number} &bull; Class {booking.travel_class} &bull;{' '}
                {booking.journey_date || 'Scheduled'}
              </p>
              <p className="font-mono text-[#8E9B90]">
                Status: <span className="text-white">{booking.booking_status}</span> &bull; Payment:{' '}
                <span className="text-[#C4A77D]">{booking.payment_status}</span>
              </p>
            </div>

            <div className="space-y-2 text-xs md:text-right">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] block">
                Authoritative Fare
              </span>
              <p className="font-atelier text-3xl text-[#C4A77D]">
                ₹{Number(booking.ticket_fare || 0).toLocaleString('en-IN')}
              </p>
              {paymentInfo?.transaction && (
                <p className="font-mono text-[11px] text-[#91B39A]">
                  Txn {paymentInfo.transaction.transaction_id} ({paymentInfo.transaction.status})
                </p>
              )}
              <div className="pt-2 flex flex-wrap md:justify-end gap-2">
                {booking.payment_status !== 'Paid' && booking.booking_status !== 'Cancelled' && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRazorpayCheckout}
                      className="atelier-btn-brass px-4 py-2 text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay Now (Razorpay Checkout)</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={loadDetails}
                      className="atelier-btn-ghost px-3.5 py-2 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Refresh Status</span>
                    </button>
                  </>
                )}
                {booking.payment_status === 'Paid' && booking.booking_status !== 'Refunded' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRefund}
                    className="px-3.5 py-2 rounded-[2px] border border-[#8B2635]/60 text-[#E4B8B8] text-[11px] font-mono cursor-pointer"
                  >
                    Request Cancellation Refund
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePreviewHtml}
                  className="atelier-btn-ghost px-3.5 py-2 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Preview E-Ticket</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDownloadPdf}
                  className="atelier-btn-ghost px-3.5 py-2 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </div>

          {orderResult && (
            <div className="p-4 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/30 text-xs font-mono space-y-1">
              <p className="text-[#C4A77D]">Gateway Order Prepared</p>
              <p className="text-[#F1F3ED]">
                Order ID: {orderResult.order_id} &bull; Transaction: {orderResult.transaction_id} &bull; Currency: {orderResult.currency}
              </p>
            </div>
          )}

          {Array.isArray(booking.passengers) && booking.passengers.length > 0 && (
            <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-3">
              <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                Passenger Manifest ({booking.passengers.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {booking.passengers.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/12 text-xs flex justify-between"
                  >
                    <span className="text-white font-medium">{p.name}</span>
                    <span className="font-mono text-[#8E9B90]">
                      {p.age} yrs &bull; {p.gender} &bull; {p.berth_preference || p.seat_preference || 'Std'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {ticketHtml && (
            <div className="rounded-[2px] border border-[#C4A77D]/25 overflow-hidden bg-white">
              <iframe
                title="Aveora Official E-Ticket Preview"
                srcDoc={ticketHtml}
                sandbox=""
                className="w-full h-[540px]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
