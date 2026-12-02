import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldAlert, AlertCircle, Inbox, Info, ArrowRight } from 'lucide-react';

/**
 * Bespoke architectural diamond monogram emblem in brushed champagne gold.
 */
export function AtelierEmblem({ className = 'w-3.5 h-3.5 text-[#C4A77D]' }) {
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
 * Minimalist luxury 5px status dot + tracked uppercase label (replaces rounded SaaS pills).
 */
export function AtelierStatusDot({ tone = 'standby', label }) {
  const dotColor =
    tone === 'live'
      ? '#4E8B63'
      : tone === 'offline'
      ? '#9E5A5A'
      : '#C4A77D';

  const textColor =
    tone === 'live'
      ? 'text-[#91B39A]'
      : tone === 'offline'
      ? 'text-[#C98B8B]'
      : 'text-[#C4A77D]';

  return (
    <span className={`inline-flex items-center gap-2 text-[10px] font-atelier-sans uppercase tracking-[0.22em] ${textColor}`}>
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
 * Editorial lookbook page header with index marker, Cormorant Garamond title,
 * muted sage-stone subtitle, and expanding 1px champagne-gold hairline rule.
 */
export function StudioSectionHeader({ indexLabel, badge, title, subtitle, actions }) {
  const kicker = indexLabel || badge;
  return (
    <header className="pb-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6">
        <div className="space-y-2.5" data-atelier-heading>
          {kicker && (
            <div className="flex items-center gap-2.5">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span className="atelier-kicker text-[#C4A77D]">{kicker}</span>
            </div>
          )}
          <h1 className="font-atelier font-light text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] tracking-[-0.02em] text-[#F1F3ED]">
            {title}
          </h1>
          {subtitle && (
            <p className="font-atelier-sans text-xs sm:text-[13.5px] text-[#8E9B90] max-w-2xl leading-relaxed">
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
        className="h-px w-full bg-gradient-to-r from-[#C4A77D]/45 via-[#C4A77D]/18 to-transparent"
      />
    </header>
  );
}

/**
 * Explicit capability / auth / role gate — crisp architectural frame.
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
    <div
      data-atelier-row
      className="p-8 sm:p-10 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/25 max-w-xl mx-auto my-8 text-center space-y-5"
    >
      <div className="w-10 h-10 mx-auto border border-[#C4A77D]/30 bg-[#142219] flex items-center justify-center text-[#C4A77D]">
        {isAdmin || isUnavailable ? (
          <ShieldAlert className="w-4 h-4" />
        ) : (
          <Lock className="w-4 h-4" />
        )}
      </div>

      <div className="space-y-2">
        <span className="atelier-kicker block text-[#C4A77D]">
          {isAdmin ? 'Restricted Protocol' : isUnavailable ? 'Service Notice' : 'Private Access'}
        </span>
        <h2 className="font-atelier font-light text-2xl text-[#F1F3ED] tracking-[-0.015em]">
          {title ||
            (isAdmin
              ? 'Administrator Authorization Required'
              : isUnavailable
              ? 'Module Not Configured / Unavailable'
              : 'Member Sign-In Required')}
        </h2>
        <p className="text-xs sm:text-sm text-[#8E9B90] leading-relaxed max-w-md mx-auto">
          {description ||
            (isAdmin
              ? 'This capability is governed by backend administrator role verification (adminProtect).'
              : isUnavailable
              ? 'This integration is not active in the current backend environment.'
              : 'Authenticate with your Aveora account to invoke this protected backend endpoint.')}
        </p>
        {endpoint && (
          <p className="text-[11px] font-mono tabular-nums text-[#91B39A] pt-1">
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
 * Architectural loading skeleton block.
 */
export function StudioLoadingSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading workspace data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/12 animate-pulse"
        />
      ))}
    </div>
  );
}

/**
 * Editorial empty state with hairline framing.
 */
export function StudioEmptyState({ title, description, action }) {
  return (
    <div className="p-10 rounded-[2px] bg-[#111A14]/60 border border-[#C4A77D]/16 text-center space-y-3">
      <div className="w-9 h-9 mx-auto border border-[#C4A77D]/25 bg-[#142219] flex items-center justify-center text-[#91B39A]">
        <Inbox className="w-4 h-4" />
      </div>
      <h3 className="font-atelier text-xl font-normal text-[#F1F3ED]">{title}</h3>
      {description && (
        <p className="text-xs text-[#8E9B90] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

/**
 * Inline error banner with understated luxury styling.
 */
export function StudioErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="px-4 py-3 rounded-[2px] bg-[#1B1212] border border-[#9E5A5A]/45 text-xs text-[#E4B8B8] flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertCircle className="w-4 h-4 text-[#C98B8B] shrink-0" />
        <span className="truncate">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1 border border-[#9E5A5A]/50 hover:bg-[#9E5A5A]/20 text-[10px] font-atelier-sans uppercase tracking-[0.18em] shrink-0 cursor-pointer"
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
    <div className="px-4 py-2.5 rounded-[2px] bg-[#111A14]/70 border-l-2 border-l-[#C4A77D] border-y border-r border-y-[#C4A77D]/12 border-r-[#C4A77D]/12 text-[11px] text-[#8E9B90] flex items-start gap-2.5">
      <Info className="w-3.5 h-3.5 text-[#C4A77D] shrink-0 mt-0.5" />
      <span className="leading-relaxed">
        {isFallback && (
          <strong className="text-[#C4A77D] font-mono uppercase tracking-wider mr-2">
            [Heuristic Fallback]
          </strong>
        )}
        {text}
      </span>
    </div>
  );
}
