import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { walletApi } from '../../services/api';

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
  const [amountInput, setAmountInput] = useState('1000');
  const [method, setMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const handleTopUp = async (e) => {
    e.preventDefault();
    setActionError('');
    setActionSuccess('');

    const parsed = Number(amountInput);
    if (!Number.isFinite(parsed) || parsed < 100 || parsed > 100000) {
      setActionError('Enter an amount between ₹100 and ₹1,00,000.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await walletApi.topUp({
        amount: parsed,
        method,
        description: `Wallet Top-up (${method})`,
      });
      const updatedWallet = res.data?.wallet;
      const newTx = res.data?.transaction;
      if (updatedWallet && onWalletUpdated) {
        onWalletUpdated(updatedWallet, newTx);
      }
      setActionSuccess(res.data?.message || `Added ${formatINR(parsed)} to wallet.`);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to complete top-up.');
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
          {/* Balance Card */}
          <div className="rounded-xl bg-gradient-to-br from-[#0F1722] to-[#080D14] border border-[#C7AD85]/28 p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-[#858D99]">
                Available Balance
              </span>
              <p className="font-atelier text-2xl text-white mt-0.5 tracking-tight">
                {loading && !wallet ? 'Loading...' : formatINR(wallet?.balance)}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#101A14] border border-[#34D399]/30 text-[9px] font-mono uppercase tracking-[0.18em] text-[#6EE7B7]">
              {wallet?.status || 'ACTIVE'}
            </span>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-lg bg-[#DC2626]/15 border border-[#EF4444]/40 text-[11px] text-[#FCA5A5]">
              {error}
            </div>
          )}

          {/* Add Funds Form */}
          <form onSubmit={handleTopUp} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B8BEC7]">
                Add Funds
              </span>
              <div className="flex items-center gap-1">
                {TOPUP_METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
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
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C7AD85] hover:bg-[#d6be96] disabled:opacity-60 text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer shrink-0"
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

          {/* Recent Transactions */}
          <div className="border-t border-white/[0.08] pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99]">
                Recent Activity
              </span>
              <span className="text-[9.5px] font-mono text-[#6B7280]">
                {transactions?.length || 0} entries
              </span>
            </div>

            {(!transactions || transactions.length === 0) ? (
              <p className="text-xs text-[#6B7280] py-3 text-center">
                No wallet transactions yet.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {transactions.slice(0, 6).map((tx) => {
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
          </div>
        </div>
      )}
    </div>
  );
}
