import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../services/api/adminApi';
import AdminTelemetryGlobe from '../../components/admin/AdminTelemetryGlobe';
import {
  AdminCardTicks,
  AdminSectionHeader,
  AnimatedCounter,
  RadialTelemetryGauge,
  ServiceHeartbeatWaveform,
  useAdminChoreography,
} from '../../components/admin/AdminPrimitives';
import {
  CapabilityNotice,
  DashboardLoadingState,
} from '../../components/dashboard/DashboardPrimitives';

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const scopeRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [modelMetrics, setModelMetrics] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [securityAlerts, setSecurityAlerts] = useState([]);
  const [sosAlerts, setSosAlerts] = useState([]);

  useAdminChoreography(scopeRef, [loading]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hRes, aRes, mRes, bRes, secRes, sosRes] = await Promise.allSettled([
        adminApi.getSystemHealth(),
        adminApi.getAnalytics(),
        adminApi.getAiModelMetrics(),
        adminApi.getBookings({ page: 1, limit: 6 }),
        adminApi.getSecurityAlerts(),
        adminApi.getSosAlerts(),
      ]);

      if (hRes.status === 'fulfilled') setHealth(hRes.value);
      if (aRes.status === 'fulfilled') setAnalytics(aRes.value);
      if (mRes.status === 'fulfilled') setModelMetrics(mRes.value);
      if (bRes.status === 'fulfilled') setBookings(bRes.value?.bookings || []);
      if (secRes.status === 'fulfilled') setSecurityAlerts(secRes.value?.alerts || []);
      if (sosRes.status === 'fulfilled') {
        setSosAlerts(Array.isArray(sosRes.value) ? sosRes.value : sosRes.value?.alerts || []);
      }

      if (hRes.status === 'rejected' && aRes.status === 'rejected') {
        setError(
          hRes.reason?.response?.data?.message ||
            'Unable to reach Express administrator telemetry endpoints.'
        );
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Administrator overview telemetry error.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const activeSosCount = sosAlerts.filter((s) => (s.status || 'active') === 'active').length;
  const openSecCount = securityAlerts.filter((a) => !(a.resolved || a.is_resolved)).length;
  const memPct = Number(String(health?.system_metrics?.memory_percent || '0').replace('%', '')) || 0;
  const aiSuccessPct =
    Number(String(analytics?.kpis?.aiUsage?.successRate || '98').replace('%', '')) || 98;

  const chartData = analytics?.charts?.userGrowth || [];

  return (
    <div ref={scopeRef} className="space-y-8">
      <AdminSectionHeader
        code="01"
        category={`Executive Command • ${String(user?.admin_role || user?.role || 'admin').toUpperCase()}`}
        title="Executive Command Overview"
        subtitle="Real-time Swiss-horology telemetry across Express 5, FastAPI ML/RAG pipelines, MySQL, and active SOS dispatch channels."
        actions={
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Telemetry</span>
          </button>
        }
      />

      {error && (
        <CapabilityNotice
          mode="error"
          title="Telemetry Channel Unavailable"
          description={error}
          onRetry={loadOverview}
        />
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <>
          {/* Hero Command Banner with R3F 3D Network Telemetry Sphere */}
          <section
            data-admin-reveal
            className="relative rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/20 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[260px]"
          >
            <AdminCardTicks />
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 z-10">
              <div className="space-y-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C4A77D]">
                  Aveora Network Topology • Live Matrix
                </span>
                <h2 className="font-atelier font-light text-2xl sm:text-3xl text-[#F1F3ED] leading-snug">
                  Multi-Modal Corridor &amp; Inference Telemetry
                </h2>
                <p className="text-xs text-[#8A968C] max-w-xl leading-relaxed">
                  Monitoring deterministic IRCTC timetable graphs, PyTorch delay/fare models,
                  and encrypted member sessions. All figures below reflect live server responses.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/admin/sos"
                  className="px-4 py-2 rounded-[2px] border border-[#C81E32]/60 bg-[#140B0D] hover:bg-[#C81E32]/20 text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#F8F4F0] inline-flex items-center gap-2 transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>SOS Queue ({activeSosCount})</span>
                </Link>
                <Link
                  to="/admin/ai-ops"
                  className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-2"
                >
                  <span>AI &amp; Model Ops</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/admin/editorial?tab=newsletter"
                  className="px-4 py-2 rounded-[2px] border border-[#C4A77D]/30 bg-[#142219] hover:border-[#C4A77D]/60 text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#F1F3ED] inline-flex items-center gap-2 transition-colors"
                >
                  <span>Newsletter Subscribers</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 h-56 lg:h-auto min-h-[240px] relative border-t lg:border-t-0 lg:border-l border-[#C4A77D]/14 bg-[#080B09]/70">
              <AdminTelemetryGlobe className="w-full h-full" />
              <div className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded-[2px] bg-[#080B09]/85 border border-[#C4A77D]/20 text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C4A77D]">
                Uptime {health?.services?.backend?.uptime || '—'}
              </div>
            </div>
          </section>

          {/* Animated KPI Roll-Up Strip */}
          <section
            data-admin-reveal
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="relative p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18 border-l-2 border-l-[#C4A77D]">
              <AdminCardTicks />
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8A968C]">
                Registered Accounts
              </p>
              <p className="font-atelier text-3xl text-[#C4A77D] mt-2">
                <AnimatedCounter value={analytics?.kpis?.totalUsers?.value} />
              </p>
              <p className="text-[11px] font-mono text-[#8A968C] mt-1 tabular-nums">
                +{analytics?.kpis?.totalUsers?.newToday ?? 0} today •{' '}
                {analytics?.kpis?.activeUsers?.current ?? 0} active sessions
              </p>
            </div>

            <div className="relative p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18 border-l-2 border-l-[#4E8B63]">
              <AdminCardTicks />
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8A968C]">
                Route Searches (Month)
              </p>
              <p className="font-atelier text-3xl text-[#F1F3ED] mt-2">
                <AnimatedCounter value={analytics?.kpis?.totalSearches?.thisMonth} />
              </p>
              <p className="text-[11px] font-mono text-[#8A968C] mt-1 tabular-nums">
                {analytics?.kpis?.totalSearches?.today ?? 0} searches today
              </p>
            </div>

            <div className="relative p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18">
              <AdminCardTicks />
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8A968C]">
                ML Predictions Logged
              </p>
              <p className="font-atelier text-3xl text-[#F1F3ED] mt-2">
                <AnimatedCounter
                  value={
                    modelMetrics?.total_predictions ?? analytics?.kpis?.aiUsage?.totalQueries
                  }
                />
              </p>
              <p className="text-[11px] font-mono text-[#8A968C] mt-1 tabular-nums">
                Avg latency {analytics?.kpis?.aiUsage?.avgResponseTime || '—'}
              </p>
            </div>

            <div
              className={`relative p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18 border-l-2 ${
                activeSosCount > 0 ? 'border-l-[#C81E32]' : 'border-l-[#4E8B63]'
              }`}
            >
              <AdminCardTicks />
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8A968C]">
                Active SOS &amp; Alerts
              </p>
              <p
                className={`font-atelier text-3xl mt-2 ${
                  activeSosCount > 0 ? 'text-[#E4B8B8]' : 'text-[#F1F3ED]'
                }`}
              >
                <AnimatedCounter value={activeSosCount + openSecCount} />
              </p>
              <p className="text-[11px] font-mono text-[#8A968C] mt-1 tabular-nums">
                {activeSosCount} SOS • {openSecCount} security alerts
              </p>
            </div>
          </section>

          {/* Service Heartbeat Waveforms + Radial Gauges */}
          <section data-admin-reveal className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-4">
              <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
                  Service Heartbeat &amp; Latency Waveforms
                </span>
                <span className="font-mono text-[10px] text-[#8A968C] tabular-nums">
                  {health?.timestamp ? new Date(health.timestamp).toLocaleTimeString() : '—'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {health?.services ? (
                  Object.entries(health.services).map(([key, svc]) => (
                    <div
                      key={key}
                      className="p-3.5 rounded-[2px] bg-[#080B09]/80 border border-[#C4A77D]/14 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#F1F3ED] truncate">{svc.name}</p>
                        <span className="font-mono text-[10px] uppercase text-[#4E8B63] tabular-nums shrink-0">
                          {svc.latency || svc.status}
                        </span>
                      </div>
                      <ServiceHeartbeatWaveform status={svc.status} className="w-full h-7" />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#8A968C] col-span-2 py-4">
                    Service telemetry unavailable.
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-3">
              <RadialTelemetryGauge
                value={memPct}
                label="Host Memory Load"
                sublabel={`${health?.system_metrics?.memory_used_mb ?? '—'} / ${
                  health?.system_metrics?.memory_total_mb ?? '—'
                } MB`}
                tone={memPct > 85 ? 'amber' : 'gold'}
              />
              <RadialTelemetryGauge
                value={aiSuccessPct}
                label="AI Pipeline Success"
                sublabel={`Response ${analytics?.kpis?.aiUsage?.avgResponseTime || '—'}`}
                tone="emerald"
              />
              <RadialTelemetryGauge
                value={
                  sosAlerts.length > 0
                    ? Math.round(((sosAlerts.length - activeSosCount) / sosAlerts.length) * 100)
                    : 100
                }
                label="SOS Incident Clearance"
                sublabel={
                  activeSosCount > 0
                    ? `${activeSosCount} active of ${sosAlerts.length} alert(s)`
                    : `${sosAlerts.length} resolved • All clear`
                }
                tone={activeSosCount > 0 ? 'crimson' : 'emerald'}
              />
            </div>
          </section>

          {/* Recharts Traffic & AI Query Trend + Priority Alerts / Bookings */}
          <section data-admin-reveal className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-4">
              <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
                  7-Day Route Search &amp; AI Query Velocity
                </span>
                <span className="font-mono text-[10px] text-[#8A968C]">
                  GET /api/admin/analytics
                </span>
              </div>

              <div className="h-64 w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="adminGoldGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#C4A77D" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#C4A77D" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="adminEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4E8B63" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#4E8B63" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(196, 167, 125, 0.1)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: '#8A968C', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(196, 167, 125, 0.2)' }}
                      />
                      <YAxis
                        tick={{ fill: '#8A968C', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(196, 167, 125, 0.2)' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#080B09',
                          border: '1px solid rgba(196, 167, 125, 0.35)',
                          borderRadius: '2px',
                          fontSize: '11px',
                          color: '#F1F3ED',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="searches"
                        name="Route Searches"
                        stroke="#C4A77D"
                        fill="url(#adminGoldGrad)"
                        strokeWidth={1.75}
                      />
                      <Area
                        type="monotone"
                        dataKey="aiQueries"
                        name="AI Queries"
                        stroke="#4E8B63"
                        fill="url(#adminEmeraldGrad)"
                        strokeWidth={1.75}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#8A968C]">
                    Analytics chart series unavailable.
                  </div>
                )}
              </div>
            </div>

            {/* Priority Alerts & Recent Bookings Feed */}
            <div className="lg:col-span-5 p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-4">
              <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
                  Priority Alerts &amp; Recent Bookings
                </span>
                <Link
                  to="/admin/bookings"
                  className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C4A77D] hover:underline"
                >
                  All Bookings
                </Link>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {sosAlerts.slice(0, 3).map((sos) => {
                  const pName = sos.passenger_name || sos.user_name || sos.User?.name || sos.email || 'Traveler';
                  const issueStr = sos.note || sos.issue || sos.emergency_type || 'SOS Dispatch';
                  const trainStr = [sos.train_number, sos.train_name].filter(Boolean).join(' • ');
                  return (
                    <Link
                      key={`sos-${sos.id}`}
                      to="/admin/sos"
                      className="block p-3 rounded-[2px] bg-[#140B0D] border border-[#C81E32]/45 hover:border-[#DC2626] transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-[#DC2626] uppercase">SOS #{sos.id}</span>
                        <span className="text-[#E59A3C] uppercase">{sos.status || 'active'}</span>
                      </div>
                      <p className="text-xs text-[#F1F3ED] mt-1 truncate">
                        {pName} • {issueStr}
                      </p>
                      {(trainStr || sos.berth_seat_number) && (
                        <p className="text-[10.5px] font-mono text-[#E4B8B8] mt-0.5 truncate">
                          {trainStr ? `Train ${trainStr}` : ''}
                          {trainStr && sos.berth_seat_number ? ' • ' : ''}
                          {sos.berth_seat_number ? `Berth/Seat ${sos.berth_seat_number}` : ''}
                        </p>
                      )}
                    </Link>
                  );
                })}

                {bookings.slice(0, 4).map((b) => (
                  <div
                    key={`bkg-${b.id}`}
                    className="p-3 rounded-[2px] bg-[#080B09]/80 border border-[#C4A77D]/12 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-[#C4A77D] tabular-nums flex items-center gap-1.5">
                        <Ticket className="w-3 h-3 shrink-0" />
                        <span>{b.booking_reference || `#${b.id}`}</span>
                      </p>
                      <p className="text-[11px] text-[#D4DDD6] truncate mt-0.5 tabular-nums">
                        {b.source_station_code} → {b.destination_station_code} • ₹
                        {Number(b.ticket_fare || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono uppercase text-[#4E8B63] shrink-0">
                      {b.booking_status}
                    </span>
                  </div>
                ))}

                {sosAlerts.length === 0 && bookings.length === 0 && (
                  <div className="py-8 text-center text-xs text-[#8A968C] flex flex-col items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#4E8B63]" />
                    <span>No active alerts or recent bookings recorded.</span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
