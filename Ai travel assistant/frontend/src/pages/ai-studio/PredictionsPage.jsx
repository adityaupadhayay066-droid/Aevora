import React, { useState, useEffect } from 'react';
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
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Predictive Intelligence (/ai-studio/predictions)
 * Wired to POST /api/ai/predict-delay, predict-fare, predict-crowd, predict-occupancy,
 * and GET /api/ai/model-metrics (protected routes).
 */
export default function PredictionsPage() {
  const { isAuthenticated } = useAuth();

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
        setErrorMsg('All /api/ai prediction endpoints failed. Ensure Express and FastAPI services are active.');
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
      <div className="space-y-6">
        <StudioSectionHeader
          badge="ML Forecast Studio"
          title="Predictive Intelligence"
          subtitle="Run delay, station crowd, coach occupancy, and 7-day fare predictions via /api/ai/*."
        />
        <CapabilityGate
          mode="auth"
          endpoint="POST /api/ai/predict-{delay,crowd,occupancy,fare}"
          description="All /api/ai prediction models require an authenticated session (`protect` middleware)."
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
    <div className="space-y-6">
      <StudioSectionHeader
        badge="ML Forecast Studio"
        title="Predictive Intelligence"
        subtitle="Real-time inference against /api/ai/predict-delay, predict-crowd, predict-occupancy, and predict-fare."
      />

      <EstimateDisclaimer
        isFallback={Boolean(
          results?.delay?.fallback ||
            results?.crowd?.fallback ||
            results?.occupancy?.fallback ||
            results?.fare?.fallback
        )}
        text="All ML outputs are statistical estimates, not guarantees. Model confidence is shown only when explicitly returned by the inference response."
      />

      <StudioErrorBanner message={errorMsg} />

      {/* Input Controls */}
      <form
        onSubmit={handleRunPredictions}
        className="p-5 rounded-2xl bg-[#111A14] border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Train Number
          </label>
          <input
            type="text"
            value={trainNumber}
            onChange={(e) => setTrainNumber(e.target.value)}
            required
            className="glass-input w-full h-10 px-3 text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Origin → Dest Code
          </label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="NDLS"
              className="glass-input h-10 px-2.5 text-xs font-mono uppercase"
            />
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="BBS"
              className="glass-input h-10 px-2.5 text-xs font-mono uppercase"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Class / Departure Hr / Weather
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            <select
              value={classCode}
              onChange={(e) => setClassCode(e.target.value)}
              className="glass-input h-10 px-2 text-xs font-mono"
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
              className="glass-input h-10 px-2 text-xs font-mono"
              aria-label="Departure hour"
            />
            <select
              value={weather}
              onChange={(e) => setWeather(e.target.value)}
              className="glass-input h-10 px-1.5 text-xs"
            >
              {['Clear', 'Rain', 'Fog', 'Storm'].map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
              Base Fare (₹)
            </label>
            <input
              type="number"
              min={100}
              value={currentFare}
              onChange={(e) => setCurrentFare(e.target.value)}
              className="glass-input w-full h-10 px-3 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={isRunning}
            className="h-10 px-4 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>{isRunning ? 'Running...' : 'Predict'}</span>
          </button>
        </div>
      </form>

      {isRunning && <StudioLoadingSkeleton rows={3} />}

      {results && !isRunning && (
        <div className="space-y-6">
          {/* Timestamp */}
          <div className="text-[11px] font-mono text-[#A6B1A7] flex flex-wrap items-center justify-between gap-2">
            <span>
              Inference Context: Train #{trainNumber} ({source.toUpperCase()} → {destination.toUpperCase()}) • Class {classCode}
            </span>
            <span>Generated: {new Date(results.timestamp).toLocaleTimeString()}</span>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {results.delay && (
              <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#A6B1A7]">
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-[#C4A77D]" /> Delay Estimate</span>
                  {results.delay.fallback && <span className="text-[#C4A77D]">Fallback</span>}
                </div>
                <p className="text-xl font-display font-bold text-[#F1F3ED]">
                  +{results.delay.expected_arrival_delay_mins} min
                </p>
                <p className="text-[11px] font-mono text-[#91B39A]">
                  Prob: {results.delay.delay_probability}%
                  {results.delay.confidence != null ? ` • Conf: ${results.delay.confidence}%` : ''}
                </p>
              </div>
            )}

            {results.crowd && (
              <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#A6B1A7]">
                  <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-[#91B39A]" /> Crowd Level</span>
                  {results.crowd.fallback && <span className="text-[#C4A77D]">Fallback</span>}
                </div>
                <p className="text-xl font-display font-bold text-[#F1F3ED]">
                  {results.crowd.crowd_level} ({results.crowd.expected_crowd_percent}%)
                </p>
                <p className="text-[11px] font-mono text-[#A6B1A7]">
                  Platform congestion: {results.crowd.platform_congestion_percent}%
                </p>
              </div>
            )}

            {results.occupancy && (
              <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#A6B1A7]">
                  <span className="flex items-center gap-1"><Armchair className="w-3.5 h-3.5 text-[#C4A77D]" /> Occupancy</span>
                  {results.occupancy.fallback && <span className="text-[#C4A77D]">Fallback</span>}
                </div>
                <p className="text-xl font-display font-bold text-[#F1F3ED]">
                  {results.occupancy.coach_occupancy_percent ?? results.occupancy.predicted_occupancy}%
                </p>
                <p className="text-[11px] font-mono text-[#91B39A]">
                  {results.occupancy.expected_waiting_list} • Demand: {results.occupancy.seat_demand}
                </p>
              </div>
            )}

            {results.fare && (
              <div className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#A6B1A7]">
                  <span className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-[#C4A77D]" /> 7-Day Fare</span>
                  {results.fare.fallback && <span className="text-[#C4A77D]">Fallback</span>}
                </div>
                <p className="text-xl font-display font-bold text-[#C4A77D]">
                  ₹{results.fare.forecasted_fare_7d}
                </p>
                <p className="text-[11px] font-mono text-[#A6B1A7]">
                  {results.fare.recommendation} • Demand: {results.fare.demand_level}
                </p>
              </div>
            )}
          </div>

          {/* Recharts Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-5 rounded-2xl bg-[#111A14] border border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#91B39A]">
                <LineChartIcon className="w-4 h-4 text-[#C4A77D]" />
                <span>Probability & Density Metrics (%)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={percentChartData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="name" tick={{ fill: '#A6B1A7', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#A6B1A7', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B100D',
                        borderColor: 'rgba(196,167,125,0.4)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F1F3ED',
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {percentChartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#111A14] border border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#C4A77D]">
                <TrendingUp className="w-4 h-4" />
                <span>Current vs 7-Day Forecasted Fare (₹)</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fareChartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="name" tick={{ fill: '#A6B1A7', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#A6B1A7', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B100D',
                        borderColor: 'rgba(196,167,125,0.4)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F1F3ED',
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={54}>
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

      {/* Telemetry from GET /api/ai/model-metrics */}
      {modelMetrics && (
        <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 text-xs text-[#A6B1A7] flex flex-wrap items-center justify-between gap-3">
          <span>
            Logged Database Predictions: <strong className="text-[#F1F3ED] font-mono">{modelMetrics.total_predictions ?? 0}</strong>
          </span>
          <span className="font-mono text-[#91B39A]">
            Metrics source: GET /api/ai/model-metrics
          </span>
        </div>
      )}
    </div>
  );
}
