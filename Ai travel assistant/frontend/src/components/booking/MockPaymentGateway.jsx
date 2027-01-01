import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FlaskConical,
  Loader2,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { bookingApi, mockPaymentApi, walletApi } from '../../services/api';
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

export default function MockPaymentGateway({
  booking,
  route,
  journeyDate,
  travelClass,
  passengers,
  payableAmount,
}) {
  const { user, isAdmin } = useAuth();
  const [selectedMethod, setSelectedMethod] = useState('MOCK_CARD');
  const [screen, setScreen] = useState('SELECT'); // SELECT | CARD_CHALLENGE | UPI_QR | NETBANKING_AUTH | PROCESSING | SUCCESS | FAILED | CANCELLED | EXPIRED
  const [session, setSession] = useState(null);
  const [resultData, setResultData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Card test fields (fictional test tokens only — no real card numbers/CVV)
  const [cardholderName, setCardholderName] = useState(() => user?.name || passengers?.[0]?.name || 'Demo Traveller');
  const [testCardId, setTestCardId] = useState(TEST_CARDS[0].id);
  const [testExpiry, setTestExpiry] = useState('12/29');

  // Net banking test fields
  const [selectedBank, setSelectedBank] = useState(DEMO_BANKS[0].code);
  const [demoBankUser, setDemoBankUser] = useState('demo_customer_01');

  // Wallet
  const [walletInfo, setWalletInfo] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);

  // UPI countdown
  const [secondsLeft, setSecondsLeft] = useState(300);

  // Receipt / Ticket / Email
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [ticketBusy, setTicketBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState(null);

  const showDevControls = import.meta.env.DEV || isAdmin;
  const bookingId = booking?.id;

  useEffect(() => {
    setWalletLoading(true);
    walletApi
      .getWallet()
      .then((res) => setWalletInfo(res?.data?.wallet || null))
      .catch(() => setWalletInfo(null))
      .finally(() => setWalletLoading(false));
  }, [bookingId]);

  useEffect(() => {
    if (booking?.payment_status === 'Paid' && booking?.booking_status === 'Confirmed') {
      setScreen('SUCCESS');
    }
  }, [booking?.payment_status, booking?.booking_status]);

  useEffect(() => {
    if (screen !== 'UPI_QR' || !session?.expires_at) return undefined;
    const tick = () => {
      const rem = Math.max(0, Math.floor((new Date(session.expires_at).getTime() - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [screen, session?.expires_at]);

  const walletBalance = Number(walletInfo?.balance || 0);
  const walletActive = walletInfo?.status === 'ACTIVE';
  const walletSufficient = Boolean(walletInfo) && walletActive && walletBalance >= payableAmount;

  const ensureMockSession = async (method) => {
    const idempotencyKey = `avm_${bookingId}_${method}_${Date.now()}`;
    const res = await mockPaymentApi.createSession({
      booking_id: bookingId,
      payment_method: method,
      idempotency_key: idempotencyKey,
    });
    const sess = res?.data?.data || res?.data;
    setSession(sess);
    return sess;
  };

  const handleStartSelectedMethod = async () => {
    if (!bookingId || busy) return;
    setErrorMsg('');

    if (selectedMethod === 'TRAVEL_WALLET') {
      if (!walletSufficient) {
        setErrorMsg('Insufficient Aveora Wallet balance for this reservation.');
        return;
      }
      setBusy(true);
      setScreen('PROCESSING');
      try {
        const res = await walletApi.payBooking({ booking_id: bookingId });
        setWalletInfo(res.data?.wallet || null);
        setResultData({
          payment_id: res.data?.transaction?.reference || `AVW-${bookingId}`,
          payment_method: 'TRAVEL_WALLET',
          amount: payableAmount,
          booking_reference: booking?.booking_reference,
          mock_status: 'CONFIRMED',
          message: res.data?.message || 'Paid & confirmed via Aveora Wallet.',
        });
        setScreen('SUCCESS');
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      } catch (err) {
        setErrorMsg(err?.response?.data?.message || 'Wallet payment failed.');
        setScreen('FAILED');
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      await ensureMockSession(selectedMethod);
      if (selectedMethod === 'MOCK_CARD') setScreen('CARD_CHALLENGE');
      else if (selectedMethod === 'MOCK_UPI') setScreen('UPI_QR');
      else if (selectedMethod === 'MOCK_NETBANKING') setScreen('NETBANKING_AUTH');
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to start simulated payment session.');
      setScreen('FAILED');
    } finally {
      setBusy(false);
    }
  };

  const handleRunScenario = async (scenario) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    setScreen('PROCESSING');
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
      if (data?.mock_status === 'CONFIRMED' || data?.success) {
        setScreen('SUCCESS');
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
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
    if (!bookingId || ticketBusy) return;
    setTicketBusy(true);
    setErrorMsg('');
    try {
      const res = await bookingApi.getTicketPdf(bookingId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora-Ticket-${booking?.booking_reference || bookingId}.pdf`;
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
    if (!bookingId || emailBusy) return;
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      const res = await bookingApi.resendTicketEmail(bookingId);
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
    setErrorMsg('');
    setScreen('SELECT');
  };

  return (
    <div className="space-y-4">
      {/* Clear TEST MODE / SIMULATED PAYMENT Banner */}
      <div className="px-3.5 py-2 rounded-md bg-[#19150B] border border-[#C7AD85]/45 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[#E5D3B3]">
        <span className="inline-flex items-center gap-1.5">
          <FlaskConical className="w-3.5 h-3.5 text-[#C7AD85]" />
          TEST MODE · INTERNAL SIMULATED PAYMENT GATEWAY
        </span>
        <span className="text-[#C7AD85]">No Real Money Charged</span>
      </div>

      {/* Top Status & Reservation Summary */}
      <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.1] text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
          <div>
            <p className="text-white font-medium">
              {route?.origin?.name || route?.origin?.code} &rarr; {route?.destination?.name || route?.destination?.code}
            </p>
            <p className="font-mono text-[11px] text-[#C7AD85]">
              Ref: {booking?.booking_reference} &bull; {journeyDate} &bull; {travelClass}
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-lg text-[#C7AD85] font-semibold block">
              ₹{Number(payableAmount).toLocaleString('en-IN')}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#E5D3B3]">
              {screen === 'SUCCESS'
                ? 'CONFIRMED · Payment Status: Paid'
                : screen === 'FAILED'
                  ? 'PAYMENT FAILED'
                  : screen === 'CANCELLED'
                    ? 'PAYMENT CANCELLED'
                    : screen === 'EXPIRED'
                      ? 'PAYMENT EXPIRED'
                      : screen === 'PROCESSING'
                        ? 'PAYMENT PROCESSING'
                        : 'PAYMENT PENDING · Payment Status: Pending'}
            </span>
          </div>
        </div>
        {screen === 'SELECT' && (
          <p className="text-[11px] text-[#E5D3B3]">
            Your reservation has been created and is awaiting payment.
          </p>
        )}
        <p className="text-[11px] text-[#B8BEC7]">
          Travellers ({passengers?.length || 1}): {passengers?.map((p) => p.name).filter(Boolean).join(', ')}
        </p>
      </div>

      {/* SCREEN 1: Payment Method Selection */}
      {screen === 'SELECT' && (
        <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Select Simulated Payment Method
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              {
                id: 'MOCK_CARD',
                title: 'Debit / Credit Card',
                subtitle: 'Test card tokens & simulated 3DS',
                icon: CreditCard,
                disabled: false,
              },
              {
                id: 'MOCK_UPI',
                title: 'UPI QR (Demo)',
                subtitle: 'Simulated QR & session timer',
                icon: QrCode,
                disabled: false,
              },
              {
                id: 'MOCK_NETBANKING',
                title: 'Net Banking',
                subtitle: 'Simulated bank portal',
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
                  onClick={() => setSelectedMethod(opt.id)}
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

          {selectedMethod === 'TRAVEL_WALLET' && walletInfo && !walletSufficient && (
            <div className="p-2.5 rounded bg-[#19150B] border border-[#C7AD85]/40 text-[11px] text-[#E5D3B3]">
              Insufficient wallet balance (need ₹{(payableAmount - walletBalance).toLocaleString('en-IN')} more). Select Card, UPI QR, or Net Banking.
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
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
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Complete Payment</span>
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 2: Card Simulation */}
      {screen === 'CARD_CHALLENGE' && (
        <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Simulated Card Checkout (Test Tokens Only)
            </span>
            <button type="button" onClick={resetForRetry} className="text-[#858D99] hover:text-white cursor-pointer">
              Change Method
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">Cardholder Name</label>
              <input
                type="text"
                value={cardholderName}
                onChange={(e) => setCardholderName(e.target.value)}
                className="w-full h-9 px-3 rounded bg-[#0B111A] border border-white/[0.14] text-white focus:border-[#C7AD85] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">Test Card Identifier</label>
              <select
                value={testCardId}
                onChange={(e) => setTestCardId(e.target.value)}
                className="w-full h-9 px-2.5 rounded bg-[#0B111A] border border-white/[0.14] text-white focus:border-[#C7AD85] focus:outline-none font-mono"
              >
                {TEST_CARDS.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">Test Expiry</label>
              <input
                type="text"
                value={testExpiry}
                onChange={(e) => setTestExpiry(e.target.value)}
                placeholder="MM/YY"
                className="w-full h-9 px-3 rounded bg-[#0B111A] border border-white/[0.14] text-white font-mono focus:border-[#C7AD85] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-2.5 rounded bg-[#0B111A] border border-white/[0.08] text-[11px] text-[#B8BEC7]">
            Simulated 3D-Secure Bank Challenge: No real card number or CVV is collected, and no email OTP is sent.
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => handleRunScenario('CANCELLED')}
              className="px-4 py-2 rounded-full bg-[#0B111A] border border-white/[0.16] text-[#B8BEC7] hover:text-white cursor-pointer"
            >
              Cancel Payment
            </button>
            <button
              type="button"
              onClick={() => handleRunScenario('SUCCESS')}
              className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              Authorize &amp; Pay ₹{Number(payableAmount).toLocaleString('en-IN')}
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 3: UPI QR Simulation */}
      {screen === 'UPI_QR' && (
        <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5 text-xs text-center">
          <div className="flex items-center justify-between text-left">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Simulated UPI QR Payment
            </span>
            <span className="font-mono text-[11px] text-[#E5D3B3] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
          </div>

          <DemoQrMatrix seedText={session?.demo_qr_payload || session?.payment_id} />

          <div className="space-y-1">
            <p className="font-mono text-white">
              Amount: ₹{Number(payableAmount).toLocaleString('en-IN')} &bull; Ref: {session?.payment_id}
            </p>
            <p className="text-[11px] text-[#858D99]">
              Waiting for simulated UPI confirmation. This demo QR cannot transfer real funds.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 pt-1">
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
              type="button"
              onClick={() => handleRunScenario('SUCCESS')}
              className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              Simulate Paid
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 4: Net Banking Simulation */}
      {screen === 'NETBANKING_AUTH' && (
        <div className="p-4 rounded-lg bg-[#060A10] border border-white/[0.12] space-y-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Simulated Net Banking Portal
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
            <label className="block text-[10px] font-mono uppercase text-[#858D99] mb-1">
              Simulated Demo User ID (Do not enter real banking credentials)
            </label>
            <input
              type="text"
              value={demoBankUser}
              onChange={(e) => setDemoBankUser(e.target.value)}
              className="w-full h-9 px-3 rounded bg-[#0B111A] border border-white/[0.14] text-white font-mono focus:border-[#C7AD85] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => handleRunScenario('FAILURE')}
              className="px-4 py-2 rounded-full bg-[#1D0B0E] border border-red-500/45 text-red-200 cursor-pointer"
            >
              Simulate Bank Failure
            </button>
            <button
              type="button"
              onClick={() => handleRunScenario('SUCCESS')}
              className="px-5 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              Approve Demo Debit
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 6: Processing */}
      {screen === 'PROCESSING' && (
        <div className="p-6 rounded-lg bg-[#060A10] border border-white/[0.12] text-center space-y-2.5">
          <Loader2 className="w-8 h-8 animate-spin text-[#C7AD85] mx-auto" />
          <h4 className="font-atelier text-2xl text-white">Payment Processing</h4>
          <p className="text-xs text-[#B8BEC7]">
            Verifying simulated transaction with Aveora backend ledger...
          </p>
        </div>
      )}

      {/* SCREEN 7 & 10: Payment Successful & Confirmed + Receipt */}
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
            <span className="font-mono text-[#6EE7B7] text-right">PAID (SIMULATED)</span>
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
            <div className="p-2.5 rounded bg-[#1D0B0E] border border-red-500/40 text-[11px] text-red-200">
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
          </div>
        </div>
      )}

      {/* SCREEN 8 & 9: Failed / Cancelled / Expired */}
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

      {/* Developer Test Scenarios Panel (dev/admin only, never in production for ordinary users) */}
      {showDevControls && screen !== 'SUCCESS' && screen !== 'PROCESSING' && (
        <div className="p-3 rounded-md bg-[#0B111A] border border-white/[0.1] space-y-2 text-[10.5px]">
          <span className="font-mono uppercase tracking-wider text-[#858D99] block">
            Developer Test Simulator (Deterministic Scenarios)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Success', scenario: 'SUCCESS' },
              { label: 'Delayed', scenario: 'DELAYED_SUCCESS' },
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
