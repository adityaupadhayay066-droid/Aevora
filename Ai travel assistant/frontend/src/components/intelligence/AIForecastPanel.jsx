import React from 'react';
import { Clock, Users, Armchair, TrendingUp, AlertTriangle } from 'lucide-react';
import {
  AtelierEmblem,
  AtelierStatusDot,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * AI Forecast Intelligence Panel showing Delay, Crowd, Occupancy & Fare estimates.
 */
export default function AIForecastPanel({
  forecasts,
  isLoading,
  compact = false,
}) {
  if (isLoading) {
    return (
      <div
        className="p-4 rounded-[2px] bg-[#111A14]/85 border border-[#C4A77D]/18 space-y-3"
        aria-busy="true"
      >
        <div className="h-3.5 w-36 bg-[#17221A] animate-pulse" />
        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-2.5`}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 rounded-[2px] bg-[#142219]/60 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!forecasts) return null;

  const { delay, crowd, occupancy, fare, source } = forecasts;

  return (
    <div className="p-4 sm:p-5 rounded-[2px] bg-[#111A14]/85 backdrop-blur-md border border-[#C4A77D]/18 space-y-3.5 font-atelier-sans">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#C4A77D]/14">
        <div className="flex items-center gap-2">
          <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
          <h4 className="text-[10px] font-medium text-[#F1F3ED] uppercase tracking-[0.22em]">
            Forecast Intelligence
          </h4>
        </div>
        <AtelierStatusDot
          tone={source === 'live-ai' ? 'live' : 'standby'}
          label={source === 'live-ai' ? 'Neural Live' : 'Telemetry Model'}
        />
      </div>

      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'} gap-2.5`}>
        {/* 1. Delay Prediction */}
        <div className="p-3 rounded-[2px] bg-[#0B100D]/80 border border-[#C4A77D]/14 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8E9B90]">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <Clock className="w-3 h-3 text-[#C4A77D]" />
              Delay
            </span>
            <span
              className={`font-semibold uppercase ${
                delay.riskLevel === 'High'
                  ? 'text-[#C98B8B]'
                  : delay.riskLevel === 'Moderate'
                  ? 'text-[#C4A77D]'
                  : 'text-[#91B39A]'
              }`}
            >
              {delay.riskLevel}
            </span>
          </div>
          <p className="text-sm font-mono tabular-nums font-semibold text-[#F1F3ED]">
            +{delay.expectedArrivalDelayMins}m avg
          </p>
          <p className="text-[10px] text-[#8E9B90] font-mono tabular-nums">
            {delay.probability}% prob • {delay.confidence}% conf.
          </p>
        </div>

        {/* 2. Crowd Prediction */}
        <div className="p-3 rounded-[2px] bg-[#0B100D]/80 border border-[#C4A77D]/14 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8E9B90]">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <Users className="w-3 h-3 text-[#91B39A]" />
              Crowd
            </span>
            <span className="text-[#F1F3ED] font-semibold uppercase">{crowd.level}</span>
          </div>
          <p className="text-sm font-mono tabular-nums font-semibold text-[#F1F3ED]">
            {crowd.expectedPercent}% density
          </p>
          <p className="text-[10px] text-[#8E9B90] font-mono tabular-nums flex items-center gap-1">
            {crowd.peakTimeAlert && <AlertTriangle className="w-3 h-3 text-[#C4A77D]" />}
            <span>Congestion {crowd.platformCongestionPercent}%</span>
          </p>
        </div>

        {/* 3. Occupancy Prediction */}
        <div className="p-3 rounded-[2px] bg-[#0B100D]/80 border border-[#C4A77D]/14 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8E9B90]">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <Armchair className="w-3 h-3 text-[#C4A77D]" />
              Occupancy
            </span>
            <span className="text-[#91B39A] font-semibold uppercase">{occupancy.seatDemand}</span>
          </div>
          <p className="text-sm font-mono tabular-nums font-semibold text-[#F1F3ED]">
            {occupancy.percent}% filled
          </p>
          <p className="text-[10px] text-[#8E9B90] font-mono tabular-nums truncate">
            {occupancy.availabilityProbability}% confirm chance
          </p>
        </div>

        {/* 4. Fare Prediction */}
        <div className="p-3 rounded-[2px] bg-[#0B100D]/80 border border-[#C4A77D]/14 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8E9B90]">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <TrendingUp className="w-3 h-3 text-[#C4A77D]" />
              7d Fare
            </span>
            <span className={fare.deltaPercent > 0 ? 'text-[#C4A77D]' : 'text-[#91B39A]'}>
              {fare.deltaPercent > 0 ? `+${fare.deltaPercent}%` : `${fare.deltaPercent}%`}
            </span>
          </div>
          <p className="text-sm font-mono tabular-nums font-semibold text-[#F1F3ED]">
            ₹{fare.forecasted7d.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-[#C4A77D] font-mono truncate">
            {fare.recommendation}
          </p>
        </div>
      </div>

      {!compact && delay.explanation && (
        <p className="text-[11px] text-[#8E9B90] pt-2 border-t border-[#C4A77D]/12 leading-relaxed">
          {delay.explanation}
        </p>
      )}
    </div>
  );
}
