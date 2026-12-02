import React from 'react';
import { AlertCircle, Inbox, Info, ShieldAlert } from 'lucide-react';
import { AtelierEmblem, AtelierStatusDot } from '../../features/ai-studio/components/StudioPrimitives';

export { AtelierEmblem, AtelierStatusDot };

/**
 * Editorial dashboard section header matching Gucci-atelier geometric restraint.
 */
export function DashboardSectionHeader({ indexLabel, category, title, subtitle, actions }) {
  return (
    <header className="pb-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5">
        <div className="space-y-2" data-dashboard-reveal>
          <div className="flex items-center gap-2.5">
            <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span className="font-atelier-sans text-[10px] uppercase tracking-[0.24em] text-[#C4A77D] tabular-nums">
              {indexLabel ? `${indexLabel} / ` : ''}
              {category || 'Traveler Dossier'}
            </span>
          </div>
          <h1 className="font-atelier font-light text-3xl sm:text-[38px] leading-[1.08] tracking-[-0.02em] text-[#F1F3ED]">
            {title}
          </h1>
          {subtitle && (
            <p className="font-atelier-sans text-xs sm:text-[13px] text-[#8E9B90] max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0" data-dashboard-reveal>
            {actions}
          </div>
        )}
      </div>
      <div
        className="h-px w-full bg-gradient-to-r from-[#C4A77D]/45 via-[#C4A77D]/18 to-transparent"
        aria-hidden="true"
      />
    </header>
  );
}

/**
 * Architectural tabular metric cell with 1px hairline border.
 */
export function AtelierStatCard({ label, value, detail, tone = 'neutral' }) {
  const accentBorder =
    tone === 'gold'
      ? 'border-l-2 border-l-[#C4A77D]'
      : tone === 'emerald'
      ? 'border-l-2 border-l-[#315B40]'
      : tone === 'crimson'
      ? 'border-l-2 border-l-[#8B2635]'
      : '';

  const valueColor =
    tone === 'gold'
      ? 'text-[#C4A77D]'
      : tone === 'crimson'
      ? 'text-[#E4B8B8]'
      : 'text-[#F1F3ED]';

  return (
    <div
      className={`p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 ${accentBorder} space-y-2`}
    >
      <p className="font-atelier-sans text-[10px] uppercase tracking-[0.22em] text-[#8E9B90]">
        {label}
      </p>
      <p className={`font-atelier text-3xl font-normal tabular-nums leading-none ${valueColor}`}>
        {value}
      </p>
      {detail && <p className="text-[11px] text-[#8E9B90] font-atelier-sans">{detail}</p>}
    </div>
  );
}

/**
 * Honest capability / empty / error notice — never simulates unavailable backend responses.
 */
export function CapabilityNotice({
  mode = 'unconfigured', // 'unconfigured' | 'empty' | 'error'
  title,
  description,
  endpoint,
  action,
  onRetry,
}) {
  const isError = mode === 'error';
  const isEmpty = mode === 'empty';

  const Icon = isError ? AlertCircle : isEmpty ? Inbox : Info;
  const borderClass = isError
    ? 'border-[#8B2635]/60 bg-[#1B1212]/90'
    : 'border-[#C4A77D]/20 bg-[#111A14]/85';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`p-7 sm:p-9 rounded-[2px] border ${borderClass} text-center space-y-3`}
    >
      <div
        className={`w-10 h-10 mx-auto rounded-[2px] border flex items-center justify-center ${
          isError
            ? 'border-[#8B2635]/50 bg-[#8B2635]/15 text-[#E4B8B8]'
            : 'border-[#C4A77D]/25 bg-[#142219] text-[#C4A77D]'
        }`}
      >
        <Icon className="w-4 h-4" />
      </div>
      <h2 className="font-atelier text-2xl font-normal text-[#F1F3ED]">{title}</h2>
      {description && (
        <p className="text-xs sm:text-[13px] text-[#8E9B90] max-w-lg mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {endpoint && (
        <p className="text-[11px] font-mono tabular-nums text-[#C4A77D]/85 pt-0.5">{endpoint}</p>
      )}
      {(action || onRetry) && (
        <div className="pt-2 flex items-center justify-center gap-3">
          {action}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="atelier-btn-brass px-5 py-2 cursor-pointer"
            >
              Retry Request
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Calm architectural loading rows.
 */
export function DashboardLoadingState({ rows = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading dashboard module">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/14 animate-pulse"
        />
      ))}
    </div>
  );
}

/**
 * Temporary Checkpoint-1 route dossier showing verified backend wiring status for Checkpoints 2–5 modules.
 */
export function CheckpointModulePreview({
  index,
  category,
  title,
  routePath,
  verifiedEndpoints = [],
  unconfiguredNote,
  isSos = false,
}) {
  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel={index}
        category={category}
        title={title}
        subtitle={`Architectural module scaffolded inside <DashboardLayout /> (${routePath}).`}
      />

      <div
        className={`p-6 rounded-[2px] border space-y-5 ${
          isSos
            ? 'bg-[#191012]/90 border-[#8B2635]/60'
            : 'bg-[#111A14] border-[#C4A77D]/18'
        }`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#C4A77D]/14 pb-4">
          <div className="flex items-center gap-2.5">
            {isSos && <ShieldAlert className="w-4 h-4 text-[#E4B8B8]" />}
            <span className="text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
              Verified Backend Contract
            </span>
          </div>
          <AtelierStatusDot tone="standby" label="Checkpoint 1 Scaffold" />
        </div>

        <div className="space-y-2">
          <p className="text-xs text-[#8E9B90]">Verified Express / FastAPI Endpoints:</p>
          <ul className="space-y-1.5">
            {verifiedEndpoints.map((ep) => (
              <li
                key={ep}
                className="text-xs font-mono tabular-nums text-[#91B39A] bg-[#0B100D]/70 border border-[#C4A77D]/12 px-3 py-2 rounded-[2px]"
              >
                {ep}
              </li>
            ))}
          </ul>
        </div>

        {unconfiguredNote && (
          <div className="px-4 py-3 rounded-[2px] border-l-2 border-l-[#C4A77D] bg-[#0B100D]/60 text-xs text-[#A6B1A7]">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#C4A77D] block mb-1">
              Capability Boundary Notice
            </span>
            {unconfiguredNote}
          </div>
        )}
      </div>
    </div>
  );
}
