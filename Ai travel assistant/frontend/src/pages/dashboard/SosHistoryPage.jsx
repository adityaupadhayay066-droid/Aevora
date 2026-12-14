import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Train,
} from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import {
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';
import { useSOS } from '../../context/SOSContext';

function formatTimestamp(ts) {
  if (!ts) return 'Timestamp unavailable';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'Timestamp unavailable';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SosHistoryPage({ embedded = false }) {
  const { openSOS } = useSOS();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resolvingId, setResolvingId] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getSosHistory();
      setAlerts(Array.isArray(res?.alerts) ? res.alerts : Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load your SOS history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleStandDown = async (alert) => {
    if (!alert?.security_alert_id || resolvingId) return;
    setResolvingId(alert.security_alert_id);
    setError('');
    try {
      await dashboardApi.resolveSecurityAlert(alert.security_alert_id);
      await loadHistory();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not mark SOS alert as resolved.');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <DashboardSectionHeader
          code="20"
          category="Security & Safety"
          title="SOS History"
          subtitle="Track your raised emergency SOS dispatches, reported issues, train & berth details, and resolution status."
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadHistory}
                className="atelier-btn-ghost px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={(e) => openSOS(e.currentTarget)}
                className="px-3.5 py-2 rounded-[2px] bg-[#8B2635] hover:bg-[#a62d3f] text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Raise SOS</span>
              </button>
            </div>
          }
        />
      )}

      {embedded && (
        <div className="flex items-center justify-between gap-2 border-b border-[#C4A77D]/18 pb-2.5">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#E4B8B8] flex items-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
            <span>Your SOS History ({alerts.length})</span>
          </h2>
          <button
            type="button"
            onClick={loadHistory}
            className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C4A77D] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      )}

      {error && <CapabilityNotice mode="error" title="SOS History Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : alerts.length === 0 ? (
        <CapabilityNotice
          mode="empty"
          title="No SOS Requests Raised"
          description="You have not raised any emergency SOS dispatches yet. Your future SOS requests and their resolution status will appear here."
        />
      ) : (
        <div className="space-y-3 text-xs">
          {alerts.map((s) => {
            const isResolved = (s.status || 'active') === 'resolved';
            const emType = s.emergency_type || 'SOS Dispatch';
            const issueText = s.note || s.issue || '';
            const trainDisplay = [s.train_number, s.train_name].filter(Boolean).join(' • ');
            const lat = s.latitude ?? s.details?.latitude;
            const lng = s.longitude ?? s.details?.longitude;

            return (
              <article
                key={s.id}
                className={`p-4 rounded-[2px] border space-y-3 ${
                  isResolved
                    ? 'bg-[#111A14] border-[#C4A77D]/18'
                    : 'bg-[#190D10] border-[#C81E32]/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert
                      className={`w-4 h-4 shrink-0 ${
                        isResolved ? 'text-[#91B39A]' : 'text-[#EF4444]'
                      }`}
                    />
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F1F3ED]">
                      {emType}
                    </span>
                    <span className="font-mono text-[10px] text-[#8E9B90]">
                      AEV-SOS-{s.security_alert_id || s.id}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-[2px] font-mono text-[10px] uppercase ${
                      isResolved
                        ? 'bg-[#0F1D18] text-[#91B39A] border border-[#4E8B63]/40'
                        : 'bg-[#C81E32]/25 text-[#FCA5A5] border border-[#C81E32]/55'
                    }`}
                  >
                    {s.status || 'active'}
                  </span>
                </div>

                {issueText && issueText !== emType && (
                  <p className="text-[#F1F3ED] bg-[#0B100D]/70 border border-white/10 rounded-[2px] px-3 py-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#C4A77D] mr-2">
                      Issue:
                    </span>
                    {issueText}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[10.5px]">
                  <div className="px-2.5 py-1.5 rounded-[2px] bg-[#0B100D]/80 border border-white/10 flex items-center gap-1.5">
                    <Train className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />
                    <span className="text-[#8E9B90]">Train:</span>
                    <span className="text-[#F1F3ED] truncate">{trainDisplay || 'Not specified'}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[2px] bg-[#0B100D]/80 border border-white/10">
                    <span className="text-[#8E9B90]">Berth/Seat: </span>
                    <span className="text-[#F1F3ED]">{s.berth_seat_number || 'Not specified'}</span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-[2px] bg-[#0B100D]/80 border border-white/10 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C4A77D] shrink-0" />
                    <span className="text-[#F1F3ED] truncate">
                      {formatTimestamp(s.created_at || s.timestamp)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
                  <div className="flex items-center gap-3 text-[#B8C4BA]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C4A77D]" />
                      {s.location_name || s.location || 'Location unavailable'}
                    </span>
                    {lat != null && lng != null && (
                      <a
                        href={`https://www.google.com/maps?q=${lat},${lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[10px] text-[#C4A77D] hover:underline"
                      >
                        View GPS Map ↗
                      </a>
                    )}
                  </div>

                  {!isResolved && s.security_alert_id && (
                    <button
                      type="button"
                      onClick={() => handleStandDown(s)}
                      disabled={resolvingId === s.security_alert_id}
                      className="px-3 py-1 rounded-[2px] border border-[#4E8B63]/50 bg-[#0F1D18] font-mono text-[10px] uppercase text-[#91B39A] hover:bg-[#152921] cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        {resolvingId === s.security_alert_id ? 'Resolving...' : 'Stand Down'}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
