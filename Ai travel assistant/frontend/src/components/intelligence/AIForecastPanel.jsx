import React from 'react';
import { Clock, Users, Armchair, TrendingUp, AlertTriangle } from 'lucide-react';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

/**
 * AI Travel Intelligence Panel:
 * Delay Prediction, Crowd Forecast, Occupancy Prediction, and Seven-Day Fare Forecast.
 * Clearly distinguishes live model predictions from estimated corridor heuristics and
 * shows confidence metrics strictly when backed by live model responses.
 */
export default function AIForecastPanel({ forecasts, isLoading }) {
  if (isLoading) {
    return (
      <div
        className="p-5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] space-y-4"
        aria-busy="true"
        aria-label="Loading AI travel intelligence"
      >
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 bg-[#151F18] animate-pulse rounded-sm" />
          <div className="h-4 w-28 bg-[#151F18] animate-pulse rounded-sm" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-sm bg-[#151F18] animate-pulse" />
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
      className="p-5 rounded-sm bg-[#111913] border border-[#CDB58F]/[0.18] space-y-4 font-atelier-sans"
    >
      {/* Header & Source Distinction */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#CDB58F]/[0.16]">
        <div className="flex items-center gap-2.5">
          <AtelierEmblem className="w-4 h-4 text-[#CDB58F]" />
          <div>
            <h3 className="font-atelier text-xl font-normal text-[#F4F3ED] leading-tight">
              AI Travel <span className="italic text-[#CDB58F]">Intelligence</span>
            </h3>
            <p className="text-[11px] text-[#9BA99F]">
              Advisory corridor projections for the selected route
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border text-[10px] font-mono uppercase tracking-[0.16em] ${
            isLiveModel
              ? 'bg-[#47765B]/25 border-[#47765B] text-[#F4F3ED]'
              : 'bg-[#151F18] border-[#CDB58F]/[0.25] text-[#9BA99F]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isLiveModel ? 'bg-emerald-400' : 'bg-[#CDB58F]'
            }`}
          />
          {isLiveModel ? 'Live AI Model Prediction' : 'Corridor Estimate (Advisory)'}
        </span>
      </div>

      {/* Four Indicators */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {/* 1. Delay Prediction */}
        <div className="p-3.5 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.16] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#9BA99F]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 text-[#CDB58F]" />
              Delay Prediction
            </span>
            <span
              className={
                delay.riskLevel === 'High'
                  ? 'text-red-300'
                  : delay.riskLevel === 'Moderate'
                  ? 'text-[#CDB58F]'
                  : 'text-[#9BA99F]'
              }
            >
              {delay.riskLevel}
            </span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-[#F4F3ED]">
              +{delay.expectedArrivalDelayMins} min avg
            </p>
            <div className="mt-1.5 h-1.5 w-full bg-[#0B100D] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#CDB58F] transition-all duration-300"
                style={{ width: `${delayPct}%` }}
              />
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#9BA99F] tabular-nums">
            {delayPct}% variance risk
            {isLiveModel && Number.isFinite(delay.confidence)
              ? ` • ${delay.confidence}% model conf.`
              : ''}
          </p>
        </div>

        {/* 2. Crowd Forecast */}
        <div className="p-3.5 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.16] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#9BA99F]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-[#47765B]" />
              Crowd Forecast
            </span>
            <span className="text-[#F4F3ED] uppercase">{crowd.level}</span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-[#F4F3ED]">
              {crowdPct}% density
            </p>
            <div className="mt-1.5 h-1.5 w-full bg-[#0B100D] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#47765B] transition-all duration-300"
                style={{ width: `${crowdPct}%` }}
              />
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#9BA99F] tabular-nums flex items-center gap-1">
            {crowd.peakTimeAlert && <AlertTriangle className="w-3 h-3 text-[#CDB58F] shrink-0" />}
            <span>Terminal load {crowd.platformCongestionPercent}%</span>
          </p>
        </div>

        {/* 3. Occupancy Prediction */}
        <div className="p-3.5 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.16] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#9BA99F]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <Armchair className="w-3.5 h-3.5 text-[#CDB58F]" />
              Occupancy
            </span>
            <span className="text-[#9BA99F] uppercase">{occupancy.seatDemand}</span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-[#F4F3ED]">
              {occPct}% filled
            </p>
            <div className="mt-1.5 h-1.5 w-full bg-[#0B100D] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#CDB58F] transition-all duration-300"
                style={{ width: `${occPct}%` }}
              />
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#9BA99F] tabular-nums truncate">
            {occupancy.status || `${occupancy.availabilityProbability}% fill outlook`}
          </p>
        </div>

        {/* 4. Seven-Day Fare Forecast */}
        <div className="p-3.5 rounded-sm bg-[#151F18] border border-[#CDB58F]/[0.16] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#9BA99F]">
            <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5 text-[#CDB58F]" />
              7-Day Fare
            </span>
            <span className={fare.deltaPercent > 0 ? 'text-[#CDB58F]' : 'text-emerald-300'}>
              {fare.deltaPercent > 0 ? `+${fare.deltaPercent}%` : `${fare.deltaPercent}%`}
            </span>
          </div>

          <div>
            <p className="text-base font-mono tabular-nums font-semibold text-[#F4F3ED]">
              ₹{forecast7d.toLocaleString('en-IN')}
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 items-center">
              <div className="h-1.5 bg-[#0B100D] rounded-sm overflow-hidden" title="Current Fare">
                <div
                  className="h-full bg-[#47765B]"
                  style={{ width: `${Math.round((currentFare / maxFareScale) * 100)}%` }}
                />
              </div>
              <div className="h-1.5 bg-[#0B100D] rounded-sm overflow-hidden" title="7-Day Forecast">
                <div
                  className="h-full bg-[#CDB58F]"
                  style={{ width: `${Math.round((forecast7d / maxFareScale) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-[10.5px] font-mono text-[#CDB58F] truncate">
            {fare.recommendation}
          </p>
        </div>
      </div>

      {delay?.explanation && (
        <p className="text-[11px] text-[#9BA99F] pt-2.5 border-t border-[#CDB58F]/[0.12] leading-relaxed">
          {delay.explanation}
        </p>
      )}
    </section>
  );
}
