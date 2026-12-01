import React from 'react';
import {
  Clock, Users, Armchair, TrendingUp, Sparkles, AlertTriangle
} from 'lucide-react';

/**
 * AI Forecast Intelligence Panel showing Delay, Crowd, Occupancy & Fare Predictions
 * wired to FastAPI / Express AI endpoints with deterministic heuristic fallback.
 */
export default function AIForecastPanel({
  forecasts,
  isLoading,
  compact = false,
}) {
  if (isLoading) {
    return (
      <div className="p-4 rounded-2xl bg-[#111A14]/85 border border-[#C4A77D]/25 space-y-3" aria-busy="true">
        <div className="h-4 w-40 rounded bg-white/10 animate-pulse" />
        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-2.5`}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!forecasts) return null;

  const { delay, crowd, occupancy, fare, source } = forecasts;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#111A14]/85 backdrop-blur-xl border border-[#C4A77D]/25 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#C4A77D]" />
          <h4 className="font-display text-xs sm:text-sm font-bold text-[#F1F3ED] uppercase tracking-wider">
            AI Forecast Intelligence
          </h4>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#17221A] border border-white/10 text-[10px] font-mono text-[#91B39A]">
          {source === 'live-ai' ? 'FastAPI Neural Live' : 'Corridor Telemetry Model'}
        </span>
      </div>

      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'} gap-2.5`}>
        {/* 1. Delay Prediction */}
        <div className="p-3 rounded-xl bg-[#0B100D]/80 border border-white/10 space-y-1">
          <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8F9E93]">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#C4A77D]" />
              Delay Risk
            </span>
            <span
              className={`font-semibold ${
                delay.riskLevel === 'High'
                  ? 'text-rose-300'
                  : delay.riskLevel === 'Moderate'
                  ? 'text-[#C4A77D]'
                  : 'text-[#91B39A]'
              }`}
            >
              {delay.riskLevel}
            </span>
          </div>
          <p className="text-sm font-mono font-bold text-[#F1F3ED]">
            +{delay.expectedArrivalDelayMins}m avg
          </p>
          <p className="text-[10px] text-[#8F9E93] font-mono">
            {delay.probability}% variance prob • {delay.confidence}% conf.
          </p>
        </div>

        {/* 2. Crowd Prediction */}
        <div className="p-3 rounded-xl bg-[#0B100D]/80 border border-white/10 space-y-1">
          <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8F9E93]">
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3 text-[#91B39A]" />
              Station Crowd
            </span>
            <span className="text-[#F1F3ED] font-semibold">{crowd.level}</span>
          </div>
          <p className="text-sm font-mono font-bold text-[#F1F3ED]">
            {crowd.expectedPercent}% density
          </p>
          <p className="text-[10px] text-[#8F9E93] font-mono flex items-center gap-1">
            {crowd.peakTimeAlert && <AlertTriangle className="w-3 h-3 text-[#C4A77D]" />}
            <span>Platform congestion {crowd.platformCongestionPercent}%</span>
          </p>
        </div>

        {/* 3. Occupancy Prediction */}
        <div className="p-3 rounded-xl bg-[#0B100D]/80 border border-white/10 space-y-1">
          <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8F9E93]">
            <span className="flex items-center gap-1">
              <Armchair className="w-3 h-3 text-[#C4A77D]" />
              Occupancy
            </span>
            <span className="text-[#91B39A] font-semibold">{occupancy.seatDemand}</span>
          </div>
          <p className="text-sm font-mono font-bold text-[#F1F3ED]">
            {occupancy.percent}% filled
          </p>
          <p className="text-[10px] text-[#8F9E93] font-mono truncate">
            {occupancy.availabilityProbability}% confirm chance
          </p>
        </div>

        {/* 4. Fare Prediction */}
        <div className="p-3 rounded-xl bg-[#0B100D]/80 border border-white/10 space-y-1">
          <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8F9E93]">
            <span className="flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-[#C4A77D]" />
              7d Fare Trend
            </span>
            <span className={fare.deltaPercent > 0 ? 'text-[#C4A77D]' : 'text-[#91B39A]'}>
              {fare.deltaPercent > 0 ? `+${fare.deltaPercent}%` : `${fare.deltaPercent}%`}
            </span>
          </div>
          <p className="text-sm font-mono font-bold text-[#F1F3ED]">
            ₹{fare.forecasted7d.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-[#C4A77D] font-mono truncate">
            {fare.recommendation}
          </p>
        </div>
      </div>

      {!compact && delay.explanation && (
        <p className="text-[11px] text-[#A6B1A7] pt-1 border-t border-white/5">
          {delay.explanation}
        </p>
      )}
    </div>
  );
}
