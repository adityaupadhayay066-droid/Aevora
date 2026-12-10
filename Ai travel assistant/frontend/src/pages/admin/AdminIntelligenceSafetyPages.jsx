import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  Database,
  Download,
  LifeBuoy,
  Megaphone,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  Workflow,
} from 'lucide-react';
import { adminApi } from '../../services/api/adminApi';
import { AdminSectionHeader } from '../../components/admin/AdminPrimitives';
import {
  CapabilityNotice,
  DashboardLoadingState,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 05 / AI, RAG & ML Operations (/admin/ai-ops)
 */
export function AdminAiOpsPage() {
  const [metrics, setMetrics] = useState(null);
  const [ragStats, setRagStats] = useState(null);
  const [docs, setDocs] = useState([]);
  const [n8n, setN8n] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAiOps = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, rStats, rDocs, nRes] = await Promise.allSettled([
        adminApi.getAiModelMetrics(),
        adminApi.getRagStats(),
        adminApi.getRagDocuments(),
        adminApi.getN8nStatus(),
      ]);
      if (mRes.status === 'fulfilled') setMetrics(mRes.value);
      if (rStats.status === 'fulfilled') setRagStats(rStats.value);
      if (rDocs.status === 'fulfilled') setDocs(rDocs.value?.documents || rDocs.value || []);
      if (nRes.status === 'fulfilled') setN8n(nRes.value);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load AI Ops telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAiOps();
  }, [loadAiOps]);

  const handleRetrain = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await adminApi.retrainMlModels();
      setMsg(res?.message || 'ML retrain queued.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Retrain request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRebuildRag = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await adminApi.rebuildRagIndex();
      setMsg(res?.message || 'RAG vector index rebuilt.');
      loadAiOps();
    } catch (err) {
      setError(err?.response?.data?.message || 'RAG rebuild failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="05"
        category="Intelligence"
        title="AI Studio, RAG & Model Telemetry"
        subtitle="Manage FastAPI PyTorch model training runs, vector RAG knowledge documents, and n8n automation webhooks."
        actions={
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={handleRetrain} className="atelier-btn-brass px-4 py-2 text-xs cursor-pointer">
              Trigger ML Retrain
            </button>
            <button type="button" disabled={busy} onClick={handleRebuildRag} className="atelier-btn-ghost px-4 py-2 text-xs cursor-pointer">
              Rebuild RAG Index
            </button>
          </div>
        }
      />

      {error && <CapabilityNotice mode="error" title="AI Ops Notice" description={error} />}
      {msg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {msg}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-2 font-mono">
            <h3 className="uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              ML Pipeline Metrics
            </h3>
            <pre className="text-[11px] text-[#A6B1A7] whitespace-pre-wrap">{JSON.stringify(metrics, null, 2)}</pre>
          </div>

          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-2 font-mono">
            <h3 className="uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              RAG Corpus ({docs.length} docs)
            </h3>
            <pre className="text-[11px] text-[#A6B1A7] whitespace-pre-wrap">{JSON.stringify(ragStats, null, 2)}</pre>
            <div className="space-y-1 max-h-48 overflow-y-auto pt-2 border-t border-white/10">
              {docs.map((d, i) => (
                <p key={d.id || i} className="text-[#F1F3ED] truncate">{d.filename || d.title || d.source}</p>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3 font-mono">
            <h3 className="uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <Workflow className="w-3.5 h-3.5" />
              n8n Webhook Status
            </h3>
            <pre className="text-[11px] text-[#A6B1A7] whitespace-pre-wrap">{JSON.stringify(n8n, null, 2)}</pre>
            <button
              type="button"
              onClick={async () => {
                const res = await adminApi.testN8nWebhook('all');
                setMsg(res?.message || 'Webhook test dispatched.');
              }}
              className="atelier-btn-ghost w-full py-2 cursor-pointer"
            >
              Test n8n Integration
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 06 / Emergency SOS Command Center (/admin/sos)
 */
export function AdminSosPage() {
  const [sosAlerts, setSosAlerts] = useState([]);
  const [secAlerts, setSecAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sosRes, secRes] = await Promise.allSettled([
        adminApi.getSosAlerts(),
        adminApi.getSecurityAlerts(),
      ]);
      if (sosRes.status === 'fulfilled') setSosAlerts(Array.isArray(sosRes.value) ? sosRes.value : sosRes.value?.alerts || []);
      if (secRes.status === 'fulfilled') setSecAlerts(secRes.value?.alerts || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load SOS dispatch queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="06"
        category="Emergency Response"
        title="Emergency SOS Command Center"
        subtitle="Monitor live traveler distress dispatches, GPS coordinates, and resolve active security alerts."
        actions={
          <button type="button" onClick={loadAlerts} className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Queue</span>
          </button>
        }
      />

      {error && <CapabilityNotice mode="error" title="Dispatch Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="space-y-3">
            <h3 className="font-mono uppercase text-[10.5px] text-[#E4B8B8] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#DC2626]" />
              Live SOS Signals ({sosAlerts.length})
            </h3>
            {sosAlerts.length === 0 ? (
              <p className="text-[#8A968C]">No SOS signals logged.</p>
            ) : (
              sosAlerts.map((s) => {
                const emType = s.emergency_type || s.details?.emergency_type || 'SOS Signal';
                const locName = s.location_name || s.details?.location_name || s.location || 'Location unavailable';
                const lat = s.latitude ?? s.details?.latitude;
                const lng = s.longitude ?? s.details?.longitude;
                return (
                  <div key={s.id} className="p-4 rounded-[2px] bg-[#140B0D] border border-[#C81E32]/40 space-y-1">
                    <div className="flex justify-between gap-2 font-mono text-[#E4B8B8]">
                      <span>{emType}</span>
                      <span>{s.status || 'Active'}</span>
                    </div>
                    <p className="text-white">{locName}</p>
                    {lat != null && lng != null && (
                      <p className="font-mono text-[10.5px] text-[#C4A77D]">GPS: {lat}, {lng}</p>
                    )}
                    {s.security_alert_id && s.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.resolveSecurityAlert(s.security_alert_id);
                            loadAlerts();
                          } catch (err) {
                            setError(err?.response?.data?.message || 'Unable to resolve SOS alert.');
                          }
                        }}
                        className="mt-1 text-[10.5px] font-mono text-[#91B39A] hover:underline cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-3">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
              Security Alerts ({secAlerts.length})
            </h3>
            {secAlerts.map((a) => (
              <div key={a.id} className="p-4 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 flex items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium">{a.alert_type}</p>
                  <p className="font-mono text-[#8A968C]">{a.ip_address || '—'} &bull; {a.location || 'Portal'}</p>
                </div>
                {!a.resolved ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminApi.resolveSecurityAlert(a.id);
                      loadAlerts();
                    }}
                    className="atelier-btn-brass px-3 py-1.5 cursor-pointer"
                  >
                    Resolve
                  </button>
                ) : (
                  <span className="font-mono text-[#91B39A]">Resolved</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 07 / Security, Audit Logs, Sessions & Anti-Scraping (/admin/security)
 */
export function AdminSecurityPage() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [antiScrape, setAntiScrape] = useState(null);
  const [secSettings, setSecSettings] = useState(null);
  const [unblockIp, setUnblockIp] = useState('');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadSecurity = useCallback(async (q = search) => {
    setLoading(true);
    setError('');
    try {
      const [aRes, sRes, asRes, setRes] = await Promise.allSettled([
        adminApi.getAuditLogs({ page: 1, limit: 25, search: q }),
        adminApi.getSessions(),
        adminApi.getAntiScrapingStats(),
        adminApi.getAdminSecuritySettings(),
      ]);
      if (aRes.status === 'fulfilled') setAuditLogs(aRes.value?.logs || []);
      if (sRes.status === 'fulfilled') setSessions(sRes.value?.sessions || []);
      if (asRes.status === 'fulfilled') setAntiScrape(asRes.value);
      if (setRes.status === 'fulfilled') setSecSettings(setRes.value?.settings || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load security module.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadSecurity();
  }, []);

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="07"
        category="Security & Compliance"
        title="Audit Trail, Sessions & Defense"
        subtitle="Inspect immutable administrator actions, terminate live tokens, manage anti-scraping blocks, and tune global password policy."
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}
      {msg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {msg}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadSecurity(search);
              }}
              className="flex gap-2"
            >
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search admin audit action or IP..." className="atelier-input flex-1 h-9 px-3" />
              <button type="submit" className="atelier-btn-brass px-4 h-9 cursor-pointer">Filter</button>
            </form>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {auditLogs.map((l) => (
                <div key={l.id} className="p-3.5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/14 flex justify-between gap-2">
                  <div>
                    <p className="font-mono text-[#C4A77D]">{l.action}</p>
                    <p className="text-[#8A968C]">Target: {l.target_id || 'System'} &bull; {l.ip_address}</p>
                  </div>
                  <span className="font-mono text-[10px] text-[#8A968C]">
                    {l.created_at ? new Date(l.created_at).toLocaleString() : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {secSettings && (
              <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
                <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Global Password Policy
                </h3>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Enforce Strong Passwords</span>
                  <input
                    type="checkbox"
                    checked={Boolean(secSettings.enforce_strong_password)}
                    onChange={async (e) => {
                      setError('');
                      try {
                        const res = await adminApi.updateAdminSecuritySettings({
                          enforce_strong_password: e.target.checked,
                        });
                        setSecSettings(res.settings);
                        setMsg('Password policy saved.');
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Failed to update security settings.');
                      }
                    }}
                    className="accent-[#C4A77D]"
                  />
                </label>
                <p className="font-mono text-[#8A968C]">Min Length: {secSettings.min_password_length} chars</p>
              </div>
            )}

            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">Anti-Scraping Shield</h3>
              <p className="font-mono text-[#8A968C]">Blocked IPs: {(antiScrape?.blacklistedIps || antiScrape?.blockedIps || []).length}</p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!unblockIp.trim()) return;
                  setError('');
                  try {
                    const res = await adminApi.unblockScrapingIp(unblockIp.trim());
                    setMsg(res?.message || 'IP unblock executed.');
                    setUnblockIp('');
                    loadSecurity();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Failed to unblock IP.');
                  }
                }}
                className="flex gap-2"
              >
                <input value={unblockIp} onChange={(e) => setUnblockIp(e.target.value)} placeholder="IP to unblock..." className="atelier-input flex-1 min-w-0 h-9 px-3 font-mono" />
                <button type="submit" className="atelier-btn-brass px-3 h-9 cursor-pointer shrink-0">Unblock</button>
              </form>
            </div>

            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-2 max-h-64 overflow-y-auto aveora-scroll">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">Active Sessions ({sessions.length})</h3>
              {sessions.map((s) => (
                <div key={s.session_id} className="p-2.5 rounded bg-[#080B09] flex justify-between items-center gap-2">
                  <span className="truncate min-w-0">{s.User?.email || `User #${s.user_id}`} ({s.ip_address})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminApi.revokeSession(s.session_id);
                        loadSecurity();
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Failed to revoke session.');
                      }
                    }}
                    className="text-[#E4B8B8] cursor-pointer shrink-0"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 08 / Concierge Support Queue & System Announcements (/admin/support)
 */
export function AdminSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [replyMsg, setReplyMsg] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, aRes] = await Promise.allSettled([
        adminApi.getTickets(),
        adminApi.getAnnouncements(),
      ]);
      if (tRes.status === 'fulfilled') setTickets(tRes.value?.tickets || []);
      if (aRes.status === 'fulfilled') setAnnouncements(aRes.value?.announcements || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load support desk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const inspectTicket = async (id) => {
    try {
      const res = await adminApi.getTicketDetails(id);
      setSelected(res?.ticket || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load ticket thread.');
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selected?.id || !replyMsg.trim()) return;
    try {
      await adminApi.replyToTicket(selected.id, { message: replyMsg.trim(), status: 'In Progress' });
      setReplyMsg('');
      inspectTicket(selected.id);
      loadAll();
    } catch (err) {
      setError(err?.response?.data?.message || 'Reply failed.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="08"
        category="Concierge Desk"
        title="Support Queue & System Bulletins"
        subtitle="Respond to traveler support inquiries, adjust ticket statuses, and broadcast official notifications."
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-5 space-y-2.5">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <LifeBuoy className="w-3.5 h-3.5" />
              Tickets ({tickets.length})
            </h3>
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => inspectTicket(t.id)}
                className={`w-full text-left p-4 rounded-[2px] border cursor-pointer ${
                  selected?.id === t.id ? 'bg-[#142219] border-[#C4A77D]' : 'bg-[#0F1612] border-[#C4A77D]/16'
                }`}
              >
                <div className="flex justify-between font-mono text-[10px] text-[#C4A77D]">
                  <span>#{t.id} &bull; {t.User?.email || 'Traveler'}</span>
                  <span>{t.status}</span>
                </div>
                <p className="text-white font-medium mt-1">{t.subject}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-4">
              {!selected ? (
                <p className="text-[#8A968C]">Select a ticket to reply or update status.</p>
              ) : (
                <>
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <div>
                      <h4 className="font-atelier text-xl text-white">{selected.subject}</h4>
                      <span className="font-mono text-[10px] text-[#8A968C]">{selected.category}</span>
                    </div>
                    <select
                      value={selected.status}
                      onChange={async (e) => {
                        setError('');
                        try {
                          await adminApi.updateTicketStatus(selected.id, { status: e.target.value });
                          inspectTicket(selected.id);
                          loadAll();
                        } catch (err) {
                          setError(err?.response?.data?.message || 'Unable to update ticket status.');
                        }
                      }}
                      className="atelier-input h-8 px-2 font-mono text-[11px]"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>

                  {Array.isArray(selected.SupportAttachments) && selected.SupportAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selected.SupportAttachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={async () => {
                            try {
                              const blob = await adminApi.downloadTicketAttachment(att.id);
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = att.file_name || `att-${att.id}`;
                              a.click();
                              URL.revokeObjectURL(url);
                            } catch (err) {
                              setError(err?.response?.data?.message || 'Unable to download attachment.');
                            }
                          }}
                          className="atelier-btn-ghost px-3 py-1 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>{att.file_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {(selected.SupportMessages || []).map((m) => (
                      <div key={m.id} className="p-3 rounded bg-[#080B09] border border-white/10">
                        <span className="font-mono text-[10px] text-[#C4A77D]">{m.sender_type}</span>
                        <p className="text-[#F1F3ED] mt-0.5">{m.message}</p>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleReply} className="flex gap-2">
                    <input value={replyMsg} onChange={(e) => setReplyMsg(e.target.value)} placeholder="Send administrator response..." className="atelier-input flex-1 min-w-0 h-10 px-3" />
                    <button type="submit" className="atelier-btn-brass px-4 h-10 inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </form>
                </>
              )}
            </div>

            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5" />
                System Announcements ({announcements.length})
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  try {
                    await adminApi.createAnnouncement({ title: annTitle, message: annMessage });
                    setAnnTitle('');
                    setAnnMessage('');
                    loadAll();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Failed to publish announcement.');
                  }
                }}
                className="flex flex-wrap gap-2"
              >
                <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required placeholder="Title" className="atelier-input w-full sm:w-40 h-9 px-3" />
                <input value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} required placeholder="Announcement text..." className="atelier-input flex-1 min-w-[180px] h-9 px-3" />
                <button type="submit" className="atelier-btn-brass px-4 h-9 cursor-pointer shrink-0">Broadcast</button>
              </form>
              <div className="space-y-2">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-3 rounded bg-[#080B09] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-white font-medium">{ann.title}</p>
                      <p className="text-[#8A968C] break-words">{ann.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.toggleAnnouncement(ann.id);
                            loadAll();
                          } catch (err) {
                            setError(err?.response?.data?.message || 'Failed to toggle announcement.');
                          }
                        }}
                        className="font-mono text-[10px] text-[#C4A77D] cursor-pointer"
                      >
                        {ann.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminApi.deleteAnnouncement(ann.id);
                            loadAll();
                          } catch (err) {
                            setError(err?.response?.data?.message || 'Failed to delete announcement.');
                          }
                        }}
                        className="text-[#E4B8B8] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
