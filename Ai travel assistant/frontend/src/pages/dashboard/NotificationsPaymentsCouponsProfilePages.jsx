import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Check,
  Copy,
  CreditCard,
  Download,
  Lock,
  Plus,
  ShieldAlert,
  Tag,
  Unlock,
  Upload,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../services/api/dashboardApi';
import { resolveMediaUrl, walletApi } from '../../services/api';
import {
  DEMO_NETBANKING_BANKS,
  DemoUpiQrMatrix,
  TEST_CARD_TOKENS,
  formatMmSs,
} from '../../components/wallet/DemoUpiQrMatrix';
import {
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 11 / Notifications (/dashboard/notifications)
 */
export function DashboardNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [nRes, sRes] = await Promise.allSettled([
        dashboardApi.getNotifications(),
        dashboardApi.getSecurityAlerts(),
      ]);
      if (nRes.status === 'fulfilled' && Array.isArray(nRes.value)) setNotifications(nRes.value);
      if (sRes.status === 'fulfilled') setAlerts(sRes.value?.alerts || sRes.value || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkRead = async (id) => {
    try {
      await dashboardApi.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
    } catch {
      // System announcements/booking holds do not use SecurityAlert mark-read
    }
  };

  const handleResolveAlert = async (alertId) => {
    try {
      await dashboardApi.resolveSecurityAlert(alertId);
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to resolve alert.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="11"
        category="Account & Billing"
        title="Notifications & Security Feed"
        subtitle="Live announcements, payment hold reminders, and account security alerts."
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : notifications.length === 0 && alerts.length === 0 ? (
        <CapabilityNotice
          mode="empty"
          title="All Caught Up"
          description="No unread notifications or open security alerts right now."
        />
      ) : (
        <div className="space-y-5">
          {alerts.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#E4B8B8]">
                Active Security Alerts
              </h3>
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="p-4 rounded-[2px] bg-[#1B1212] border border-[#8B2635]/50 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-medium text-white flex items-center gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-[#E4B8B8]" />
                      <span>{al.alert_type}</span>
                    </p>
                    <p className="font-mono text-[#A6B1A7]">
                      {al.details?.message || al.location || 'Security activity detected'} &bull;{' '}
                      {al.ip_address || 'System'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleResolveAlert(al.id)}
                    className="atelier-btn-brass px-3.5 py-1.5 text-[11px] cursor-pointer shrink-0"
                  >
                    Resolve
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
              Account Feed ({notifications.length})
            </h3>
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-medium text-[#F1F3ED] flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-[#C4A77D]" />
                    <span>{n.title}</span>
                    {n.unread && (
                      <span className="px-1.5 py-0.5 rounded bg-[#C4A77D] text-[#05080D] text-[9px] font-mono uppercase">
                        New
                      </span>
                    )}
                  </p>
                  <p className="text-[#8E9B90]">{n.message}</p>
                </div>
                {n.unread && String(n.id).startsWith('sec-') && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="atelier-btn-ghost px-3 py-1.5 text-[11px] cursor-pointer shrink-0"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 12 / Payment History (/dashboard/payments)
 */
export function DashboardPaymentsPage() {
  const [transactions, setTransactions] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [walletTxns, setWalletTxns] = useState([]);
  const [ledgerTab, setLedgerTab] = useState('all'); // 'all' | 'wallet' | 'bookings'
  const [topUpAmount, setTopUpAmount] = useState('1000');
  const [topUpMethod, setTopUpMethod] = useState('UPI');
  const [topUpBusy, setTopUpBusy] = useState(false);
  const [pendingWalletOrder, setPendingWalletOrder] = useState(null);
  const [pageAuthChallenge, setPageAuthChallenge] = useState(null);
  const [pageAuthCode, setPageAuthCode] = useState('');
  const [pageRemainingAttempts, setPageRemainingAttempts] = useState(null);
  const [pageOtpCooldown, setPageOtpCooldown] = useState(0);
  const [pageOrderSecondsLeft, setPageOrderSecondsLeft] = useState(300);
  const [pageResendBusy, setPageResendBusy] = useState(false);
  const [pageProcessing, setPageProcessing] = useState('');
  const [cardHolderInput, setCardHolderInput] = useState('Demo Traveller');
  const [cardTokenInput, setCardTokenInput] = useState(TEST_CARD_TOKENS[0].id);
  const [cardExpiryInput, setCardExpiryInput] = useState('12/29');
  const [upiHandleInput, setUpiHandleInput] = useState('demo.traveller@aveora');
  const [bankCodeInput, setBankCodeInput] = useState(DEMO_NETBANKING_BANKS[0].code);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pageAuthChallenge?.resend_available_at) {
      setPageOtpCooldown(0);
      return undefined;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((new Date(pageAuthChallenge.resend_available_at).getTime() - Date.now()) / 1000));
      setPageOtpCooldown(rem);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pageAuthChallenge?.resend_available_at]);

  useEffect(() => {
    if (!pendingWalletOrder?.expires_at) return undefined;
    const tick = () => {
      const rem = Math.max(0, Math.floor((new Date(pendingWalletOrder.expires_at).getTime() - Date.now()) / 1000));
      setPageOrderSecondsLeft(rem);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pendingWalletOrder?.expires_at]);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [txnRes, walRes] = await Promise.allSettled([
        dashboardApi.getTransactions(),
        walletApi.getWallet(),
      ]);
      if (txnRes.status === 'fulfilled') {
        setTransactions(txnRes.value?.transactions || []);
      } else {
        setError(txnRes.reason?.response?.data?.message || 'Unable to load payment transactions.');
      }
      if (walRes.status === 'fulfilled') {
        setWallet(walRes.value?.data?.wallet || null);
        setWalletTxns(walRes.value?.data?.transactions || []);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load payment transactions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLedger();
    window.addEventListener('aveora:data-changed', loadLedger);
    return () => window.removeEventListener('aveora:data-changed', loadLedger);
  }, [loadLedger]);

  const handleReceipt = async (bookingId) => {
    try {
      const blob = await dashboardApi.downloadTicketPdf(bookingId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Aveora_Receipt_${bookingId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Receipt download failed.');
    }
  };

  const getPageTargetLabel = (m = topUpMethod) =>
    m === 'UPI' ? upiHandleInput.trim() || 'demo.traveller@aveora' : m === 'CARD' ? cardTokenInput : bankCodeInput;

  const resetPagePendingFlow = () => {
    setPendingWalletOrder(null);
    setPageAuthChallenge(null);
    setPageRemainingAttempts(null);
    setPageAuthCode('');
    setPageProcessing('');
  };

  const handleTopUpOnPage = async (e) => {
    e.preventDefault();
    const parsed = Number(topUpAmount);
    if (!Number.isFinite(parsed) || parsed < 100 || parsed > 100000) {
      setError('Enter an amount between ₹100 and ₹1,00,000.');
      return;
    }
    if (topUpMethod === 'CARD' && (!cardHolderInput.trim() || !/^\d{2}\/\d{2}$/.test(cardExpiryInput.trim()))) {
      setError('Enter fictional cardholder name and MM/YY test expiry (no real PAN/CVV).');
      return;
    }
    setTopUpBusy(true);
    setError('');
    setNotice('');
    try {
      const orderRes = await walletApi.createTopUpOrder({ amount: parsed, method: topUpMethod, simulated: true });
      const order = orderRes.data;
      setPendingWalletOrder(order);
      setPageAuthChallenge(null);
      setPageAuthCode('');
      setPageRemainingAttempts(null);

      if (topUpMethod === 'CARD' || topUpMethod === 'NETBANKING') {
        const res = await walletApi.initiateTopUpAuth({
          order_id: order.order_id,
          method: topUpMethod,
          target_label: getPageTargetLabel(topUpMethod),
        });
        const challenge = res.data?.challenge || { status: 'AUTHENTICATION_REQUIRED' };
        setPageAuthChallenge(challenge);
        setPageRemainingAttempts(challenge?.remaining_attempts ?? 3);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to start payment checkout.');
      resetPagePendingFlow();
    } finally {
      setTopUpBusy(false);
    }
  };

  const handleInitiatePageTopUpAuth = async (e) => {
    e?.preventDefault?.();
    if (!pendingWalletOrder) return;
    setTopUpBusy(true);
    setError('');
    try {
      const res = await walletApi.initiateTopUpAuth({
        order_id: pendingWalletOrder.order_id,
        method: pendingWalletOrder.method,
        target_label: getPageTargetLabel(pendingWalletOrder.method),
      });
      const challenge = res.data?.challenge || { status: 'AUTHENTICATION_REQUIRED' };
      setPageAuthChallenge(challenge);
      setPageRemainingAttempts(challenge?.remaining_attempts ?? 3);
      setPageAuthCode('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to initiate simulated authentication.');
    } finally {
      setTopUpBusy(false);
    }
  };

  const handleSimulatePageOutcome = async (scenario) => {
    if (!pendingWalletOrder || topUpBusy) return;
    setTopUpBusy(true);
    setError('');
    setNotice('');
    setPageProcessing('PAYMENT_PROCESSING');
    try {
      const simRes = await walletApi.simulateTopUpOutcome({
        order_id: pendingWalletOrder.order_id,
        scenario,
        upi_mode: pendingWalletOrder.method === 'UPI' && scenario === 'SUCCESS' ? 'DEMO_QR' : undefined,
        payment_account: getPageTargetLabel(pendingWalletOrder.method),
      });
      if (simRes.data?.success && simRes.data?.wallet) {
        setNotice(simRes.data.message || `Added ₹${Number(pendingWalletOrder.amount).toLocaleString('en-IN')} to Aveora Wallet.`);
        window.dispatchEvent(new CustomEvent('aveora:data-changed'));
        loadLedger();
      } else {
        setError(simRes.data?.message || `Simulated top-up ${scenario.toLowerCase()}. Wallet was not credited.`);
      }
      resetPagePendingFlow();
    } catch (err) {
      setError(err?.response?.data?.message || 'Simulated payment action failed.');
      resetPagePendingFlow();
    } finally {
      setTopUpBusy(false);
    }
  };

  const handleResendPageTopUpOtp = async () => {
    if (!pendingWalletOrder || pageOtpCooldown > 0) return;
    setPageResendBusy(true);
    setError('');
    try {
      const res = await walletApi.resendTopUpAuth({ order_id: pendingWalletOrder.order_id });
      const challenge = res.data?.challenge || { status: 'AUTHENTICATION_REQUIRED' };
      setPageAuthChallenge(challenge);
      setPageRemainingAttempts(challenge?.remaining_attempts ?? 3);
      setPageAuthCode('');
      setNotice('New simulated OTP/PIN session issued.');
    } catch (err) {
      const retry = err?.response?.data?.retry_after_seconds;
      if (retry) {
        setPageAuthChallenge((prev) => ({
          ...(prev || {}),
          resend_available_at: new Date(Date.now() + Number(retry) * 1000).toISOString(),
        }));
      }
      setError(err?.response?.data?.message || 'Please wait before requesting another demo OTP.');
    } finally {
      setPageResendBusy(false);
    }
  };

  const handleConfirmPageTopUp = async (e) => {
    e.preventDefault();
    if (!pendingWalletOrder || !pageAuthChallenge) return;
    if (!pageAuthCode.trim()) {
      setError('Enter the demo verification code to complete top-up.');
      return;
    }
    setTopUpBusy(true);
    setError('');
    setNotice('');
    setPageProcessing('PAYMENT_PROCESSING');
    try {
      const vRes = await walletApi.verifyTopUpAuth({
        order_id: pendingWalletOrder.order_id,
        challenge_id: pageAuthChallenge.challenge_id,
        code: pageAuthCode.trim(),
      });
      const verifyRes = await walletApi.verifyTopUpOrder({
        order_id: pendingWalletOrder.order_id,
        amount: pendingWalletOrder.amount,
        method: pendingWalletOrder.method,
        payment_account: getPageTargetLabel(pendingWalletOrder.method),
        verification_token: vRes.data?.verification_token,
        simulated: true,
      });
      setNotice(
        verifyRes.data?.message ||
          `Added ₹${Number(pendingWalletOrder.amount).toLocaleString('en-IN')} to Aveora Wallet.`
      );
      resetPagePendingFlow();
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      loadLedger();
    } catch (err) {
      setPageProcessing('');
      const rem = err?.response?.data?.remaining_attempts;
      if (rem !== undefined) setPageRemainingAttempts(rem);
      setError(err?.response?.data?.message || 'Payment verification failed.');
    } finally {
      setTopUpBusy(false);
    }
  };

  const handleToggleWalletFreeze = async () => {
    if (!wallet) return;
    setError('');
    setNotice('');
    try {
      const next = String(wallet.status || 'ACTIVE').toUpperCase() === 'FROZEN' ? 'ACTIVE' : 'FROZEN';
      const res = await walletApi.toggleStatus(next);
      setNotice(res.data?.message || `Wallet is now ${next}.`);
      window.dispatchEvent(new CustomEvent('aveora:data-changed'));
      loadLedger();
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to update wallet status.');
    }
  };

  const handleExportCsv = async () => {
    setError('');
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
      setError(err?.response?.data?.message || 'Statement export failed.');
    }
  };

  const isWalletFrozen = String(wallet?.status || 'ACTIVE').toUpperCase() === 'FROZEN';

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="12"
        category="Account & Billing"
        title="Payment Ledger & Wallet"
        subtitle="Real-time settlement records, wallet top-ups, and balance history from MySQL."
      />

      {error && <CapabilityNotice mode="error" title="Ledger Error" description={error} />}
      {notice && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {notice}
        </div>
      )}

      {!loading && wallet && (
        <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/25 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C4A77D] block">
                Verified Aveora Wallet Balance
              </span>
              <p className="font-atelier text-3xl text-[#F1F3ED] mt-1">
                ₹{Number(wallet.balance || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full border text-[10px] font-mono uppercase ${
                  isWalletFrozen
                    ? 'bg-[#261114] border-[#EF4444]/40 text-[#FCA5A5]'
                    : 'bg-[#0F1D18] border-[#4E8B63]/45 text-[#91B39A]'
                }`}
              >
                {wallet.status || 'ACTIVE'} &bull; {walletTxns.length} Wallet Entries
              </span>
              <button
                type="button"
                onClick={handleToggleWalletFreeze}
                className="atelier-btn-ghost px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isWalletFrozen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{isWalletFrozen ? 'Unfreeze' : 'Freeze'}</span>
              </button>
              <button
                type="button"
                disabled={walletTxns.length === 0}
                onClick={handleExportCsv}
                className="atelier-btn-ghost px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Statement CSV</span>
              </button>
            </div>
          </div>

          {/* Inline Add Funds Form or Simulated Auth / UPI Pending Flow */}
          {pendingWalletOrder && pageAuthChallenge ? (
            <form
              method="POST"
              onSubmit={handleConfirmPageTopUp}
              className="pt-3 border-t border-white/10 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span id="page-topup-otp-hint" className="font-mono text-[#C4A77D]">
                  SIMULATED {pendingWalletOrder.method} AUTH ({pageProcessing || 'AUTHENTICATION_REQUIRED'}):{' '}
                  {pendingWalletOrder.method === 'UPI'
                    ? 'Enter Demo UPI PIN (1234)'
                    : 'Your bank requires additional authentication (Demo OTP: 123456)'}
                  {pageRemainingAttempts !== null ? ` · ${pageRemainingAttempts} attempts left` : ''}
                </span>
                <span className="font-mono text-white">₹{Number(pendingWalletOrder.amount).toLocaleString('en-IN')}</span>
              </div>
              <label htmlFor="page-topup-otp-input" className="block text-[10px] font-mono uppercase tracking-[0.14em] text-[#9BA3B2]">
                Demo {pendingWalletOrder.method === 'UPI' ? 'UPI PIN' : 'Bank OTP'}
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  id="page-topup-otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{4,6}"
                  maxLength={6}
                  required
                  aria-describedby="page-topup-otp-hint"
                  value={pageAuthCode}
                  onChange={(e) => setPageAuthCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={pendingWalletOrder.method === 'UPI' ? '1234' : '123456'}
                  className="atelier-input w-40 h-10 px-3 font-mono tracking-[0.3em]"
                />
                <button
                  type="submit"
                  disabled={topUpBusy}
                  className="atelier-btn-brass h-10 px-4 cursor-pointer disabled:opacity-50"
                >
                  {topUpBusy ? 'Processing...' : 'Verify & Add Funds'}
                </button>
                <button
                  type="button"
                  disabled={topUpBusy || pageResendBusy || pageOtpCooldown > 0}
                  onClick={handleResendPageTopUpOtp}
                  className="atelier-btn-ghost h-10 px-3 cursor-pointer disabled:opacity-50"
                >
                  {pageOtpCooldown > 0 ? `Resend (${pageOtpCooldown}s)` : pageResendBusy ? 'Sending...' : 'Resend Demo OTP'}
                </button>
                <button
                  type="button"
                  disabled={topUpBusy}
                  onClick={() => handleSimulatePageOutcome('FAILURE')}
                  className="atelier-btn-ghost h-10 px-3 text-red-300 border-red-500/35 cursor-pointer"
                >
                  Simulate Fail
                </button>
                <button
                  type="button"
                  disabled={topUpBusy}
                  onClick={() => handleSimulatePageOutcome('CANCELLED')}
                  className="atelier-btn-ghost h-10 px-3 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : pendingWalletOrder && pendingWalletOrder.method === 'UPI' ? (
            <div className="pt-3 border-t border-white/10 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[#C4A77D]">
                  SIMULATED UPI &bull; PAYMENT PENDING ({formatMmSs(pageOrderSecondsLeft)} remaining)
                </span>
                <span className="font-mono text-white">₹{Number(pendingWalletOrder.amount).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <DemoUpiQrMatrix seedText={pendingWalletOrder.demo_qr_payload || pendingWalletOrder.order_id} sizePx={96} />
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="text-[#8E9B90]">Ref: {pendingWalletOrder.order_id}</div>
                  <div className="text-white">Handle: {upiHandleInput || 'demo.traveller@aveora'}</div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={topUpBusy}
                      onClick={() => handleSimulatePageOutcome('SUCCESS')}
                      className="atelier-btn-brass h-9 px-3.5 cursor-pointer disabled:opacity-50"
                    >
                      Simulate UPI Success
                    </button>
                    <button
                      type="button"
                      disabled={topUpBusy}
                      onClick={() => handleSimulatePageOutcome('FAILURE')}
                      className="atelier-btn-ghost h-9 px-3 text-red-300 border-red-500/35 cursor-pointer"
                    >
                      Simulate Failure
                    </button>
                    <button
                      type="button"
                      disabled={topUpBusy}
                      onClick={() => handleSimulatePageOutcome('CANCELLED')}
                      className="atelier-btn-ghost h-9 px-3 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={topUpBusy}
                      onClick={handleInitiatePageTopUpAuth}
                      className="atelier-btn-ghost h-9 px-3 text-[#C4A77D] cursor-pointer"
                    >
                      Use Demo PIN (1234)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleTopUpOnPage} className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A4A6AA] inline-flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-[#C4A77D]" />
                  Add Funds:
                </span>
                <select
                  value={topUpMethod}
                  onChange={(e) => {
                    setTopUpMethod(e.target.value);
                    setError('');
                    setNotice('');
                  }}
                  aria-label="Top-up payment method"
                  className="atelier-input h-9 px-2.5 font-mono text-[11px]"
                >
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="NETBANKING">NetBanking</option>
                </select>
                {topUpMethod === 'CARD' && (
                  <>
                    <input
                      type="text"
                      value={cardHolderInput}
                      onChange={(e) => setCardHolderInput(e.target.value)}
                      placeholder="Cardholder Name (Demo)"
                      aria-label="Fictional cardholder name"
                      className="atelier-input w-40 h-9 px-2.5 text-[11px]"
                    />
                    <select
                      value={cardTokenInput}
                      onChange={(e) => setCardTokenInput(e.target.value)}
                      aria-label="Fictional test card token"
                      className="atelier-input h-9 px-2.5 font-mono text-[11px]"
                    >
                      {TEST_CARD_TOKENS.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiryInput}
                      onChange={(e) => setCardExpiryInput(e.target.value)}
                      placeholder="MM/YY"
                      aria-label="Fictional test card expiry"
                      className="atelier-input w-20 h-9 px-2 font-mono text-[11px]"
                    />
                  </>
                )}
                {topUpMethod === 'NETBANKING' && (
                  <select
                    value={bankCodeInput}
                    onChange={(e) => setBankCodeInput(e.target.value)}
                    aria-label="Simulated bank"
                    className="atelier-input h-9 px-2.5 font-mono text-[11px]"
                  >
                    {DEMO_NETBANKING_BANKS.map((b) => (
                      <option key={b.code} value={b.code}>{b.name}</option>
                    ))}
                  </select>
                )}
                {topUpMethod === 'UPI' && (
                  <input
                    type="text"
                    value={upiHandleInput}
                    onChange={(e) => setUpiHandleInput(e.target.value)}
                    placeholder="demo.traveller@aveora"
                    aria-label="Demo UPI Handle"
                    className="atelier-input w-44 h-9 px-2.5 font-mono text-[11px]"
                  />
                )}
                <input
                  type="number"
                  min="100"
                  max="100000"
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(e.target.value)}
                  aria-label="Top-up amount in INR"
                  className="atelier-input w-28 h-9 px-3 font-mono"
                />
                <button
                  type="submit"
                  disabled={topUpBusy || isWalletFrozen}
                  className="atelier-btn-brass h-9 px-4 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{topUpBusy ? 'Starting Payment...' : 'Proceed to Pay'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Filter Tabs */}
      {!loading && (transactions.length > 0 || walletTxns.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All Activity (${walletTxns.length + transactions.length})` },
            { id: 'wallet', label: `Wallet Ledger (${walletTxns.length})` },
            { id: 'bookings', label: `Booking Gateway (${transactions.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLedgerTab(tab.id)}
              className={`px-3 py-1.5 rounded-full text-[10.5px] font-mono uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                ledgerTab === tab.id
                  ? 'bg-[#C4A77D]/15 border-[#C4A77D]/60 text-[#C4A77D]'
                  : 'bg-[#111A14] border-white/10 text-[#8E9B90] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : transactions.length === 0 && walletTxns.length === 0 ? (
        <CapabilityNotice
          mode="empty"
          title="No Transactions Yet"
          description="Your wallet top-ups, refunds, and booking gateway receipts will appear here."
        />
      ) : (
        <div className="space-y-6">
          {/* Wallet Transactions Section */}
          {(ledgerTab === 'all' || ledgerTab === 'wallet') && walletTxns.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#C4A77D]">
                Aveora Wallet Ledger ({walletTxns.length})
              </h3>
              {walletTxns.map((wtx) => {
                const isCredit = wtx.type === 'CREDIT';
                return (
                  <div
                    key={`wtx-${wtx.id || wtx.reference}`}
                    className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          isCredit
                            ? 'bg-[#10B981]/15 text-[#6EE7B7]'
                            : 'bg-[#C4A77D]/15 text-[#C4A77D]'
                        }`}
                      >
                        {isCredit ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </span>
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-mono text-[#C4A77D] flex flex-wrap items-center gap-2">
                          <span>{wtx.reference}</span>
                          <span className="text-white/40">&bull;</span>
                          <span>{wtx.method || 'WALLET'}</span>
                        </p>
                        <p className="text-[#F1F3ED] truncate">{wtx.description || 'Wallet Transaction'}</p>
                        <p className="font-mono text-[10.5px] text-[#8E9B90]">
                          {wtx.created_at ? new Date(wtx.created_at).toLocaleString('en-IN') : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <span className={`text-base block ${isCredit ? 'text-[#6EE7B7]' : 'text-[#C4A77D]'}`}>
                        {isCredit ? '+' : '-'}₹{Number(wtx.amount || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] uppercase text-[#8E9B90]">
                        Bal: ₹{Number(wtx.balance_after || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Booking Gateway Transactions Section */}
          {(ledgerTab === 'all' || ledgerTab === 'bookings') && transactions.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-mono uppercase text-[10.5px] tracking-[0.18em] text-[#C4A77D]">
                Booking Payment Receipts ({transactions.length})
              </h3>
              {transactions.map((txn) => (
                <div
                  key={txn.id}
                  className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-mono text-[#C4A77D] flex items-center gap-2">
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{txn.transaction_id}</span>
                      <span className="text-white/40">&bull;</span>
                      <span>{txn.payment_method || 'Gateway'}</span>
                    </p>
                    <p className="text-[#F1F3ED]">
                      {txn.Booking
                        ? `${txn.Booking.source_station_code} -> ${txn.Booking.destination_station_code} (Ref ${txn.Booking.booking_reference})`
                        : `Booking #${txn.booking_id}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right font-mono">
                      <span className="text-base text-white block">
                        ₹{Number(txn.amount || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] uppercase text-[#91B39A]">{txn.status}</span>
                    </div>
                    {txn.booking_id && (
                      <button
                        type="button"
                        onClick={() => handleReceipt(txn.booking_id)}
                        className="atelier-btn-ghost px-3 py-2 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Receipt</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 13 / Coupons & Rewards (/dashboard/coupons)
 */
export function DashboardCouponsPage() {
  const [loyalty, setLoyalty] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [copied, setCopied] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([dashboardApi.getRewards(), dashboardApi.getCoupons()])
      .then(([rRes, cRes]) => {
        if (cancelled) return;
        if (rRes.status === 'fulfilled') setLoyalty(rRes.value);
        if (cRes.status === 'fulfilled') setCoupons(cRes.value?.coupons || []);
        if (rRes.status === 'rejected') setError(rRes.reason?.response?.data?.message || 'Unable to load rewards.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const copyCode = (code) => {
    navigator.clipboard?.writeText(code);
    setCopied(code);
    window.setTimeout(() => setCopied(''), 1800);
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="13"
        category="Account & Billing"
        title="Rewards & Active Promos"
        subtitle="Track your loyalty tier, referral code, and currently active Aveora hotel promo offers."
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="space-y-6">
          {loyalty && (
            <div className="p-6 rounded-[2px] bg-[#142219] border border-[#C4A77D]/30 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                  Aveora Loyalty Tier
                </span>
                <h2 className="font-atelier text-3xl text-white mt-1">
                  {loyalty.level || 'Explorer'} &bull; {loyalty.rewards_points ?? 0} Points
                </h2>
              </div>
              {loyalty.referral_code && (
                <button
                  type="button"
                  onClick={() => copyCode(loyalty.referral_code)}
                  className="atelier-btn-brass px-4 py-2 text-xs font-mono inline-flex items-center gap-2 cursor-pointer"
                >
                  {copied === loyalty.referral_code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Referral: {loyalty.referral_code}</span>
                </button>
              )}
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
              Active Discount Coupons ({coupons.length})
            </h3>
            {coupons.length === 0 ? (
              <p className="text-xs text-[#8E9B90]">No active public coupon codes right now.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {coupons.map((cp) => (
                  <div
                    key={cp.id}
                    className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-mono text-sm text-[#C4A77D] font-semibold flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5" />
                        <span>{cp.code}</span>
                      </p>
                      <p className="text-[#8E9B90] mt-0.5">
                        {cp.discount_percentage}% off up to ₹{cp.max_discount_amount}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyCode(cp.code)}
                      className="atelier-btn-ghost px-3 py-1.5 font-mono text-[11px] cursor-pointer"
                    >
                      {copied === cp.code ? 'Copied' : 'Copy Code'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 14 / Member Profile & Dossier Editor (/dashboard/profile)
 */
export function DashboardProfilePage() {
  const { refreshUser, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [locationStr, setLocationStr] = useState('');
  const [theme, setTheme] = useState('dark');
  const [loading, setLoading] = useState(true);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivatePwd, setDeactivatePwd] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await dashboardApi.getProfile();
      const u = data?.user || data;
      setProfile(u);
      setName(u?.name || '');
      setPhone(u?.phone_number || u?.phone || '');
      setBio(u?.bio || '');
      setLocationStr(u?.location || '');
      setTheme(u?.theme_preference || 'dark');
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      await dashboardApi.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        location: locationStr.trim(),
      });
      await dashboardApi.updateTheme(theme);
      await refreshUser();
      setStatusMsg('Profile dossier updated in MySQL.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Profile update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    setError('');
    setStatusMsg('');
    try {
      await dashboardApi.uploadAvatar(fd);
      await loadProfile();
      await refreshUser();
      setStatusMsg('Avatar updated.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Avatar upload failed.');
    }
  };

  const handleDeactivate = async (e) => {
    e?.preventDefault?.();
    if (!deactivatePwd.trim()) {
      setError('Enter your current password to confirm account deactivation.');
      return;
    }
    setError('');
    try {
      await dashboardApi.deactivateAccount(deactivatePwd);
      await logout();
    } catch (err) {
      setError(err?.response?.data?.message || 'Account deactivation failed.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="14"
        category="Account & Billing"
        title="Member Profile"
        subtitle="Update your traveler identity, contact phone, preferences, and avatar."
      />

      {error && <CapabilityNotice mode="error" title="Profile Error" description={error} />}
      {statusMsg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 flex flex-col items-center text-center gap-4">
            {profile?.profile_image ? (
              <img
                src={resolveMediaUrl(profile.profile_image)}
                alt={name || 'Avatar'}
                className="w-24 h-24 rounded-full object-cover border-2 border-[#C4A77D]/60"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[#142219] border border-[#C4A77D]/40 flex items-center justify-center text-[#C4A77D]">
                <UserIcon className="w-9 h-9" />
              </div>
            )}
            <div>
              <h3 className="font-atelier text-2xl text-white">{profile?.name}</h3>
              <p className="text-xs font-mono text-[#8E9B90]">{profile?.email}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <label className="atelier-btn-brass px-3.5 py-2 text-[11px] inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Avatar</span>
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
              {profile?.profile_image && (
                <button
                  type="button"
                  onClick={async () => {
                    await dashboardApi.removeAvatar();
                    loadProfile();
                  }}
                  className="atelier-btn-ghost px-3 py-2 text-[11px] cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSave}
            className="lg:col-span-8 p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono uppercase text-[10px] text-[#8E9B90] mb-1">Full Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} required className="atelier-input w-full h-10 px-3" />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[#8E9B90] mb-1">Phone Number</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="atelier-input w-full h-10 px-3" />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[#8E9B90] mb-1">Home City / Hub</label>
                <input value={locationStr} onChange={(e) => setLocationStr(e.target.value)} className="atelier-input w-full h-10 px-3" />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[#8E9B90] mb-1">Theme Preference</label>
                <select value={theme} onChange={(e) => setTheme(e.target.value)} className="atelier-input w-full h-10 px-3">
                  <option value="dark">Obsidian Dark (Platform Default)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-mono uppercase text-[10px] text-[#8E9B90] mb-1">Traveler Notes / Bio</label>
              <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="atelier-input w-full p-3" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button type="submit" disabled={saving} className="atelier-btn-brass px-6 py-2.5 cursor-pointer">
                {saving ? 'Saving...' : 'Save Dossier Changes'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeactivateOpen((v) => !v);
                  setDeactivatePwd('');
                }}
                className="text-[11px] font-mono text-[#E4B8B8] hover:underline cursor-pointer"
              >
                {deactivateOpen ? 'Cancel Deactivation' : 'Deactivate Account'}
              </button>
            </div>
            {deactivateOpen && (
              <div className="mt-3 p-4 rounded-[2px] bg-[#1A0D10] border border-[#8B2635]/50 space-y-3">
                <p className="text-xs text-[#E4B8B8]">
                  Enter your account password to temporarily deactivate your Aveora account (you can reactivate on next login):
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    value={deactivatePwd}
                    onChange={(e) => setDeactivatePwd(e.target.value)}
                    placeholder="Current password"
                    aria-label="Confirm password for deactivation"
                    className="atelier-input flex-1 min-w-[180px] h-9 px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleDeactivate}
                    className="px-4 h-9 rounded-[2px] bg-[#8B2635] hover:bg-[#a12c3e] text-white text-[11px] font-mono uppercase tracking-[0.14em] cursor-pointer"
                  >
                    Confirm Deactivate
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
