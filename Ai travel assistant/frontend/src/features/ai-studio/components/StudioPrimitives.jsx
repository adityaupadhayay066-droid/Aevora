import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldAlert, AlertCircle, Inbox, Info, ArrowRight } from 'lucide-react';

/**
 * Bespoke architectural diamond monogram emblem in brushed champagne gold.
 */
export function AtelierEmblem({ className = 'w-3.5 h-3.5 text-[#C7AD85]' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 2 22 12 12 22 2 12 12 2" />
      <line x1="12" y1="6" x2="12" y2="18" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Minimalist telemetry status dot + tracked uppercase label.
 */
export function AtelierStatusDot({ tone = 'standby', label }) {
  const dotColor =
    tone === 'live'
      ? '#34D399'
      : tone === 'offline'
      ? '#EF4444'
      : '#C7AD85';

  const textColor =
    tone === 'live'
      ? 'text-[#6EE7B7]'
      : tone === 'offline'
      ? 'text-[#FCA5A5]'
      : 'text-[#C7AD85]';

  return (
    <span
      className={`inline-flex items-center gap-2 text-[10px] font-sans uppercase tracking-[0.2em] ${textColor}`}
    >
      <span
        className="w-[5px] h-[5px] rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}

/**
 * Editorial lookbook page header with index marker, serif title,
 * slate-silver subtitle, and subtle champagne-gold hairline divider.
 */
export function StudioSectionHeader({ indexLabel, badge, title, subtitle, actions }) {
  const kicker = indexLabel || badge;
  return (
    <header className="pb-2">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5">
        <div className="space-y-2" data-atelier-heading>
          {kicker && (
            <div className="flex items-center gap-2.5">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C7AD85]" />
              <span className="atelier-kicker text-[#C7AD85]">{kicker}</span>
            </div>
          )}
          <h1 className="font-atelier font-normal text-3xl sm:text-4xl lg:text-[42px] leading-[1.1] tracking-[-0.015em] text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="font-sans text-xs sm:text-sm text-[#B8BEC7] max-w-2xl leading-relaxed font-light">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0" data-atelier-heading>
            {actions}
          </div>
        )}
      </div>
      <div
        data-atelier-rule
        className="h-px w-full bg-gradient-to-r from-[#C7AD85]/45 via-white/[0.12] to-transparent"
      />
    </header>
  );
}

/**
 * Explicit capability / auth / role gate — crisp obsidian card frame.
 */
export function CapabilityGate({
  mode = 'auth',
  title,
  description,
  endpoint,
}) {
  const isAdmin = mode === 'admin';
  const isUnavailable = mode === 'unavailable';

  return (
    <div
      data-atelier-row
      className="p-8 sm:p-10 rounded-xl bg-[#0B111A] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_20px_50px_rgba(0,0,0,0.55)] max-w-xl mx-auto my-8 text-center space-y-5"
    >
      <div className="w-11 h-11 mx-auto rounded-full border border-[#C7AD85]/35 bg-[#060A10] flex items-center justify-center text-[#C7AD85]">
        {isAdmin || isUnavailable ? (
          <ShieldAlert className="w-4 h-4" />
        ) : (
          <Lock className="w-4 h-4" />
        )}
      </div>

      <div className="space-y-2">
        <span className="atelier-kicker block text-[#C7AD85]">
          {isAdmin ? 'Restricted Protocol' : isUnavailable ? 'Service Notice' : 'Private Access'}
        </span>
        <h2 className="font-atelier font-normal text-2xl text-white tracking-[-0.015em]">
          {title ||
            (isAdmin
              ? 'Administrator Authorization Required'
              : isUnavailable
              ? 'Module Not Configured / Unavailable'
              : 'Member Sign-In Required')}
        </h2>
        <p className="text-xs sm:text-sm text-[#B8BEC7] leading-relaxed max-w-md mx-auto">
          {description ||
            (isAdmin
              ? 'This capability is governed by backend administrator role verification (adminProtect).'
              : isUnavailable
              ? 'This integration is not active in the current backend environment.'
              : 'Authenticate with your Aveora account to invoke this protected backend endpoint.')}
        </p>
        {endpoint && (
          <p className="text-[11px] font-mono tabular-nums text-[#C7AD85] pt-1">
            {endpoint}
          </p>
        )}
      </div>

      {!isAdmin && !isUnavailable && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/login"
            className="atelier-btn-ivory px-6 py-2.5 inline-flex items-center gap-2"
          >
            <span>Sign In</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/login?mode=register"
            className="atelier-btn-brass px-5 py-2.5"
          >
            Create Account
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Obsidian loading skeleton block.
 */
export function StudioLoadingSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading workspace data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-lg bg-[#0B111A] border border-white/[0.08] animate-pulse"
        />
      ))}
    </div>
  );
}

/**
 * Editorial empty state with clean border framing.
 */
export function StudioEmptyState({ title, description, action }) {
  return (
    <div className="p-10 rounded-xl bg-[#0B111A]/80 border border-white/[0.10] text-center space-y-3">
      <div className="w-10 h-10 mx-auto rounded-full border border-[#C7AD85]/30 bg-[#060A10] flex items-center justify-center text-[#C7AD85]">
        <Inbox className="w-4 h-4" />
      </div>
      <h3 className="font-atelier text-xl font-normal text-white">{title}</h3>
      {description && (
        <p className="text-xs text-[#858D99] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

/**
 * Inline error banner.
 */
export function StudioErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="px-4 py-3 rounded-lg bg-[#1D0B0E] border border-red-500/40 text-xs text-red-200 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
        <span className="break-words">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1 rounded-full border border-red-400/50 hover:bg-red-500/20 text-[10px] font-sans uppercase tracking-[0.18em] shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Editorial notice bar for AI estimates & trust boundaries.
 */
export function EstimateDisclaimer({ text, isFallback = false }) {
  return (
    <div className="px-4 py-3 rounded-lg bg-[#0B111A] border-l-2 border-l-[#C7AD85] border-y border-r border-y-white/[0.08] border-r-white/[0.08] text-[11px] text-[#B8BEC7] flex items-start gap-2.5">
      <Info className="w-3.5 h-3.5 text-[#C7AD85] shrink-0 mt-0.5" />
      <span className="leading-relaxed">
        {isFallback && (
          <strong className="text-[#C7AD85] font-mono uppercase tracking-wider mr-2">
            [Heuristic Fallback]
          </strong>
        )}
        {text}
      </span>
    </div>
  );
}
