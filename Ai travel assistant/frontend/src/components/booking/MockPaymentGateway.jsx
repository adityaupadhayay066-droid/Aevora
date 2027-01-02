import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { bookingApi, mockPaymentApi, transportApi, walletApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const TEST_CARDS = [
  { id: 'TEST-VISA-4242', label: 'Visa Test Token •••• 4242', network: 'VISA' },
  { id: 'TEST-MC-5555', label: 'Mastercard Test Token •••• 5555', network: 'MC' },
  { id: 'TEST-RUPAY-6060', label: 'RuPay Test Token •••• 6060', network: 'RUPAY' },
];

const DEMO_BANKS = [
  { code: 'HDFC_DEMO', name: 'HDFC Demo Bank', tag: 'HD' },
  { code: 'ICICI_DEMO', name: 'ICICI Demo Bank', tag: 'IC' },
  { code: 'SBI_DEMO', name: 'SBI Demo Bank', tag: 'SB' },
  { code: 'AXIS_DEMO', name: 'Axis Demo Bank', tag: 'AX' },
];

/**
 * Deterministic SVG matrix for DEMO-ONLY QR display (never a real UPI payment URI).
 */
function DemoQrMatrix({ seedText }) {
  const cells = useMemo(() => {
    let hash = 2166136261;
    const str = String(seedText || 'AVEORA-DEMO');
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid = [];
    const size = 15;
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const inFinder =
          (r < 4 && c < 4) ||
          (r < 4 && c >= size - 4) ||
          (r >= size - 4 && c < 4);
        if (inFinder) {
          const border =
            r === 0 || r === 3 || c === 0 || c === 3 ||
            r === size - 1 || r === size - 4 || c === size - 1 || c === size - 4;
          const center = (r === 1 || r === 2 || r === size - 2 || r === size - 3) &&
            (c === 1 || c === 2 || c === size - 2 || c === size - 3);
          grid.push(border || center);
        } else {
          const bit = ((hash >>> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
          grid.push(Boolean(bit));
        }
      }
    }
    return grid;
  }, [seedText]);

  return (
    <div className="inline-flex flex-col items-center p-3 rounded-lg bg-white text-[#05080D] border-2 border-[#C7AD85]">
      <svg width="135" height="135" viewBox="0 0 15 15" aria-label="Demo simulated UPI QR">
        <rect width="15" height="15" fill="#FFFFFF" />
        {cells.map((on, idx) =>
          on ? (
            <rect
              key={idx}
              x={idx % 15}
              y={Math.floor(idx / 15)}
              width="1"
              height="1"
              fill="#05080D"
            />
          ) : null
        )}
      </svg>
      <span className="mt-1.5 text-[9px] font-mono font-bold uppercase tracking-widest text-[#8B2635]">
        DEMO QR · TEST ONLY
      </span>
    </div>
  );
}

const STATUS_BADGE_MAP = {
  PENDING: 'PENDING · Awaiting Method',
  PENDING_PAYMENT: 'PENDING · Awaiting Payment',
  AUTHENTICATION_REQUIRED: 'AUTHENTICATION REQUIRED',
  AUTHENTICATION_SUCCESS: 'AUTHENTICATION SUCCESS',
  PAYMENT_PROCESSING: 'PAYMENT PROCESSING',
  PAYMENT_SUCCESS: 'PAYMENT SUCCESS · PAID (SIMULATED)',
  CONFIRMED: 'CONFIRMED · PAID (SIMULATED)',
  PAYMENT_FAILED: 'PAYMENT FAILED',
  PAYMENT_CANCELLED: 'PAYMENT CANCELLED',
  PAYMENT_EXPIRED: 'PAYMENT EXPIRED',
};

export default function MockPaymentGateway({
  booking = null,
  hotelReservation = null,
  transportBooking = null,
  route,
  journeyDate,
  travelClass,
  passengers,
  payableAmount,
  onPaymentSuccess,
}) {
  const { user, isAdmin } = useAuth();
  const baseId = useId();
  const [selectedMethod, setSelectedMethod] = useState('MOCK_CARD');
  // SELECT | CARD_DETAILS | CARD_OTP | UPI_QR | UPI_AUTH | NETBANKING_DETAILS | NETBANKING_AUTH | PROCESSING | SUCCESS | FAILED | CANCELLED | EXPIRED
  const [screen, setScreen] = useState('SELECT');
  const [paymentState, setPaymentState] = useState('PENDING');
  const [session, setSession] = useState(null);
  const [authChallenge, setAuthChallenge] = useState(null);
  const [resultData, setResultData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Card test fields (fictional test tokens only — never real card numbers or CVV)
  const [cardholderName, setCardholderName] = useState(() => user?.name || passengers?.[0]?.name || 'Demo Traveller');
  const [testCardId, setTestCardId] = useState(TEST_CARDS[0].id);
  const [testExpiry, setTestExpiry] = useState('12/29');

  // Shared OTP / PIN / Bank Auth input state
  const [authCodeInput, setAuthCodeInput] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  // UPI & Net banking test fields
  const [demoUpiId, setDemoUpiId] = useState('demo.traveller@aveora');
  const [selectedBank, setSelectedBank] = useState(DEMO_BANKS[0].code);
  const [demoBankUser, setDemoBankUser] = useState('demo_customer_01');

  // Wallet
  const [walletInfo, setWalletInfo] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);

  // Countdown timers
  const [secondsLeft, setSecondsLeft] = useState(300);

  // Receipt / Ticket / Email
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [ticketBusy, setTicketBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState(null);

  const showDevControls = import.meta.env.DEV || isAdmin;

  const railBookingId = booking?.id || null;
  const hotelResId = hotelReservation?.dbId || (typeof hotelReservation?.id === 'number' ? hotelReservation.id : null) || hotelReservation?.bookingReference || hotelReservation?.id || null;
  const transportBookingId = transportBooking?.id || null;
  const entityRef =
    booking?.booking_reference ||
    hotelReservation?.bookingReference ||
    hotelReservation?.reservation_code ||
    hotelReservation?.id ||
    transportBooking?.booking_reference ||
    '';

  const resolvedAmount = Number(
    payableAmount ??
      booking?.ticket_fare ??
      hotelReservation?.pricing?.grandTotal ??
      hotelReservation?.grand_total ??
      transportBooking?.total_amount ??
      0
  );

  useEffect(() => {
    setWalletLoading(true);
    walletApi
      .getWallet()
      .then((res) => setWalletInfo(res?.data?.wallet || null))
      .catch(() => setWalletInfo(null))
      .finally(() => setWalletLoading(false));
  }, [railBookingId, hotelResId, transportBookingId]);

  useEffect(() => {
    const isRailPaid = booking?.payment_status === 'Paid' && booking?.booking_status === 'Confirmed';
    const isHotelPaid = String(hotelReservation?.paymentStatus || hotelReservation?.payment_status || '').toUpperCase() === 'PAID';
    const isTransportPaid = transportBooking?.payment_status === 'Paid';
    if (isRailPaid || isHotelPaid || isTransportPaid) {
      setScreen('SUCCESS');
      setPaymentState('CONFIRMED');
    }
  }, [booking?.payment_status, booking?.booking_status, hotelReservation?.paymentStatus, hotelReservation?.payment_status, transportBooking?.payment_status]);

  useEffect(() => {
    const expiryIso = authChallenge?.expires_at || session?.expires_at;
    if (!expiryIso || !['CARD_OTP', 'UPI_QR', 'UPI_AUTH', 'NETBANKING_AUTH'].includes(screen)) {
      return undefined;
    }
    const tick = () => {
      const rem = Math.max(0, Math.floor((new Date(expiryIso).getTime() - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [screen, session?.expires_at, authChallenge?.expires_at]);

  useEffect(() => {
    if (!authChallenge?.resend_available_at) {
      setCooldownLeft(0);
      return undefined;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((new Date(authChallenge.resend_available_at).getTime() - Date.now()) / 1000));
      setCooldownLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [authChallenge?.resend_available_at]);

  const walletBalance = Number(walletInfo?.balance || 0);
  const walletActive = walletInfo?.status === 'ACTIVE';
  const walletSufficient = Boolean(walletInfo) && walletActive && walletBalance >= resolvedAmount;

  const ensureMockSession = async (method) => {
    const targetKey = railBookingId || hotelResId || transportBookingId;
    const idempotencyKey = `avm_${targetKey}_${method}_${Date.now()}`;
    const res = await mockPaymentApi.createSession({
      booking_id: railBookingId || undefined,
      hotel_reservation_id: !railBookingId ? hotelResId || undefined : undefined,
      transport_booking_id: !railBookingId && !hotelResId ? transportBookingId || undefined : undefined,
      payment_method: method,
      idempotency_key: idempotencyKey,
    });
    const sess = res?.data?.data || res?.data;
    setSession(sess);
    setPaymentState(sess?.status || 'PENDING');
    return sess;
  };

  const handleStartSelectedMethod = async () => {
    if ((!railBookingId && !hotelResId && !transportBookingId) || busy) return;
    setErrorMsg('');
    setAuthCodeInput('');
    setRemainingAttempts(null);

    if (selectedMethod === 'TRAVEL_WALLET') {
      if (!walletSufficient) {
        setErrorMsg('Insufficient Aveora Wallet balance for this reservation.');
        return;
      }
      setBusy(true);
      setScreen('PROCESSING');
      setPaymentState('PAYMENT_PROCESSING');
      try {
        let res;
        if (railBookingId) {
          res = await walletApi.payBooking({ booking_id: railBookingId });
        } else if (hotelResId) {
          res = await walletApi.payBooking({ hotel_reservation_id: hotelResId });
        } else {
          res = { data: await transportApi.payBookingWithWallet(transportBookingId) };
        }
        setWalletInfo(res.data?.wallet || null);
        const finalData = {
          payment_id: res.data?.transaction?.reference || `AVW-${entityRef || railBookingId}`,
          payment_method: 'TRAVEL_WALLET',
          amount: resolvedAmount,
          booking_reference: entityRef,
          mock_status: 'CONFIRMED',
          booking_status: 'Confirmed',
          payment_status: 'Paid',
          wallet: res.data?.wallet,
          reservation: res.data?.reservation,
          booking: res.data?.booking,
          message: res.data?.message || 'Paid & confirmed via Aveora Wallet.',
        };
        setResultData(finalData);
        setPaymentState('CONFIRMED');
        setScreen('SUCCESS');
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
        onPaymentSuccess?.(finalData);
      } catch (err) {
        setErrorMsg(err?.response?.data?.message || 'Wallet payment failed.');
        setPaymentState('PAYMENT_FAILED');
        setScreen('FAILED');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const sess = await ensureMockSession(selectedMethod);
      if (selectedMethod === 'MOCK_CARD') {
        // Move immediately from Card Details or directly create + initiate Bank OTP
        const authRes = await mockPaymentApi.initiateAuth(sess.payment_id, {
          payment_method: 'MOCK_CARD',
          test_card_label: testCardId,
        });
        const payload = authRes?.data?.data || authRes?.data;
        setAuthChallenge(payload?.challenge || null);
        setRemainingAttempts(payload?.challenge?.remaining_attempts ?? 3);
        setPaymentState('AUTHENTICATION_REQUIRED');
        setScreen('CARD_OTP');
      } else if (selectedMethod === 'MOCK_UPI') {
        setScreen('UPI_QR');
      } else if (selectedMethod === 'MOCK_NETBANKING') {
        setScreen('NETBANKING_DETAILS');
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to start simulated payment session.');
      setPaymentState('PAYMENT_FAILED');
      setScreen('FAILED');
    } finally {
      setBusy(false);
    }
  };

  const handleInitiateAuth = async (targetLabel, nextAuthScreen) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    setAuthCodeInput('');
    try {
      const activeSession = session || (await ensureMockSession(selectedMethod));
      const res = await mockPaymentApi.initiateAuth(activeSession.payment_id, {
        payment_method: selectedMethod,
        test_card_label: selectedMethod === 'MOCK_CARD' ? targetLabel : undefined,
        upi_id: selectedMethod === 'MOCK_UPI' ? targetLabel : undefined,
        bank_code: selectedMethod === 'MOCK_NETBANKING' ? targetLabel : undefined,
      });
      const payload = res?.data?.data || res?.data;
      setAuthChallenge(payload?.challenge || null);
      setRemainingAttempts(payload?.challenge?.remaining_attempts ?? 3);
      setPaymentState('AUTHENTICATION_REQUIRED');
      setScreen(nextAuthScreen);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to initiate simulated authentication.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendAuth = async () => {
    if (busy || !session?.payment_id || cooldownLeft > 0) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await mockPaymentApi.resendAuth(session.payment_id);
      const payload = res?.data?.data || res?.data;
      setAuthChallenge(payload?.challenge || null);
      setRemainingAttempts(payload?.challenge?.remaining_attempts ?? 3);
      setAuthCodeInput('');
    } catch (err) {
      const msg = err?.response?.data?.message || 'Unable to resend demo code.';
      setErrorMsg(msg);
      if (err?.response?.data?.retry_after_seconds) {
        setCooldownLeft(err.response.data.retry_after_seconds);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyAuthAndPay = async (e) => {
    e.preventDefault();
    if (busy || !session?.payment_id) return;
    const cleaned = String(authCodeInput || '').trim();
    if (!cleaned) {
      setErrorMsg('Please enter the demo verification code.');
      return;
    }

    setBusy(true);
    setErrorMsg('');
    try {
      const verifyRes = await mockPaymentApi.verifyAuth(session.payment_id, {
        challenge_id: authChallenge?.challenge_id,
        code: cleaned,
      });
      const vData = verifyRes?.data;
      setPaymentState('AUTHENTICATION_SUCCESS');
      setScreen('PROCESSING');
      setPaymentState('PAYMENT_PROCESSING');

      const simRes = await mockPaymentApi.simulate(session.payment_id, {
        scenario: 'SUCCESS',
        verification_token: vData?.verification_token,
        test_card_label: selectedMethod === 'MOCK_CARD' ? testCardId : undefined,
        bank_code: selectedMethod === 'MOCK_NETBANKING' ? selectedBank : undefined,
        upi_mode: selectedMethod === 'MOCK_UPI' ? 'DEMO_QR' : undefined,
      });
      const data = simRes?.data;
      setResultData(data);
      setPaymentState(data?.mock_status || 'CONFIRMED');
      setScreen('SUCCESS');
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      onPaymentSuccess?.(data);
    } catch (err) {
      const data = err?.response?.data;
      const msg = data?.message || 'Simulated authentication failed.';
      setErrorMsg(msg);
      if (typeof data?.remaining_attempts === 'number') {
        setRemainingAttempts(data.remaining_attempts);
      }
      if (data?.code === 'OTP_EXPIRED') {
        setPaymentState('PAYMENT_EXPIRED');
        setScreen('EXPIRED');
      } else if (data?.code === 'OTP_MAX_ATTEMPTS') {
        setPaymentState('PAYMENT_FAILED');
        setScreen('FAILED');
      } else {
        setBusy(false);
        return;
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRunScenario = async (scenario) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    setScreen('PROCESSING');
    setPaymentState('PAYMENT_PROCESSING');
    try {
      const activeSession = session || (await ensureMockSession(selectedMethod));
      const res = await mockPaymentApi.simulate(activeSession.payment_id, {
        scenario,
        test_card_label: selectedMethod === 'MOCK_CARD' ? testCardId : undefined,
        bank_code: selectedMethod === 'MOCK_NETBANKING' ? selectedBank : undefined,
        upi_mode: selectedMethod === 'MOCK_UPI' ? 'DEMO_QR' : undefined,
      });
      const data = res?.data;
      setResultData(data);
      setPaymentState(data?.mock_status || 'PAYMENT_FAILED');
      if (data?.mock_status === 'CONFIRMED' || data?.success) {
        setScreen('SUCCESS');
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
        onPaymentSuccess?.(data);
      } else if (data?.mock_status === 'PAYMENT_CANCELLED') {
        setErrorMsg(data?.message || 'Simulated payment was cancelled.');
        setScreen('CANCELLED');
      } else if (data?.mock_status === 'PAYMENT_EXPIRED') {
        setErrorMsg(data?.message || 'Simulated payment session expired.');
        setScreen('EXPIRED');
      } else {
        setErrorMsg(data?.message || 'Simulated payment failed.');
        setScreen('FAILED');
      }
    } catch (err) {
      const msg = err?.response?.data?.message || 'Simulated gateway communication error.';
      setErrorMsg(msg);
      setPaymentState('PAYMENT_FAILED');
      setScreen('FAILED');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadReceiptPdf = async () => {
    const pid = resultData?.payment_id || session?.payment_id;
    if (!pid || receiptBusy) return;
    setReceiptBusy(true);
    setErrorMsg('');
    try {
      const res = await mockPaymentApi.downloadReceiptPdf(pid);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora-Demo-Receipt-${pid}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to download receipt PDF.');
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleDownloadTicketPdf = async () => {
    if (!railBookingId || ticketBusy) return;
    setTicketBusy(true);
    setErrorMsg('');
    try {
      const res = await bookingApi.getTicketPdf(railBookingId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora-Ticket-${entityRef || railBookingId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to download final PDF ticket.');
    } finally {
      setTicketBusy(false);
    }
  };

  const handleResendTicketEmail = async () => {
    if (!railBookingId || emailBusy) return;
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      const res = await bookingApi.resendTicketEmail(railBookingId);
      setEmailNotice({ ok: true, message: res?.data?.message || 'Confirmed ticket sent to your registered email.' });
    } catch (err) {
      setEmailNotice({
        ok: false,
        message: err?.response?.data?.message || 'Email delivery failed. Your reservation remains confirmed.',
      });
    } finally {
      setEmailBusy(false);
    }
  };

  const resetForRetry = () => {
    setSession(null);
    setAuthChallenge(null);
    setAuthCodeInput('');
    setRemainingAttempts(null);
    setErrorMsg('');
    setPaymentState('PENDING');
    setScreen('SELECT');
  };

  const formattedCountdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-4">
      {/* Persistent TEST MODE / SIMULATED PAYMENT Banner */}
      <div className="px-3.5 py-2 rounded-md bg-[#19150B] border border-[#C7AD85]/45 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[#E5D3B3]">
        <span className="inline-flex items-center gap-1.5">
          <FlaskConical className="w-3.5 h-3.5 text-[#C7AD85]" />
          TEST MODE · SIMULATED PAYMENT GATEWAY
        </span>
        <span className="text-[#C7AD85]">No Real Money Charged</span>
      </div>

      {/* Top Status & Reservation Summary */}
      <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.1] text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
          <div>
            <p className="text-white font-medium">
              {hotelReservation
                ? `${hotelReservation.hotelName || hotelReservation.hotel_name} (${hotelReservation.city || 'Stay'})`
                : transportBooking
                  ? `Transport Reservation ${entityRef}`
                  : `${route?.origin?.name || route?.origin?.code} → ${route?.destination?.name || route?.destination?.code}`}
            </p>
            <p className="font-mono text-[11px] text-[#C7AD85]">
              Ref: {entityRef}
              {journeyDate ? ` • ${journeyDate}` : ''}
              {travelClass ? ` • ${travelClass}` : ''}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-lg text-[#C7AD85] font-semibold block">
              ₹{resolvedAmount.toLocaleString('en-IN')}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#E5D3B3]">
              {STATUS_BADGE_MAP[paymentState] || paymentState}
            </span>
          </div>
        </div>
        {screen === 'SELECT' && (
          <p className="text-[11px] text-[#E5D3B3]">
            Your reservation has been created and is awaiting payment.
          </p>
        )}
        {Array.isArray(passengers) && passengers.length > 0 && (
          <p className="text-[11px] text-[#B8BEC7]">
            Travellers ({passengers.length}): {passengers.map((p) => p.name).filter(Boolean).join(', ')}
          </p>
        )}
      </div>

      {/* SCREEN 1: Payment Method Selection + Inline Fictional Card Token */}
      {screen === 'SELECT' && (
        <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Select Payment Method
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              {
                id: 'MOCK_CARD',
                title: 'Debit / Credit Card',
                subtitle: 'Test card tokens + Simulated Bank OTP',
                icon: CreditCard,
                disabled: false,
              },
              {
                id: 'MOCK_UPI',
                title: 'UPI QR (Demo)',
                subtitle: 'Demo QR + Simulated UPI PIN',
                icon: QrCode,
                disabled: false,
              },
              {
                id: 'MOCK_NETBANKING',
                title: 'Net Banking',
                subtitle: 'Simulated bank portal & auth',
                icon: Building2,
                disabled: false,
              },
              {
                id: 'TRAVEL_WALLET',
                title: 'Aveora Wallet',
                subtitle: walletLoading
                  ? 'Loading balance...'
                  : walletInfo
                    ? `Balance: ₹${walletBalance.toLocaleString('en-IN')}${!walletActive ? ' (Frozen)' : !walletSufficient ? ' · Insufficient' : ''}`
                    : 'Wallet unavailable',
                icon: Wallet,
                disabled: walletLoading || !walletSufficient,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => {
                    setSelectedMethod(opt.id);
                    setErrorMsg('');
                  }}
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

          {selectedMethod === 'MOCK_CARD' && (
            <div className="p-3 rounded bg-[#0B111A] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label htmlFor={`${baseId}-card-holder`} className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">
                  Cardholder Name
                </label>
                <input
                  id={`${baseId}-card-holder`}
                  type="text"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                  className="w-full h-10 px-2.5 rounded bg-[#060A10] border border-white/[0.14] text-white focus:border-[#C7AD85] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-test-card`} className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">
                  Test Card Token (No real PAN)
                </label>
                <select
                  id={`${baseId}-test-card`}
                  value={testCardId}
                  onChange={(e) => setTestCardId(e.target.value)}
                  className="w-full h-10 px-2 rounded bg-[#060A10] border border-white/[0.14] text-white font-mono focus:border-[#C7AD85] focus:outline-none"
                >
                  {TEST_CARDS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${baseId}-test-exp`} className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">
                  Test Expiry
                </label>
                <input
                  id={`${baseId}-test-exp`}
                  type="text"
                  value={testExpiry}
                  onChange={(e) => setTestExpiry(e.target.value)}
                  placeholder="MM/YY"
                  className="w-full h-10 px-2.5 rounded bg-[#060A10] border border-white/[0.14] text-white font-mono focus:border-[#C7AD85] focus:outline-none"
                />
              </div>
            </div>
          )}

          {selectedMethod === 'TRAVEL_WALLET' && walletInfo && !walletSufficient && (
            <div className="p-2.5 rounded bg-[#19150B] border border-[#C7AD85]/40 text-[11px] text-[#E5D3B3]">
              Insufficient wallet balance (need ₹{(resolvedAmount - walletBalance).toLocaleString('en-IN')} more). Choose Card, UPI, or Net Banking.
            </div>
          )}

          {errorMsg && (
            <div role="status" aria-live="polite" className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={busy || (selectedMethod === 'TRAVEL_WALLET' && !walletSufficient)}
              onClick={handleStartSelectedMethod}
              className="px-5 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>
                {selectedMethod === 'MOCK_CARD'
                  ? 'Continue to Bank OTP'
                  : selectedMethod === 'TRAVEL_WALLET'
                    ? `Pay ₹${resolvedAmount.toLocaleString('en-IN')} via Wallet`
                    : 'Proceed to Payment'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 2B: Simulated Card Bank OTP Authentication */}
      {screen === 'CARD_OTP' && (
        <form
          method="POST"
          onSubmit={handleVerifyAuthAndPay}
          className="p-4 rounded-lg bg-[#060A10] border border-[#C7AD85]/40 space-y-3.5 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono uppercase tracking-[0.14em] text-[#C7AD85] inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              SIMULATED BANK AUTHENTICATION · DEMO OTP
            </span>
            <span className="font-mono text-[11px] text-[#E5D3B3] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formattedCountdown}
            </span>
          </div>

          <div className="p-3 rounded bg-[#0B111A] border border-white/[0.08] space-y-1">
            <p className="text-white font-medium">Your bank requires additional authentication.</p>
            <p className="text-[11px] text-[#B8BEC7]">
              Card: <span className="font-mono text-[#E5D3B3]">{authChallenge?.masked_target || testCardId}</span> &bull; Amount:{' '}
              <span className="font-mono text-[#C7AD85]">₹{resolvedAmount.toLocaleString('en-IN')}</span>
            </p>
            <p className="text-[10.5px] font-mono text-[#C7AD85]">
              DEMO OTP (Test Mode Only): Enter <strong>123456</strong> &bull; Never sent via email or SMS.
            </p>
          </div>

          <div>
            <label htmlFor={`${baseId}-card-otp`} className="block text-[10px] font-mono uppercase text-[#E5D3B3] mb-1">
              Demo OTP Verification Code
            </label>
            <p id={`${baseId}-card-otp-hint`} className="text-[10.5px] text-[#858D99] mb-1.5">
              Enter the 6-digit simulated bank OTP ({remainingAttempts ?? 3} attempt(s) remaining).
            </p>
            <input
              id={`${baseId}-card-otp`}
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              pattern="\d{6}"
              maxLength={6}
              required
              aria-describedby={`${baseId}-card-otp-hint`}
              aria-invalid={Boolean(errorMsg)}
              value={authCodeInput}
              onChange={(e) => {
                setAuthCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="123456"
              className="w-full h-12 px-3.5 rounded bg-[#0B111A] border border-[#C7AD85]/45 text-white font-mono text-base tracking-[0.35em] focus:border-[#C7AD85] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div role="status" aria-live="polite" className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={busy || cooldownLeft > 0}
              onClick={handleResendAuth}
              className="text-[11px] font-mono text-[#C7AD85] hover:text-white disabled:opacity-45 cursor-pointer"
            >
              {cooldownLeft > 0 ? `Resend Demo OTP in ${cooldownLeft}s` : 'Resend Demo OTP'}
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRunScenario('CANCELLED')}
                className="px-3.5 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] text-[#B8BEC7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRunScenario('FAILURE')}
                className="px-3.5 py-2 rounded-full bg-[#1D0B0E] border border-red-500/45 text-red-200 cursor-pointer"
              >
                Simulate Fail
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer disabled:opacity-50"
              >
                Verify OTP &amp; Pay ₹{resolvedAmount.toLocaleString('en-IN')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* SCREEN 3A: UPI QR Simulation */}
      {screen === 'UPI_QR' && (
        <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5 text-xs text-center">
          <div className="flex items-center justify-between text-left">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Simulated UPI QR Payment
            </span>
            <span className="font-mono text-[11px] text-[#E5D3B3] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formattedCountdown}
            </span>
          </div>

          <DemoQrMatrix seedText={session?.demo_qr_payload || session?.payment_id} />

          <div className="space-y-1">
            <p className="font-mono text-white">
              Amount: ₹{resolvedAmount.toLocaleString('en-IN')} &bull; Ref: {session?.payment_id}
            </p>
            <p className="text-[11px] text-[#858D99]">
              SIMULATED QR — Never scan or pay with real money. Proceed below to enter the fictional Demo UPI PIN.
            </p>
          </div>

          <div className="text-left">
            <label htmlFor={`${baseId}-upi-id`} className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">
              Demo UPI Handle
            </label>
            <input
              id={`${baseId}-upi-id`}
              name="demo_upi_id"
              type="text"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={demoUpiId}
              onChange={(e) => setDemoUpiId(e.target.value)}
              className="w-full h-11 px-3 rounded bg-[#0B111A] border border-white/[0.14] text-white font-mono focus:border-[#C7AD85] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
            <button type="button" onClick={resetForRetry} className="text-[#858D99] hover:text-white cursor-pointer">
              Change Method
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRunScenario('CANCELLED')}
                className="px-3.5 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] text-[#B8BEC7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleInitiateAuth(demoUpiId, 'UPI_AUTH')}
                className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                Proceed to Simulated UPI PIN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 3B: Simulated UPI Authentication (Demo PIN) */}
      {screen === 'UPI_AUTH' && (
        <form
          method="POST"
          onSubmit={handleVerifyAuthAndPay}
          className="p-4 rounded-lg bg-[#060A10] border border-[#C7AD85]/40 space-y-3.5 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase tracking-[0.14em] text-[#C7AD85] inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              SIMULATED UPI AUTHENTICATION
            </span>
            <span className="font-mono text-[11px] text-[#E5D3B3]">{formattedCountdown}</span>
          </div>

          <div className="p-3 rounded bg-[#0B111A] border border-white/[0.08] space-y-1">
            <p className="text-white font-medium">Enter your fictional Demo UPI PIN to authorize.</p>
            <p className="text-[11px] text-[#B8BEC7]">
              UPI Handle: <span className="font-mono text-[#E5D3B3]">{authChallenge?.masked_target || demoUpiId}</span> &bull; ₹{resolvedAmount.toLocaleString('en-IN')}
            </p>
            <p className="text-[10.5px] font-mono text-[#C7AD85]">
              DEMO UPI PIN: <strong>1234</strong> &bull; Never enter your real bank UPI PIN.
            </p>
          </div>

          <div>
            <label htmlFor={`${baseId}-upi-pin`} className="block text-[10px] font-mono uppercase text-[#E5D3B3] mb-1">
              Demo UPI PIN
            </label>
            <p id={`${baseId}-upi-pin-hint`} className="text-[10.5px] text-[#858D99] mb-1.5">
              Fictional 4-digit test PIN ({remainingAttempts ?? 3} attempt(s) remaining).
            </p>
            <input
              id={`${baseId}-upi-pin`}
              name="pin"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              pattern="\d{4,6}"
              maxLength={6}
              required
              aria-describedby={`${baseId}-upi-pin-hint`}
              aria-invalid={Boolean(errorMsg)}
              value={authCodeInput}
              onChange={(e) => {
                setAuthCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="1234"
              className="w-full h-12 px-3.5 rounded bg-[#0B111A] border border-[#C7AD85]/45 text-white font-mono text-base tracking-[0.4em] focus:border-[#C7AD85] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div role="status" aria-live="polite" className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleRunScenario('CANCELLED')}
              className="px-3.5 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] text-[#B8BEC7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleRunScenario('FAILURE')}
              className="px-3.5 py-2 rounded-full bg-[#1D0B0E] border border-red-500/45 text-red-200 cursor-pointer"
            >
              Simulate Decline
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer disabled:opacity-50"
            >
              Authorize Simulated UPI
            </button>
          </div>
        </form>
      )}

      {/* SCREEN 4A: Net Banking Bank Selection */}
      {screen === 'NETBANKING_DETAILS' && (
        <form
          method="POST"
          onSubmit={(e) => {
            e.preventDefault();
            handleInitiateAuth(selectedBank, 'NETBANKING_AUTH');
          }}
          className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Simulated Net Banking Selection
            </span>
            <button type="button" onClick={resetForRetry} className="text-[#858D99] hover:text-white cursor-pointer">
              Change Method
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DEMO_BANKS.map((bank) => (
              <button
                key={bank.code}
                type="button"
                onClick={() => setSelectedBank(bank.code)}
                className={`p-2.5 rounded border text-center cursor-pointer ${
                  selectedBank === bank.code
                    ? 'bg-[#C7AD85]/15 border-[#C7AD85] text-white'
                    : 'bg-[#0B111A] border-white/[0.12] text-[#B8BEC7]'
                }`}
              >
                <span className="inline-flex w-7 h-7 rounded-full bg-white/10 items-center justify-center font-mono text-[10px] text-[#C7AD85] mb-1">
                  {bank.tag}
                </span>
                <p className="text-[10.5px] font-medium truncate">{bank.name}</p>
              </button>
            ))}
          </div>

          <div>
            <label htmlFor={`${baseId}-nb-user`} className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">
              Simulated Demo Customer Reference (Do not enter real banking credentials)
            </label>
            <input
              id={`${baseId}-nb-user`}
              name="demo_bank_user"
              type="text"
              required
              value={demoBankUser}
              onChange={(e) => setDemoBankUser(e.target.value)}
              className="w-full h-11 px-3 rounded bg-[#0B111A] border border-white/[0.14] text-white font-mono focus:border-[#C7AD85] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => handleRunScenario('CANCELLED')}
              className="px-4 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] text-[#B8BEC7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              Proceed to Bank Auth
            </button>
          </div>
        </form>
      )}

      {/* SCREEN 4B: Simulated Net Banking Portal Authentication */}
      {screen === 'NETBANKING_AUTH' && (
        <form
          method="POST"
          onSubmit={handleVerifyAuthAndPay}
          className="p-4 rounded-lg bg-[#060A10] border border-[#C7AD85]/40 space-y-3.5 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase tracking-[0.14em] text-[#C7AD85] inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              SIMULATED BANK PORTAL AUTHENTICATION
            </span>
            <span className="font-mono text-[11px] text-[#E5D3B3]">{formattedCountdown}</span>
          </div>

          <div className="p-3 rounded bg-[#0B111A] border border-white/[0.08] space-y-1">
            <p className="text-white font-medium">
              {DEMO_BANKS.find((b) => b.code === selectedBank)?.name || selectedBank} — Simulated Authorization
            </p>
            <p className="text-[11px] text-[#B8BEC7]">
              Demo Customer: <span className="font-mono text-[#E5D3B3]">{demoBankUser}</span> &bull; ₹{resolvedAmount.toLocaleString('en-IN')}
            </p>
            <p className="text-[10.5px] font-mono text-[#C7AD85]">
              DEMO BANK AUTH CODE: <strong>123456</strong> &bull; Never enter real internet banking credentials.
            </p>
          </div>

          <div>
            <label htmlFor={`${baseId}-nb-otp`} className="block text-[10px] font-mono uppercase text-[#E5D3B3] mb-1">
              Demo Bank Authorization Code
            </label>
            <p id={`${baseId}-nb-otp-hint`} className="text-[10.5px] text-[#858D99] mb-1.5">
              Enter 6-digit simulated bank code ({remainingAttempts ?? 3} attempt(s) remaining).
            </p>
            <input
              id={`${baseId}-nb-otp`}
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              aria-describedby={`${baseId}-nb-otp-hint`}
              aria-invalid={Boolean(errorMsg)}
              value={authCodeInput}
              onChange={(e) => {
                setAuthCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="123456"
              className="w-full h-12 px-3.5 rounded bg-[#0B111A] border border-[#C7AD85]/45 text-white font-mono text-base tracking-[0.35em] focus:border-[#C7AD85] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div role="status" aria-live="polite" className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={busy || cooldownLeft > 0}
              onClick={handleResendAuth}
              className="text-[11px] font-mono text-[#C7AD85] hover:text-white disabled:opacity-45 cursor-pointer"
            >
              {cooldownLeft > 0 ? `Resend Code in ${cooldownLeft}s` : 'Resend Code'}
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRunScenario('FAILURE')}
                className="px-4 py-2 rounded-full bg-[#1D0B0E] border border-red-500/45 text-red-200 cursor-pointer"
              >
                Simulate Bank Failure
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer disabled:opacity-50"
              >
                Approve Demo Debit
              </button>
            </div>
          </div>
        </form>
      )}

      {/* SCREEN 5: Processing */}
      {screen === 'PROCESSING' && (
        <div className="p-6 rounded-lg bg-[#060A10] border border-white/[0.12] text-center space-y-2.5">
          <Loader2 className="w-8 h-8 animate-spin text-[#C7AD85] mx-auto" />
          <h4 className="font-atelier text-2xl text-white">Payment Processing</h4>
          <p className="text-xs text-[#B8BEC7]">
            Verifying simulated authentication &amp; settling with Aveora backend ledger...
          </p>
        </div>
      )}

      {/* SCREEN 6: Payment Successful & Confirmed + Receipt */}
      {screen === 'SUCCESS' && (
        <div className="p-5 rounded-lg bg-[#060A10] border border-[#4E8B63]/45 space-y-4 text-xs">
          <div className="text-center space-y-1.5">
            <CheckCircle2 className="w-8 h-8 text-[#6EE7B7] mx-auto" />
            <h4 className="font-atelier text-2xl text-white">Reservation Confirmed</h4>
            <p className="font-mono text-[#C7AD85]">
              DEMO / SIMULATED PAYMENT &bull; Transaction: {resultData?.payment_id || session?.payment_id || 'VERIFIED'}
            </p>
          </div>

          <div className="p-3 rounded bg-[#0B111A] border border-white/[0.08] grid grid-cols-2 gap-2 text-[11px]">
            <span className="text-[#858D99]">Payment Status:</span>
            <span className="font-mono text-[#6EE7B7] text-right">PAYMENT_SUCCESS (SIMULATED)</span>
            <span className="text-[#858D99]">Booking Status:</span>
            <span className="font-mono text-[#C7AD85] text-right">CONFIRMED</span>
            <span className="text-[#858D99]">Method:</span>
            <span className="font-mono text-white text-right">{resultData?.payment_method || selectedMethod}</span>
          </div>

          {emailNotice && (
            <div
              className={`p-2.5 rounded border text-[11px] ${
                emailNotice.ok
                  ? 'bg-[#0F1D18] border-[#4E8B63]/45 text-[#91B39A]'
                  : 'bg-[#1D0B0E] border-red-500/40 text-red-200'
              }`}
            >
              {emailNotice.message}
            </div>
          )}

          {errorMsg && (
            <div role="status" aria-live="polite" className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {(resultData?.payment_id || session?.payment_id) && selectedMethod !== 'TRAVEL_WALLET' && (
              <button
                type="button"
                disabled={receiptBusy}
                onClick={handleDownloadReceiptPdf}
                className="px-4 py-2 rounded-full bg-[#0B111A] border border-[#C7AD85]/50 text-[#E5D3B3] font-mono text-[10.5px] uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {receiptBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>Download Receipt PDF</span>
              </button>
            )}

            {railBookingId && (
              <>
                <button
                  type="button"
                  disabled={ticketBusy}
                  onClick={handleDownloadTicketPdf}
                  className="px-4 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold text-[10.5px] uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {ticketBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>Download PDF Ticket</span>
                </button>

                <button
                  type="button"
                  disabled={emailBusy}
                  onClick={handleResendTicketEmail}
                  className="px-4 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] hover:border-[#C7AD85] text-white font-mono text-[10.5px] uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {emailBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                  <span>{emailNotice?.ok ? 'Resend Ticket Email' : 'Send Ticket Email'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* SCREEN 7: Failed / Cancelled / Expired */}
      {(screen === 'FAILED' || screen === 'CANCELLED' || screen === 'EXPIRED') && (
        <div className="p-5 rounded-lg bg-[#1D0B0E]/60 border border-red-500/40 text-center space-y-3 text-xs">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
          <h4 className="font-atelier text-2xl text-white">
            {screen === 'CANCELLED'
              ? 'Payment Cancelled'
              : screen === 'EXPIRED'
                ? 'Payment Session Expired'
                : 'Payment Failed'}
          </h4>
          <p className="text-red-200/90 max-w-md mx-auto">
            {errorMsg || 'Simulated transaction did not complete. Your reservation remains Pending Payment.'}
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={resetForRetry}
              className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Payment</span>
            </button>
          </div>
        </div>
      )}

      {/* Developer Test Scenarios Panel (dev/admin only, never bypasses backend rules) */}
      {showDevControls && screen !== 'SUCCESS' && screen !== 'PROCESSING' && (
        <div className="p-3 rounded-md bg-[#0B111A] border border-white/[0.1] space-y-2 text-[10.5px]">
          <span className="font-mono uppercase tracking-wider text-[#858D99] block">
            Developer Test Simulator (Failure / Edge Scenarios)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Fail', scenario: 'FAILURE' },
              { label: 'Cancel', scenario: 'CANCELLED' },
              { label: 'Expired', scenario: 'EXPIRED' },
              { label: 'Network Timeout', scenario: 'NETWORK_INTERRUPTION' },
            ].map((item) => (
              <button
                key={item.scenario}
                type="button"
                disabled={busy}
                onClick={() => handleRunScenario(item.scenario)}
                className="px-2.5 py-1 rounded bg-[#060A10] border border-white/[0.14] hover:border-[#C7AD85] text-[#D4DDD6] font-mono cursor-pointer disabled:opacity-45"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
