import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import { walletApi } from '../../services/api';
import {
  DEMO_NETBANKING_BANKS,
  DemoUpiQrMatrix,
  TEST_CARD_TOKENS,
  formatMmSs,
} from './DemoUpiQrMatrix';

const QUICK_AMOUNTS = [500, 1000, 5000];
const TOPUP_METHODS = [
  { id: 'UPI', label: 'UPI' },
  { id: 'CARD', label: 'Card' },
  { id: 'NETBANKING', label: 'NetBanking' },
];

export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

function formatTxDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function WalletPopover({
  isAuthenticated,
  wallet,
  transactions,
  loading,
  error,
  onRefresh,
  onWalletUpdated,
  onClose,
}) {
  const baseId = useId();
  const [amountInput, setAmountInput] = useState('1000');
  const [method, setMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [txFilter, setTxFilter] = useState('ALL');
  const [pendingOrder, setPendingOrder] = useState(null);
  const [topUpAuthChallenge, setTopUpAuthChallenge] = useState(null);
  const [topUpAuthCode, setTopUpAuthCode] = useState('');
  const [topUpRemainingAttempts, setTopUpRemainingAttempts] = useState(null);
  const [topUpCooldown, setTopUpCooldown] = useState(0);
  const [orderSecondsLeft, setOrderSecondsLeft] = useState(300);
  const [processingState, setProcessingState] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);
  const [upiIdInput, setUpiIdInput] = useState('demo.traveller@aveora');
  const [cardHolderName, setCardHolderName] = useState('Demo Traveller');
  const [cardToken, setCardToken] = useState(TEST_CARD_TOKENS[0].id);
  const [cardExpiry, setCardExpiry] = useState('12/29');
  const [bankCode, setBankCode] = useState(DEMO_NETBANKING_BANKS[0].code);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    if (!topUpAuthChallenge?.resend_available_at) {
      setTopUpCooldown(0);
      return undefined;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((new Date(topUpAuthChallenge.resend_available_at).getTime() - Date.now()) / 1000));
      setTopUpCooldown(rem);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [topUpAuthChallenge?.resend_available_at]);

  useEffect(() => {
    if (!pendingOrder?.expires_at) return undefined;
    const tick = () => {
      const rem = Math.max(0, Math.floor((new Date(pendingOrder.expires_at).getTime() - Date.now()) / 1000));
      setOrderSecondsLeft(rem);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pendingOrder?.expires_at]);

  const isFrozen = String(wallet?.status || 'ACTIVE').toUpperCase() === 'FROZEN';

  const filteredTransactions = (transactions || []).filter((tx) => {
    if (txFilter === 'CREDIT') return tx.type === 'CREDIT';
    if (txFilter === 'DEBIT') return tx.type === 'DEBIT';
    return true;
  });

  const handleToggleFreeze = async () => {
    setActionError('');
    setActionSuccess('');
    setTogglingStatus(true);
    try {
      const next = isFrozen ? 'ACTIVE' : 'FROZEN';
      const res = await walletApi.toggleStatus(next);
      if (res.data?.wallet && onWalletUpdated) {
        onWalletUpdated(res.data.wallet);
      }
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      setActionSuccess(res.data?.message || `Wallet is now ${next}.`);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to update wallet status.');
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleExportStatement = async () => {
    setActionError('');
    setExportingCsv(true);
    try {
      const res = await walletApi.exportStatement();
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aveora_wallet_statement_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to export wallet statement.');
    } finally {
      setExportingCsv(false);
    }
  };

  const activeTargetLabel =
    method === 'UPI' ? upiIdInput.trim() || 'demo.traveller@aveora' : method === 'CARD' ? cardToken : bankCode;

  const resetPendingFlow = () => {
    setPendingOrder(null);
    setTopUpAuthChallenge(null);
    setTopUpRemainingAttempts(null);
    setTopUpAuthCode('');
    setProcessingState('');
  };

  const handleTopUp = async (e) => {
    e.preventDefault();
    setActionError('');
    setActionSuccess('');

    const parsed = Number(amountInput);
    if (!Number.isFinite(parsed) || parsed < 100 || parsed > 100000) {
      setActionError('Enter an amount between ₹100 and ₹1,00,000.');
      return;
    }
    if (method === 'CARD') {
      if (!cardHolderName.trim() || !/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setActionError('Enter fictional cardholder name and MM/YY test expiry (no real PAN/CVV).');
        return;
      }
    }

    setSubmitting(true);
    try {
      const orderRes = await walletApi.createTopUpOrder({ amount: parsed, method, simulated: true });
      const order = orderRes.data;
      setPendingOrder(order);
      setTopUpAuthChallenge(null);
      setTopUpAuthCode('');
      setTopUpRemainingAttempts(null);

      // Card & NetBanking automatically invoke backend AUTHENTICATION_REQUIRED challenge
      if (method === 'CARD' || method === 'NETBANKING') {
        const authRes = await walletApi.initiateTopUpAuth({
          order_id: order.order_id,
          method,
          target_label: activeTargetLabel,
        });
        const challenge = authRes.data?.challenge || { status: 'AUTHENTICATION_REQUIRED' };
        setTopUpAuthChallenge(challenge);
        setTopUpRemainingAttempts(challenge?.remaining_attempts ?? 3);
      }
    } catch (err) {
      setActionError(err.response?.data?.message || err.message || 'Unable to initiate payment.');
      resetPendingFlow();
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitiateTopUpAuth = async (e) => {
    e?.preventDefault?.();
    if (!pendingOrder) return;
    setSubmitting(true);
    setActionError('');
    try {
      const label =
        pendingOrder.method === 'UPI' ? upiIdInput.trim() || 'demo.traveller@aveora' : pendingOrder.method === 'CARD' ? cardToken : bankCode;
      const authRes = await walletApi.initiateTopUpAuth({
        order_id: pendingOrder.order_id,
        method: pendingOrder.method,
        target_label: label,
      });
      const challenge = authRes.data?.challenge || { status: 'AUTHENTICATION_REQUIRED' };
      setTopUpAuthChallenge(challenge);
      setTopUpRemainingAttempts(challenge?.remaining_attempts ?? 3);
      setTopUpAuthCode('');
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to start simulated authentication.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateOutcome = async (scenario) => {
    if (!pendingOrder || submitting) return;
    setSubmitting(true);
    setActionError('');
    setActionSuccess('');
    setProcessingState('PAYMENT_PROCESSING');
    try {
      const label =
        pendingOrder.method === 'UPI' ? upiIdInput.trim() || 'demo.traveller@aveora' : pendingOrder.method === 'CARD' ? cardToken : bankCode;
      const simRes = await walletApi.simulateTopUpOutcome({
        order_id: pendingOrder.order_id,
        scenario,
        upi_mode: pendingOrder.method === 'UPI' && scenario === 'SUCCESS' ? 'DEMO_QR' : undefined,
        payment_account: label,
      });
      if (simRes.data?.success && simRes.data?.wallet) {
        if (onWalletUpdated) onWalletUpdated(simRes.data.wallet, simRes.data.transaction);
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
        setActionSuccess(simRes.data.message || `Added ${formatINR(pendingOrder.amount)} to wallet.`);
        resetPendingFlow();
      } else {
        setActionError(simRes.data?.message || `Simulated top-up ${scenario.toLowerCase()}. Wallet was not credited.`);
        resetPendingFlow();
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Simulated wallet outcome failed.');
      resetPendingFlow();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendTopUpOtp = async () => {
    if (!pendingOrder || topUpCooldown > 0) return;
    setResendingOtp(true);
    setActionError('');
    try {
      const res = await walletApi.resendTopUpAuth({ order_id: pendingOrder.order_id });
      const challenge = res.data?.challenge || { status: 'AUTHENTICATION_REQUIRED' };
      setTopUpAuthChallenge(challenge);
      setTopUpRemainingAttempts(challenge?.remaining_attempts ?? 3);
      setTopUpAuthCode('');
      setActionSuccess('New simulated OTP/PIN session issued.');
    } catch (err) {
      const retry = err.response?.data?.retry_after_seconds;
      if (retry) {
        setTopUpAuthChallenge((prev) => ({
          ...(prev || {}),
          resend_available_at: new Date(Date.now() + Number(retry) * 1000).toISOString(),
        }));
      }
      setActionError(err.response?.data?.message || 'Unable to resend demo code yet.');
    } finally {
      setResendingOtp(false);
    }
  };

  const handleConfirmPendingPayment = async (e) => {
    e.preventDefault();
    if (!pendingOrder || !topUpAuthChallenge) return;
    if (!topUpAuthCode.trim()) {
      setActionError('Enter the demo verification code to complete top-up.');
      return;
    }
    setSubmitting(true);
    setActionError('');
    setActionSuccess('');
    setProcessingState('PAYMENT_PROCESSING');
    try {
      const label =
        pendingOrder.method === 'UPI' ? upiIdInput.trim() || 'demo.traveller@aveora' : pendingOrder.method === 'CARD' ? cardToken : bankCode;
      const vRes = await walletApi.verifyTopUpAuth({
        order_id: pendingOrder.order_id,
        challenge_id: topUpAuthChallenge.challenge_id,
        code: topUpAuthCode.trim(),
      });
      const verifyRes = await walletApi.verifyTopUpOrder({
        order_id: pendingOrder.order_id,
        amount: pendingOrder.amount,
        method: pendingOrder.method,
        payment_account: label,
        verification_token: vRes.data?.verification_token,
        simulated: true,
      });
      const updatedWallet = verifyRes.data?.wallet;
      const newTx = verifyRes.data?.transaction;
      if (updatedWallet && onWalletUpdated) onWalletUpdated(updatedWallet, newTx);
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      setActionSuccess(verifyRes.data?.message || `Added ${formatINR(pendingOrder.amount)} to wallet.`);
      resetPendingFlow();
    } catch (err) {
      setProcessingState('');
      const rem = err.response?.data?.remaining_attempts;
      if (rem !== undefined) setTopUpRemainingAttempts(rem);
      setActionError(err.response?.data?.message || 'Simulated top-up verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Aveora Travel Wallet"
      className="w-[340px] sm:w-[376px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#070C12]/95 backdrop-blur-2xl border border-[#C7AD85]/30 shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden text-white"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-white/[0.02]">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/40 flex items-center justify-center">
            <Wallet className="w-3.5 h-3.5 text-[#C7AD85]" />
          </span>
          <div>
            <p className="font-atelier text-sm tracking-wide text-white leading-none">
              Aveora Wallet
            </p>
            <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#858D99] mt-0.5">
              Concierge Ledger
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {isAuthenticated && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh wallet"
              className="p-1.5 rounded-full text-[#858D99] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet"
            className="p-1.5 rounded-full text-[#858D99] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="p-5 text-center space-y-3">
          <div className="mx-auto w-11 h-11 rounded-full bg-[#C7AD85]/10 border border-[#C7AD85]/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#C7AD85]" />
          </div>
          <div className="space-y-1">
            <h3 className="font-atelier text-lg text-white">Your Private Travel Vault</h3>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Sign in to view your Aveora Wallet balance, add funds, and settle reservations instantly.
            </p>
          </div>
          <div className="pt-1 flex items-center gap-2">
            <Link
              to="/login"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.18em] transition-colors text-center"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-full border border-white/[0.2] hover:border-[#C7AD85]/60 text-white text-[10.5px] uppercase tracking-[0.18em] transition-colors text-center"
            >
              Join
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {/* Balance Card + Freeze Toggle */}
          <div className="rounded-xl bg-gradient-to-br from-[#0F1722] to-[#080D14] border border-[#C7AD85]/28 p-3.5 flex items-center justify-between gap-2">
            <div>
              <span className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-[#858D99]">
                Available Balance
              </span>
              <p className="font-atelier text-2xl text-white mt-0.5 tracking-tight">
                {loading && !wallet ? 'Loading...' : formatINR(wallet?.balance)}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[9px] font-mono uppercase tracking-[0.18em] ${
                  isFrozen
                    ? 'bg-[#261114] border-[#EF4444]/40 text-[#FCA5A5]'
                    : 'bg-[#101A14] border-[#34D399]/30 text-[#6EE7B7]'
                }`}
              >
                {wallet?.status || 'ACTIVE'}
              </span>
              <button
                type="button"
                disabled={togglingStatus}
                onClick={handleToggleFreeze}
                className="inline-flex items-center gap-1 text-[10px] font-mono text-[#A4A6AA] hover:text-[#C7AD85] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isFrozen ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{isFrozen ? 'Unfreeze' : 'Freeze'}</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-lg bg-[#DC2626]/15 border border-[#EF4444]/40 text-[11px] text-[#FCA5A5]">
              {error}
            </div>
          )}

          {/* Add Funds Form or Active Simulated Payment Flow */}
          {pendingOrder && topUpAuthChallenge ? (
            <form method="POST" onSubmit={handleConfirmPendingPayment} className="rounded-xl bg-[#0C121B] border border-[#C7AD85]/45 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                  SIMULATED {pendingOrder.method} AUTH &bull; {processingState || 'AUTHENTICATION_REQUIRED'}
                </span>
                <span className="font-mono text-xs text-white font-semibold">
                  {formatINR(pendingOrder.amount)}
                </span>
              </div>
              <p className="text-[11px] text-white">
                {pendingOrder.method === 'UPI'
                  ? 'Enter your simulated Demo UPI PIN.'
                  : pendingOrder.method === 'NETBANKING'
                  ? 'Your simulated bank portal requires a Demo Authentication Code.'
                  : 'Your bank requires additional authentication.'}
                {topUpAuthChallenge.masked_target ? ` (${topUpAuthChallenge.masked_target})` : ''}
              </p>
              <p id={`${baseId}-topup-otp-hint`} className="text-[10px] font-mono text-[#C7AD85]">
                TEST MODE: Demo {pendingOrder.method === 'UPI' ? 'PIN 1234' : 'OTP 123456'} (never emailed/SMS)
                {topUpRemainingAttempts !== null ? ` · ${topUpRemainingAttempts} attempts left` : ''}
              </p>
              <label htmlFor={`${baseId}-topup-otp-input`} className="block text-[10px] uppercase tracking-[0.14em] text-[#B8BEC7]">
                Demo {pendingOrder.method === 'UPI' ? 'UPI PIN' : 'Bank OTP'}
              </label>
              <input
                id={`${baseId}-topup-otp-input`}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{4,6}"
                maxLength={6}
                required
                aria-describedby={`${baseId}-topup-otp-hint`}
                aria-invalid={Boolean(actionError)}
                value={topUpAuthCode}
                onChange={(e) => {
                  setTopUpAuthCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (actionError) setActionError('');
                }}
                placeholder={pendingOrder.method === 'UPI' ? '1234' : '123456'}
                className="w-full px-3 py-2 rounded-lg bg-[#070B11] border border-[#C7AD85]/45 focus:border-[#C7AD85] focus:outline-none text-sm font-mono tracking-[0.35em] text-white"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Processing...' : `Verify & Add ${formatINR(pendingOrder.amount)}`}
                </button>
                <button
                  type="button"
                  disabled={submitting || resendingOtp || topUpCooldown > 0}
                  onClick={handleResendTopUpOtp}
                  className="px-2.5 py-2 rounded-lg border border-white/15 text-[10px] font-mono text-[#C7AD85] hover:text-white cursor-pointer disabled:opacity-50"
                >
                  {topUpCooldown > 0 ? `Resend (${topUpCooldown}s)` : resendingOtp ? 'Sending...' : 'Resend OTP'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateOutcome('FAILURE')}
                  className="text-[10px] font-mono text-red-300 hover:text-red-200 underline cursor-pointer disabled:opacity-50"
                >
                  Simulate Fail
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateOutcome('CANCELLED')}
                  className="text-[10px] font-mono text-[#A4A6AA] hover:text-white cursor-pointer disabled:opacity-50"
                >
                  Cancel Payment
                </button>
              </div>
              {actionError && <p role="status" aria-live="polite" className="text-[11px] text-[#FCA5A5]">{actionError}</p>}
            </form>
          ) : pendingOrder && pendingOrder.method === 'UPI' ? (
            <div className="rounded-xl bg-[#0C121B] border border-[#C7AD85]/45 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                  SIMULATED UPI &bull; PAYMENT PENDING
                </span>
                <span className="font-mono text-xs text-white font-semibold">
                  {formatINR(pendingOrder.amount)}
                </span>
              </div>
              <p className="text-[10.5px] text-[#C7D0C7] leading-snug">
                Waiting for simulated UPI payment confirmation ({formatMmSs(orderSecondsLeft)} remaining).
              </p>
              <div className="flex items-center gap-3">
                <DemoUpiQrMatrix seedText={pendingOrder.demo_qr_payload || pendingOrder.order_id} sizePx={86} />
                <div className="min-w-0 flex-1 space-y-1 text-[10px] font-mono">
                  <div className="text-[#858D99]">REF: {pendingOrder.order_id}</div>
                  <div className="text-white truncate">UPI ID: {upiIdInput || 'demo.traveller@aveora'}</div>
                  <div className="text-[#C7AD85]">TEST MODE &bull; NO REAL TRANSFER</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateOutcome('SUCCESS')}
                  className="py-1.5 px-2 rounded-lg bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10px] font-semibold uppercase tracking-[0.08em] cursor-pointer disabled:opacity-50"
                >
                  Simulate Success
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateOutcome('FAILURE')}
                  className="py-1.5 px-2 rounded-lg bg-[#261114] border border-red-500/40 text-[10px] font-mono text-red-300 cursor-pointer disabled:opacity-50"
                >
                  Simulate Fail
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateOutcome('CANCELLED')}
                  className="py-1.5 px-2 rounded-lg border border-white/15 text-[10px] font-mono text-[#A4A6AA] hover:text-white cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleInitiateTopUpAuth}
                className="w-full py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.12] text-[10px] font-mono text-[#C7AD85] cursor-pointer disabled:opacity-50"
              >
                Or Authorize with Demo UPI PIN (1234)
              </button>
              {actionError && <p role="status" aria-live="polite" className="text-[11px] text-[#FCA5A5]">{actionError}</p>}
            </div>
          ) : (
            <form onSubmit={handleTopUp} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B8BEC7]">
                Add Funds
              </span>
              <div className="flex items-center gap-1" role="tablist" aria-label="Wallet top-up method">
                {TOPUP_METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={method === m.id}
                    onClick={() => {
                      setMethod(m.id);
                      setActionError('');
                      setActionSuccess('');
                    }}
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono transition-colors cursor-pointer border ${
                      method === m.id
                        ? 'bg-[#C7AD85]/20 text-[#C7AD85] border-[#C7AD85]/50'
                        : 'text-[#858D99] border-white/[0.1] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'CARD' && (
              <div className="rounded-xl bg-white/[0.03] border border-[#C7AD85]/25 p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[9.5px] font-mono text-[#C7AD85]">
                  <span>FICTIONAL TEST CARD</span>
                  <span>OTP: 123456</span>
                </div>
                <input
                  type="text"
                  value={cardHolderName}
                  onChange={(e) => setCardHolderName(e.target.value)}
                  placeholder="Cardholder Name (Demo)"
                  aria-label="Fictional cardholder name"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#070B11] border border-white/[0.12] text-[11px] text-white"
                />
                <div className="grid grid-cols-12 gap-1.5">
                  <select
                    value={cardToken}
                    onChange={(e) => setCardToken(e.target.value)}
                    aria-label="Select fictional test card token"
                    className="col-span-8 px-2 py-1.5 rounded-lg bg-[#070B11] border border-white/[0.12] text-[10.5px] font-mono text-white"
                  >
                    {TEST_CARD_TOKENS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="MM/YY"
                    aria-label="Fictional test expiry"
                    className="col-span-4 px-2 py-1.5 rounded-lg bg-[#070B11] border border-white/[0.12] text-[10.5px] font-mono text-white text-center"
                  />
                </div>
              </div>
            )}

            {method === 'NETBANKING' && (
              <div className="rounded-xl bg-white/[0.03] border border-[#C7AD85]/25 p-2.5 space-y-1.5">
                <span className="text-[9.5px] font-mono text-[#C7AD85] block">
                  SIMULATED BANK PORTAL (AUTH CODE: 123456)
                </span>
                <select
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  aria-label="Select demo bank"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#070B11] border border-white/[0.12] text-[11px] font-mono text-white"
                >
                  {DEMO_NETBANKING_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}

            {method === 'UPI' && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.1] p-2.5 space-y-1.5">
                <span className="text-[9.5px] font-mono text-[#9BA3B2] block">
                  SIMULATED UPI QR &amp; PIN (DEMO ONLY)
                </span>
                <input
                  type="text"
                  value={upiIdInput}
                  onChange={(e) => setUpiIdInput(e.target.value)}
                  placeholder="demo.traveller@aveora"
                  aria-label="Demo UPI Handle"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#070B11] border border-white/[0.12] text-[11px] font-mono text-white"
                />
              </div>
            )}

            {/* Quick Amount Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setAmountInput(String(amt));
                    setActionError('');
                    setActionSuccess('');
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                    Number(amountInput) === amt
                      ? 'bg-[#C7AD85]/18 border-[#C7AD85]/60 text-[#C7AD85]'
                      : 'bg-white/[0.03] border-white/[0.1] text-[#B8BEC7] hover:border-white/[0.25] hover:text-white'
                  }`}
                >
                  +₹{amt.toLocaleString('en-IN')}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#858D99]">
                  ₹
                </span>
                <input
                  type="number"
                  min="100"
                  max="100000"
                  step="1"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="1000"
                  aria-label="Top-up amount in INR"
                  className="w-full pl-7 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs font-mono text-white placeholder-[#6B7280]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || isFrozen}
                title={isFrozen ? 'Unfreeze wallet to add funds' : 'Add funds'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C7AD85] hover:bg-[#d6be96] disabled:opacity-50 text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Add</span>
              </button>
            </div>

            {actionError && (
              <p className="text-[11px] text-[#FCA5A5]">{actionError}</p>
            )}
            {actionSuccess && (
              <p className="flex items-center gap-1.5 text-[11px] text-[#6EE7B7]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{actionSuccess}</span>
              </p>
            )}
          </form>
          )}

          {/* Recent Transactions + Filters + CSV Statement */}
          <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'CREDIT', label: 'Credits' },
                  { id: 'DEBIT', label: 'Debits' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTxFilter(f.id)}
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono transition-colors cursor-pointer border ${
                      txFilter === f.id
                        ? 'bg-[#C7AD85]/20 text-[#C7AD85] border-[#C7AD85]/50'
                        : 'text-[#858D99] border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={exportingCsv || !transactions?.length}
                onClick={handleExportStatement}
                className="inline-flex items-center gap-1 text-[9.5px] font-mono text-[#C7AD85] hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>{exportingCsv ? 'Exporting...' : 'CSV'}</span>
              </button>
            </div>

            {filteredTransactions.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-3 text-center">
                No {txFilter === 'ALL' ? '' : `${txFilter.toLowerCase()} `}wallet transactions yet.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {filteredTransactions.slice(0, 6).map((tx) => {
                  const isCredit = tx.type === 'CREDIT';
                  return (
                    <div
                      key={tx.id || tx.reference}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white/[0.025] border border-white/[0.05]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                            isCredit
                              ? 'bg-[#10B981]/15 text-[#6EE7B7]'
                              : 'bg-[#C7AD85]/15 text-[#C7AD85]'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] text-white truncate">
                            {tx.description}
                          </p>
                          <p className="text-[9.5px] font-mono text-[#6B7280] truncate">
                            {formatTxDate(tx.created_at)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono shrink-0 ml-2 ${
                          isCredit ? 'text-[#6EE7B7]' : 'text-[#C7AD85]'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatINR(tx.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <Link
              to="/dashboard/payments"
              onClick={onClose}
              className="block text-center pt-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#858D99] hover:text-[#C7AD85] transition-colors"
            >
              Open Full Payment Ledger →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
