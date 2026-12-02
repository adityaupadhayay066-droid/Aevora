import React, { useState, useEffect, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { LineChart as LineChartIcon, Play, Clock, Users, Armchair, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
  AtelierStatusDot,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 05 / Predictive Intelligence (/ai-studio/predictions)
 * Wired to POST /api/ai/predict-delay, predict-fare, predict-crowd, predict-occupancy,
 * and GET /api/ai/model-metrics (protected).
 */
export default function PredictionsPage() {
  const { isAuthenticated } = useAuth();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const [trainNumber, setTrainNumber] = useState('12005');
  const [source, setSource] = useState('NDLS');
  const [destination, setDestination] = useState('BBS');
  const [classCode, setClassCode] = useState('3A');
  const [hourOfDay, setHourOfDay] = useState(9);
  const [currentFare, setCurrentFare] = useState(2150);
  const [weather, setWeather] = useState('Clear');

  const [results, setResults] = useState(null);
  const [modelMetrics, setModelMetrics] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    aiStudioApi
      .getModelMetrics()
      .then((res) => {
        if (!cancelled) setModelMetrics(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleRunPredictions = async (e) => {
    e.preventDefault();
    setIsRunning(true);
    setErrorMsg('');

    try {
      const [delayRes, crowdRes, occRes, fareRes] = await Promise.allSettled([
        aiStudioApi.predictDelay({
          train_number: trainNumber.trim(),
          route: `${source.trim().toUpperCase()}-${destination.trim().toUpperCase()}`,
          weather,
          day_of_week: new Date().getDay() || 7,
          month: new Date().getMonth() + 1,
        }),
        aiStudioApi.predictCrowd({
          station_code: source.trim().toUpperCase(),
          hour_of_day: Number(hourOfDay),
          day_of_week: new Date().getDay() || 7,
        }),
        aiStudioApi.predictOccupancy({
          train_number: trainNumber.trim(),
          class_code: classCode,
          month: new Date().getMonth() + 1,
          day_of_week: new Date().getDay() || 7,
        }),
        aiStudioApi.predictFare({
          source: source.trim().toUpperCase(),
          destination: destination.trim().toUpperCase(),
          class_code: classCode,
          current_fare: Number(currentFare),
          month: new Date().getMonth() + 1,
        }),
      ]);

      const delay = delayRes.status === 'fulfilled' ? delayRes.value : null;
      const crowd = crowdRes.status === 'fulfilled' ? crowdRes.value : null;
      const occupancy = occRes.status === 'fulfilled' ? occRes.value : null;
      const fare = fareRes.status === 'fulfilled' ? fareRes.value : null;

      if (!delay && !crowd && !occupancy && !fare) {
        setErrorMsg('All /api/ai prediction endpoints failed. Verify Express and FastAPI services.');
      } else {
        setResults({
          timestamp: new Date().toISOString(),
          delay,
          crowd,
          occupancy,
          fare,
        });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Prediction request failed.');
    } finally {
      setIsRunning(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div ref={pageRef} className="space-y-6">
        <StudioSectionHeader
          indexLabel="05 / Predictive Intelligence"
          title={
            <>
              Forecast <span className="italic text-[#C4A77D]">Models</span>
            </>
          }
          subtitle="Inference for delay, station crowd, coach occupancy, and 7-day fare forecasting via /api/ai/*."
        />
        <CapabilityGate
          mode="auth"
          endpoint="POST /api/ai/predict-{delay,crowd,occupancy,fare}"
          description="All /api/ai neural prediction endpoints require an authenticated patron session (protect middleware)."
        />
      </div>
    );
  }

  const percentChartData = results
    ? [
        results.delay && {
          name: 'Delay Prob',
          value: Number(results.delay.delay_probability ?? 0),
          color: '#C4A77D',
        },
        results.crowd && {
          name: 'Crowd %',
          value: Number(results.crowd.expected_crowd_percent ?? 0),
          color: '#91B39A',
        },
        results.crowd && {
          name: 'Congestion %',
          value: Number(results.crowd.platform_congestion_percent ?? 0),
          color: '#315B40',
        },
        results.occupancy && {
          name: 'Occupancy %',
          value: Number(results.occupancy.coach_occupancy_percent ?? results.occupancy.predicted_occupancy ?? 0),
          color: '#C4A77D',
        },
        results.occupancy && {
          name: 'Confirm Prob',
          value: Number(results.occupancy.availability_probability ?? 0),
          color: '#91B39A',
        },
      ].filter(Boolean)
    : [];

  const fareChartData = results?.fare
    ? [
        { name: 'Current Fare (₹)', value: Number(results.fare.current_fare ?? currentFare), color: '#91B39A' },
        { name: '7-Day Forecast (₹)', value: Number(results.fare.forecasted_fare_7d ?? currentFare), color: '#C4A77D' },
      ]
    : [];

  return (
    <div ref={pageRef} className="space-y-8">
      <StudioSectionHeader
        indexLabel="05 / Predictive Intelligence"
        title={
          <>
            Forecast <span className="italic text-[#C4A77D]">Models</span>
          </>
        }
        subtitle="Real-time inference against /api/ai/predict-delay, predict-crowd, predict-occupancy, and predict-fare."
      />

      <EstimateDisclaimer
        isFallback={Boolean(
          results?.delay?.fallback ||
            results?.crowd?.fallback ||
            results?.occupancy?.fallback ||
            results?.fare?.fallback
        )}
        text="All ML outputs are statistical estimates, not guarantees. Model confidence is presented solely when explicitly supplied by the model response."
      />

      <StudioErrorBanner message={errorMsg} />

      {/* Inference Parameters Strip */}
      <form
        onSubmit={handleRunPredictions}
        data-atelier-row
        className="p-5 rounded-[2px] bg-[#111A14] border atelier-hairline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
      >
        <div>
          <label className="atelier-kicker block mb-1.5">Train Number</label>
          <input
            type="text"
            value={trainNumber}
            onChange={(e) => setTrainNumber(e.target.value)}
            required
            className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
          />
        </div>

        <div>
          <label className="atelier-kicker block mb-1.5">Origin → Destination</label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="NDLS"
              className="atelier-input h-10 px-3 text-xs font-mono uppercase"
            />
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="BBS"
              className="atelier-input h-10 px-3 text-xs font-mono uppercase"
            />
          </div>
        </div>

        <div>
          <label className="atelier-kicker block mb-1.5">Class / Hour / Weather</label>
          <div className="grid grid-cols-3 gap-1.5">
            <select
              value={classCode}
              onChange={(e) => setClassCode(e.target.value)}
              className="atelier-input h-10 px-2 text-xs font-mono"
            >
              {['1A', '2A', '3A', '3E', 'SL', 'CC', 'EC'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              max={23}
              value={hourOfDay}
              onChange={(e) => setHourOfDay(e.target.value)}
              className="atelier-input h-10 px-2 text-xs font-mono tabular-nums"
              aria-label="Departure hour"
            />
            <select
              value={weather}
              onChange={(e) => setWeather(e.target.value)}
              className="atelier-input h-10 px-1.5 text-xs"
            >
              {['Clear', 'Rain', 'Fog', 'Storm'].map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-end gap-2.5">
          <div className="flex-1">
            <label className="atelier-kicker block mb-1.5">Base Fare (₹)</label>
            <input
              type="number"
              min={100}
              value={currentFare}
              onChange={(e) => setCurrentFare(e.target.value)}
              className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={isRunning}
            className="atelier-btn-ivory h-10 px-5 disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Play className="w-3 h-3" />
            <span>{isRunning ? 'Running' : 'Execute'}</span>
          </button>
        </div>
      </form>

      {isRunning && <StudioLoadingSkeleton rows={3} />}

      {results && !isRunning && (
        <div className="space-y-8">
          <div className="text-[10.5px] font-mono tabular-nums uppercase tracking-[0.18em] text-[#8E9B90] flex flex-wrap items-center justify-between gap-2 pb-2 border-b atelier-hairline">
            <span>
              Train #{trainNumber} ({source.toUpperCase()} → {destination.toUpperCase()}) • Class {classCode}
            </span>
            <span>Generated {new Date(results.timestamp).toLocaleTimeString()}</span>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y atelier-hairline divide-y sm:divide-y-0 sm:divide-x divide-[#C4A77D]/16">
            {results.delay && (
              <div className="py-5 sm:px-5 first:sm:pl-0 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C4A77D]" /> Delay Estimate
                  </span>
                  {results.delay.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#F1F3ED] tabular-nums">
                  +{results.delay.expected_arrival_delay_mins} min
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#91B39A]">
                  Prob: {results.delay.delay_probability}%
                  {results.delay.confidence != null ? ` • Conf: ${results.delay.confidence}%` : ''}
                </p>
              </div>
            )}

            {results.crowd && (
              <div className="py-5 sm:px-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#91B39A]" /> Crowd Density
                  </span>
                  {results.crowd.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#F1F3ED] tabular-nums">
                  {results.crowd.crowd_level} · {results.crowd.expected_crowd_percent}%
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#8E9B90]">
                  Platform congestion: {results.crowd.platform_congestion_percent}%
                </p>
              </div>
            )}

            {results.occupancy && (
              <div className="py-5 sm:px-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <Armchair className="w-3.5 h-3.5 text-[#C4A77D]" /> Occupancy
                  </span>
                  {results.occupancy.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#F1F3ED] tabular-nums">
                  {results.occupancy.coach_occupancy_percent ?? results.occupancy.predicted_occupancy}%
                </p>
                <p className="text-[11px] font-mono text-[#91B39A]">
                  {results.occupancy.expected_waiting_list} • Demand: {results.occupancy.seat_demand}
                </p>
              </div>
            )}

            {results.fare && (
              <div className="py-5 sm:px-5 last:sm:pr-0 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#C4A77D]" /> 7-Day Fare
                  </span>
                  {results.fare.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#C4A77D] tabular-nums">
                  ₹{results.fare.forecasted_fare_7d}
                </p>
                <p className="text-[11px] font-mono text-[#8E9B90]">
                  {results.fare.recommendation} • {results.fare.demand_level} Demand
                </p>
              </div>
            )}
          </div>

          {/* Recharts Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-[2px] bg-[#111A14] border atelier-hairline space-y-4">
              <div className="flex items-center gap-2 atelier-kicker text-[#91B39A]">
                <LineChartIcon className="w-3.5 h-3.5 text-[#C4A77D]" />
                <span>Probability & Density Metrics (%)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={percentChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(196,167,125,0.12)" />
                    <XAxis dataKey="name" tick={{ fill: '#8E9B90', fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#8E9B90', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B100D',
                        borderColor: 'rgba(196,167,125,0.45)',
                        borderRadius: '2px',
                        fontSize: '11px',
                        color: '#F1F3ED',
                      }}
                    />
                    <Bar dataKey="value" radius={[1, 1, 0, 0]}>
                      {percentChartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-[2px] bg-[#111A14] border atelier-hairline space-y-4">
              <div className="flex items-center gap-2 atelier-kicker text-[#C4A77D]">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Current vs 7-Day Forecasted Fare (₹)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fareChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(196,167,125,0.12)" />
                    <XAxis dataKey="name" tick={{ fill: '#8E9B90', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#8E9B90', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B100D',
                        borderColor: 'rgba(196,167,125,0.45)',
                        borderRadius: '2px',
                        fontSize: '11px',
                        color: '#F1F3ED',
                      }}
                    />
                    <Bar dataKey="value" radius={[1, 1, 0, 0]} barSize={56}>
                      {fareChartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {modelMetrics && (
        <div className="px-4 py-3 border-t atelier-hairline text-[11px] font-mono tabular-nums text-[#8E9B90] flex flex-wrap items-center justify-between gap-3">
          <span>
            Database Predictions Logged: <strong className="text-[#F1F3ED]">{modelMetrics.total_predictions ?? 0}</strong>
          </span>
          <span className="text-[#91B39A]">GET /api/ai/model-metrics</span>
        </div>
      )}
    </div>
  );
}
