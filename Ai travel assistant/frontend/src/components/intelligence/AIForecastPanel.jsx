import React from 'react';
import { Clock, Users, Armchair, TrendingUp, AlertTriangle } from 'lucide-react';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

/**
 * AI Travel Intelligence Panel — Cosmic Obsidian & Champagne Gold edition.
 * Distinguishes live neural model output from heuristic corridor estimates and
 * shows confidence values only when backed by live model predictions.
 */
export default function AIForecastPanel({ forecasts, isLoading, compact = false }) {
  if (isLoading) {
    return (
      <div
        className="p-5 rounded-lg bg-[#0B111A] border border-white/[0.12] space-y-4"
        aria-busy="true"
        aria-label="Loading AI travel intelligence"
      >
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 bg-[#131C2A] animate-pulse rounded" />
          <div className="h-4 w-28 bg-[#131C2A] animate-pulse rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-md bg-[#101824] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!forecasts) return null;

  const { delay, crowd, occupancy, fare, source } = forecasts;
  const isLiveModel = source === 'live-ai';

  const delayPct = Math.min(100, Math.max(0, Number(delay?.probability || 0)));
  const crowdPct = Math.min(100, Math.max(0, Number(crowd?.expectedPercent || 0)));
  const occPct = Math.min(100, Math.max(0, Number(occupancy?.percent || 0)));
  const currentFare = Number(fare?.currentFare || 0);
  const forecast7d = Number(fare?.forecasted7d || currentFare);
  const maxFareScale = Math.max(1, currentFare, forecast7d);

  return (
    <section
      aria-label="AI Travel Intelligence"
      className={`${compact ? 'p-4 space-y-3' : 'p-5 space-y-4'} rounded-lg bg-[#0B111A] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] font-sans`}
    >
      {/* Header & Source Distinction */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <AtelierEmblem className="w-4 h-4 text-[#C7AD85]" />
          <div>
            <h3 className="font-atelier text-xl font-normal text-white leading-tight">
              AI Travel <span className="italic text-[#C7AD85]">Intelligence</span>
            </h3>
            <p className="text-[11px] text-[#858D99]">
              Advisory corridor projections for the selected route
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono uppercase tracking-[0.16em] ${
            isLiveModel
              ? 'bg-[#0F1D18] border-emerald-500/40 text-emerald-300'
              : 'bg-[#060A10] border-[#C7AD85]/30 text-[#B8BEC7]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isLiveModel ? 'bg-emerald-400' : 'bg-[#C7AD85]'
            }`}
          />
          {isLiveModel ? 'Live AI Model Prediction' : 'Corridor Estimate (Advisory)'}
        </span>
      </div>

      {/* Four Restrained Indicators */}
      <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'} gap-3`}>
        {/* 1. Delay Prediction */}
        <div className="p-3.5 rounded-md bg-[#060A10] border border-white/[0.08] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#858D99]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 text-[#C7AD85]" />
              Delay
            </span>
            <span
              className={
                delay.riskLevel === 'High'
                  ? 'text-red-300'
                  : delay.riskLevel === 'Moderate'
                  ? 'text-[#C7AD85]'
                  : 'text-[#B8BEC7]'
              }
            >
              {delay.riskLevel}
            </span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-white">
              +{delay.expectedArrivalDelayMins} min avg
            </p>
            <div className="mt-1.5 h-[3px] w-full bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C7AD85] transition-all duration-300"
                style={{ width: `${delayPct}%` }}
              />
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#858D99] tabular-nums">
            {delayPct}% variance risk
            {isLiveModel && Number.isFinite(delay.confidence)
              ? ` • ${delay.confidence}% conf.`
              : ''}
          </p>
        </div>

        {/* 2. Crowd Forecast */}
        <div className="p-3.5 rounded-md bg-[#060A10] border border-white/[0.08] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#858D99]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-[#C7AD85]" />
              Crowd
            </span>
            <span className="text-[#F5F3EF] uppercase">{crowd.level}</span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-white">
              {crowdPct}% density
            </p>
            <div className="mt-1.5 h-[3px] w-full bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#94A3B8] transition-all duration-300"
                style={{ width: `${crowdPct}%` }}
              />
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#858D99] tabular-nums flex items-center gap-1">
            {crowd.peakTimeAlert && <AlertTriangle className="w-3 h-3 text-[#C7AD85] shrink-0" />}
            <span>Terminal load {crowd.platformCongestionPercent}%</span>
          </p>
        </div>

        {/* 3. Occupancy Prediction */}
        <div className="p-3.5 rounded-md bg-[#060A10] border border-white/[0.08] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#858D99]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Armchair className="w-3.5 h-3.5 text-[#C7AD85]" />
              Occupancy
            </span>
            <span className="text-[#B8BEC7] uppercase">{occupancy.seatDemand}</span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-white">
              {occPct}% filled
            </p>
            <div className="mt-1.5 h-[3px] w-full bg-white/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C7AD85] transition-all duration-300"
                style={{ width: `${occPct}%` }}
              />
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#858D99] tabular-nums truncate">
            {occupancy.status || `${occupancy.availabilityProbability}% fill outlook`}
          </p>
        </div>

        {/* 4. Seven-Day Fare Forecast */}
        <div className="p-3.5 rounded-md bg-[#060A10] border border-white/[0.08] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#858D99]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5 text-[#C7AD85]" />
              7-Day Fare
            </span>
            <span className={fare.deltaPercent > 0 ? 'text-[#C7AD85]' : 'text-emerald-300'}>
              {fare.deltaPercent > 0 ? `+${fare.deltaPercent}%` : `${fare.deltaPercent}%`}
            </span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-white">
              ₹{forecast7d.toLocaleString('en-IN')}
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 items-center">
              <div className="h-[3px] bg-white/[0.08] rounded-full overflow-hidden" title="Current Fare">
                <div
                  className="h-full bg-[#64748B]"
                  style={{ width: `${Math.round((currentFare / maxFareScale) * 100)}%` }}
                />
              </div>
              <div className="h-[3px] bg-white/[0.08] rounded-full overflow-hidden" title="7-Day Forecast">
                <div
                  className="h-full bg-[#C7AD85]"
                  style={{ width: `${Math.round((forecast7d / maxFareScale) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#C7AD85] truncate">
            {fare.recommendation}
          </p>
        </div>
      </div>

      {delay?.explanation && (
        <p className="text-[11px] text-[#858D99] pt-2.5 border-t border-white/[0.08] leading-relaxed">
          {delay.explanation}
        </p>
      )}
    </section>
  );
}
