import React from 'react';
import { Link } from 'react-router-dom';
import {
  Lock, ShieldAlert, AlertCircle, Inbox, Sparkles, Info, ArrowRight
} from 'lucide-react';

/**
 * Page header inside AI Studio workspace pages.
 */
export function StudioSectionHeader({ badge, title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/10">
      <div>
        {badge && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#17221A] border border-[#C4A77D]/30 text-[10.5px] font-mono uppercase tracking-wider text-[#C4A77D] mb-2">
            <Sparkles className="w-3 h-3" />
            <span>{badge}</span>
          </div>
        )}
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3ED] tracking-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[#A6B1A7] mt-1 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

/**
 * Explicit capability / auth / role gate — prevents simulating restricted endpoints.
 */
export function CapabilityGate({
  mode = 'auth', // 'auth' | 'admin' | 'unavailable'
  title,
  description,
  endpoint,
}) {
  const isAdmin = mode === 'admin';
  const isUnavailable = mode === 'unavailable';

  return (
    <div className="p-6 sm:p-8 rounded-2xl bg-[#111A14] border border-[#C4A77D]/25 max-w-xl mx-auto my-6 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[#17221A] border border-[#C4A77D]/30 flex items-center justify-center mx-auto text-[#C4A77D]">
        {isAdmin || isUnavailable ? <ShieldAlert className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
      </div>
      <div>
        <h2 className="font-display text-lg font-bold text-[#F1F3ED]">
          {title ||
            (isAdmin
              ? 'Administrator Authorization Required'
              : isUnavailable
              ? 'Module Not Configured / Unavailable'
              : 'Authentication Required')}
        </h2>
        <p className="text-xs sm:text-sm text-[#A6B1A7] mt-1.5 leading-relaxed">
          {description ||
            (isAdmin
              ? 'This AI Studio capability is restricted by backend role policy (adminProtect).'
              : isUnavailable
              ? 'This integration is not active in the current backend environment.'
              : 'Sign in with your Aveora account to access this protected backend endpoint.')}
        </p>
        {endpoint && (
          <p className="text-[11px] font-mono text-[#91B39A] mt-2">
            Endpoint: {endpoint}
          </p>
        )}
      </div>

      {!isAdmin && !isUnavailable && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            to="/login"
            className="px-5 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Sign In to Continue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/login?mode=register"
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#D4DDD6]"
          >
            Create Account
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Accessible loading skeleton block.
 */
export function StudioLoadingSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading workspace data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-2xl bg-[#17221A]/60 border border-white/8 animate-pulse"
        />
      ))}
    </div>
  );
}

/**
 * Explicit empty state with optional CTA.
 */
export function StudioEmptyState({ title, description, action }) {
  return (
    <div className="p-8 rounded-2xl bg-[#111A14]/80 border border-white/10 text-center space-y-2.5">
      <div className="w-10 h-10 rounded-xl bg-[#17221A] border border-white/10 flex items-center justify-center mx-auto text-[#91B39A]">
        <Inbox className="w-5 h-5" />
      </div>
      <h3 className="font-display text-sm font-semibold text-[#F1F3ED]">{title}</h3>
      {description && <p className="text-xs text-[#A6B1A7] max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

/**
 * Inline error surface with optional retry button.
 */
export function StudioErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
        <span className="truncate">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-[11px] font-medium shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Mandatory trust boundary disclaimer for AI estimates & unconfirmed plans.
 */
export function EstimateDisclaimer({ text, isFallback = false }) {
  return (
    <div className="px-3.5 py-2.5 rounded-xl bg-[#142219] border border-[#C4A77D]/25 text-[11px] text-[#A6B1A7] flex items-start gap-2">
      <Info className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
      <span>
        {isFallback && (
          <strong className="text-[#C4A77D] font-mono mr-1.5">[Heuristic Fallback]</strong>
        )}
        {text}
      </span>
    </div>
  );
}
