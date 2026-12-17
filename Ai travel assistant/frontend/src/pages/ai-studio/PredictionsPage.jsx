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
import { LineChart as LineChartIcon, Play, Clock, Users, Armchair, TrendingUp, RefreshCw, Sparkles } from 'lucide-react';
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
  const { user, isAuthenticated } = useAuth();
  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.admin_role === 'super_admin')
  );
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
  const [confirmRetrain, setConfirmRetrain] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [retrainStatus, setRetrainStatus] = useState('');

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
      const [delayRes, crowdRes, occRes, fareRes, behaviorRes] = await Promise.allSettled([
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
        aiStudioApi.predictBehavior({
          preferred_class: classCode,
          current_fare: Number(currentFare),
          route: `${source.trim().toUpperCase()}-${destination.trim().toUpperCase()}`,
        }),
      ]);

      const delay = delayRes.status === 'fulfilled' ? delayRes.value : null;
      const crowd = crowdRes.status === 'fulfilled' ? crowdRes.value : null;
      const occupancy = occRes.status === 'fulfilled' ? occRes.value : null;
      const fare = fareRes.status === 'fulfilled' ? fareRes.value : null;
      const behavior = behaviorRes.status === 'fulfilled' ? behaviorRes.value : null;

      if (!delay && !crowd && !occupancy && !fare && !behavior) {
        setErrorMsg('All /api/ai prediction endpoints failed. Verify Express and FastAPI services.');
      } else {
        setResults({
          timestamp: new Date().toISOString(),
          delay,
          crowd,
          occupancy,
          fare,
          behavior,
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
              Forecast <span className="italic text-[#C7AD85]">Models</span>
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
          color: '#C7AD85',
        },
        results.crowd && {
          name: 'Crowd %',
          value: Number(results.crowd.expected_crowd_percent ?? 0),
          color: '#B8BEC7',
        },
        results.crowd && {
          name: 'Congestion %',
          value: Number(results.crowd.platform_congestion_percent ?? 0),
          color: '#C7AD85',
        },
        results.occupancy && {
          name: 'Occupancy %',
          value: Number(results.occupancy.coach_occupancy_percent ?? results.occupancy.predicted_occupancy ?? 0),
          color: '#C7AD85',
        },
        results.occupancy && {
          name: 'Confirm Prob',
          value: Number(results.occupancy.availability_probability ?? 0),
          color: '#B8BEC7',
        },
      ].filter(Boolean)
    : [];

  const fareChartData = results?.fare
    ? [
        { name: 'Current Fare (₹)', value: Number(results.fare.current_fare ?? currentFare), color: '#B8BEC7' },
        { name: '7-Day Forecast (₹)', value: Number(results.fare.forecasted_fare_7d ?? currentFare), color: '#C7AD85' },
      ]
    : [];

  return (
    <div ref={pageRef} className="space-y-8">
      <StudioSectionHeader
        indexLabel="05 / Predictive Intelligence"
        title={
          <>
            Forecast <span className="italic text-[#C7AD85]">Models</span>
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
        className="p-5 rounded-lg bg-[#0B111A] border atelier-hairline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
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
          <div className="text-[10.5px] font-mono tabular-nums uppercase tracking-[0.18em] text-[#858D99] flex flex-wrap items-center justify-between gap-2 pb-2 border-b atelier-hairline">
            <span>
              Train #{trainNumber} ({source.toUpperCase()} → {destination.toUpperCase()}) • Class {classCode}
            </span>
            <span>Generated {new Date(results.timestamp).toLocaleTimeString()}</span>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y atelier-hairline divide-y sm:divide-y-0 sm:divide-x divide-[#C7AD85]/16">
            {results.delay && (
              <div className="py-5 sm:px-5 first:sm:pl-0 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C7AD85]" /> Delay Estimate
                  </span>
                  {results.delay.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#F5F3EF] tabular-nums">
                  +{results.delay.expected_arrival_delay_mins} min
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#B8BEC7]">
                  Prob: {results.delay.delay_probability}%
                  {results.delay.confidence != null ? ` • Conf: ${results.delay.confidence}%` : ''}
                </p>
              </div>
            )}

            {results.crowd && (
              <div className="py-5 sm:px-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#B8BEC7]" /> Crowd Density
                  </span>
                  {results.crowd.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#F5F3EF] tabular-nums">
                  {results.crowd.crowd_level} · {results.crowd.expected_crowd_percent}%
                </p>
                <p className="text-[11px] font-mono tabular-nums text-[#858D99]">
                  Platform congestion: {results.crowd.platform_congestion_percent}%
                </p>
              </div>
            )}

            {results.occupancy && (
              <div className="py-5 sm:px-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <Armchair className="w-3.5 h-3.5 text-[#C7AD85]" /> Occupancy
                  </span>
                  {results.occupancy.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#F5F3EF] tabular-nums">
                  {results.occupancy.coach_occupancy_percent ?? results.occupancy.predicted_occupancy}%
                </p>
                <p className="text-[11px] font-mono text-[#B8BEC7]">
                  {results.occupancy.expected_waiting_list} • Demand: {results.occupancy.seat_demand}
                </p>
              </div>
            )}

            {results.fare && (
              <div className="py-5 sm:px-5 last:sm:pr-0 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="atelier-kicker flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#C7AD85]" /> 7-Day Fare
                  </span>
                  {results.fare.fallback && <AtelierStatusDot tone="standby" label="Fallback" />}
                </div>
                <p className="font-atelier text-3xl font-light text-[#C7AD85] tabular-nums">
                  ₹{results.fare.forecasted_fare_7d}
                </p>
                <p className="text-[11px] font-mono text-[#858D99]">
                  {results.fare.recommendation} • {results.fare.demand_level} Demand
                </p>
              </div>
            )}
          </div>

          {/* Recharts Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-lg bg-[#0B111A] border atelier-hairline space-y-4">
              <div className="flex items-center gap-2 atelier-kicker text-[#B8BEC7]">
                <LineChartIcon className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Probability & Density Metrics (%)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={percentChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(196,167,125,0.12)" />
                    <XAxis dataKey="name" tick={{ fill: '#858D99', fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#858D99', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#060A10',
                        borderColor: 'rgba(196,167,125,0.45)',
                        borderRadius: '2px',
                        fontSize: '11px',
                        color: '#F5F3EF',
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

            <div className="p-6 rounded-lg bg-[#0B111A] border atelier-hairline space-y-4">
              <div className="flex items-center gap-2 atelier-kicker text-[#C7AD85]">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Current vs 7-Day Forecasted Fare (₹)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fareChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke="rgba(196,167,125,0.12)" />
                    <XAxis dataKey="name" tick={{ fill: '#858D99', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#858D99', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#060A10',
                        borderColor: 'rgba(196,167,125,0.45)',
                        borderRadius: '2px',
                        fontSize: '11px',
                        color: '#F5F3EF',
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

      {results?.behavior && (
        <div className="p-5 rounded-lg bg-[#0B111A] border atelier-hairline space-y-2 text-xs">
          <div className="flex items-center gap-2 text-[#C7AD85] font-mono uppercase text-[10.5px]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>E. Travel Behavior Profile (POST /api/ai/predict-behavior)</span>
          </div>
          <p className="text-[#F5F3EF]">
            Segment: <strong className="text-[#C7AD85]">{results.behavior.traveler_segment || results.behavior.segment || 'Verified Traveler'}</strong>
            {results.behavior.preferred_class ? ` • Preferred Class: ${results.behavior.preferred_class}` : ''}
            {results.behavior.budget_tier ? ` • Budget Tier: ${results.behavior.budget_tier}` : ''}
          </p>
          {results.behavior.recommendation && (
            <p className="text-[#B8BEC7]">{results.behavior.recommendation}</p>
          )}
        </div>
      )}

      {modelMetrics && (
        <div className="px-4 py-3 border-t atelier-hairline text-[11px] font-mono tabular-nums text-[#858D99] flex flex-wrap items-center justify-between gap-3">
          <span>
            Database Predictions Logged: <strong className="text-[#F5F3EF]">{modelMetrics.total_predictions ?? 0}</strong>
          </span>
          <span className="text-[#B8BEC7]">GET /api/ai/model-metrics</span>
        </div>
      )}

      {isAdmin && (
        <div className="p-5 rounded-lg bg-[#0B111A] border border-[#C7AD85]/35 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] block">
                Administrator Model Controls (POST /api/ai/retrain)
              </span>
              <p className="text-[#B8BEC7] mt-0.5">
                Trigger ML model retraining across delay, fare, crowd, and occupancy pipelines.
              </p>
            </div>
            {!confirmRetrain ? (
              <button
                type="button"
                onClick={() => setConfirmRetrain(true)}
                className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retrain Models</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRetrain(false)}
                  className="atelier-btn-ghost px-3 py-1.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={retraining}
                  onClick={async () => {
                    setRetraining(true);
                    setRetrainStatus('');
                    setErrorMsg('');
                    try {
                      const res = await aiStudioApi.retrainModels();
                      setRetrainStatus(res?.message || 'Model retraining completed.');
                    } catch (err) {
                      setErrorMsg(err?.response?.data?.message || 'Model retraining failed.');
                    } finally {
                      setRetraining(false);
                      setConfirmRetrain(false);
                    }
                  }}
                  className="atelier-btn-ivory px-4 py-1.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
                  <span>{retraining ? 'Retraining...' : 'Confirm Retrain'}</span>
                </button>
              </div>
            )}
          </div>
          {retrainStatus && <p className="text-[#91B39A] font-mono">{retrainStatus}</p>}
        </div>
      )}
    </div>
  );
}
