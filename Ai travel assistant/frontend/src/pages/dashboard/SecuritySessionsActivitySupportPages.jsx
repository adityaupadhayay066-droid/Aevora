import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Download,
  Fingerprint,
  KeyRound,
  LifeBuoy,
  MonitorSmartphone,
  Paperclip,
  Send,
  Shield,
  Trash2,
} from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import { startPasskeyRegistration } from '../../utils/webauthn';
import {
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 15 / Security Settings, 2FA, Backup Codes, Passkeys & Password (/dashboard/security)
 */
export function DashboardSecurityPage() {
  const [secState, setSecState] = useState(null);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactRelation, setNewContactRelation] = useState('Family');
  const [backupCodes, setBackupCodes] = useState([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getSecuritySettings();
      setSecState(res);
      setRecoveryEmail(res?.settings?.recovery_email || '');
      setRecoveryPhone(res?.settings?.recovery_phone || '');

      let dbContacts = Array.isArray(res?.settings?.emergency_contacts)
        ? res.settings.emergency_contacts
        : [];

      // Safe one-time migration of legacy browser `aveora_sos_contacts` into MySQL UserSecurity
      try {
        const rawLegacy = localStorage.getItem('aveora_sos_contacts');
        if (rawLegacy) {
          const parsed = JSON.parse(rawLegacy);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const existingPhones = new Set(dbContacts.map((c) => String(c?.phone || '').trim()));
            const toMigrate = parsed
              .map((item) => {
                if (typeof item === 'string') {
                  return { name: 'Emergency Contact', phone: item.trim(), relation: 'Trusted Contact' };
                }
                const phone = String(item?.phone || item?.number || '').trim();
                return phone
                  ? { name: item?.name || 'Emergency Contact', phone, relation: item?.relation || 'Trusted Contact' }
                  : null;
              })
              .filter((c) => c && !existingPhones.has(c.phone));

            if (toMigrate.length > 0) {
              const merged = [...dbContacts, ...toMigrate].slice(0, 5);
              const syncRes = await dashboardApi.updateRecoveryOptions({
                emergency_contacts: merged,
              });
              dbContacts = Array.isArray(syncRes?.settings?.emergency_contacts)
                ? syncRes.settings.emergency_contacts
                : merged;
            }
          }
          // Only remove legacy localStorage key once verified with backend
          localStorage.removeItem('aveora_sos_contacts');
        }
      } catch {
        // Leave legacy localStorage intact if backend sync fails
      }

      setEmergencyContacts(dbContacts);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to fetch security settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleToggle2FA = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await dashboardApi.toggle2FA();
      setMsg(res?.message || '2FA status updated.');
      await loadSettings();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to toggle 2FA.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateBackupCodes = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await dashboardApi.generateBackupCodes();
      setBackupCodes(res?.backup_codes || res?.codes || []);
      setMsg('New single-use backup recovery codes generated. Store them safely.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to generate backup codes.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterPasskey = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const chal = await dashboardApi.getPasskeyRegisterChallenge();
      const { challengeToken, ...options } = chal;
      const attestation = await startPasskeyRegistration(options);
      const verify = await dashboardApi.verifyPasskeyRegister({
        challengeToken,
        response: attestation,
      });
      setMsg(verify?.message || 'Passkey registered!');
      await loadSettings();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Passkey registration cancelled or unsupported.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await dashboardApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setMsg(res?.message || 'Password updated successfully.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="15"
        category="Security & Safety"
        title="Security & Authentication Controls"
        subtitle="Manage two-factor email OTP, recovery contacts, WebAuthn passkeys, backup codes, and password credentials."
      />

      {error && <CapabilityNotice mode="error" title="Security Error" description={error} />}
      {msg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {msg}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="space-y-5">
          {/* Score & 2FA / Passkey Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono uppercase text-[#C4A77D] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Security Score: {secState?.score ?? 30}/100
                </span>
                <span className="font-mono text-[#91B39A]">
                  2FA {secState?.settings?.two_factor_enabled ? 'ENABLED' : 'DISABLED'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={handleToggle2FA} className="atelier-btn-brass px-4 py-2 cursor-pointer">
                  {secState?.settings?.two_factor_enabled ? 'Disable 2FA' : 'Enable Email 2FA'}
                </button>
                <button type="button" disabled={busy} onClick={handleGenerateBackupCodes} className="atelier-btn-ghost px-4 py-2 cursor-pointer">
                  Generate Backup Codes
                </button>
              </div>
            </div>

            <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono uppercase text-[#C4A77D] flex items-center gap-1.5">
                  <Fingerprint className="w-3.5 h-3.5" />
                  WebAuthn Passkeys
                </span>
                <span className="font-mono text-[#91B39A]">
                  {secState?.settings?.passkey_enabled ? 'ACTIVE' : 'NOT CONFIGURED'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={handleRegisterPasskey} className="atelier-btn-brass px-4 py-2 cursor-pointer">
                  + Register Biometric Passkey
                </button>
                {secState?.settings?.passkey_enabled && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await dashboardApi.removePasskeys();
                      loadSettings();
                    }}
                    className="atelier-btn-ghost px-3 py-2 text-[#E4B8B8] cursor-pointer"
                  >
                    Revoke Passkeys
                  </button>
                )}
              </div>
            </div>
          </div>

          {backupCodes.length > 0 && (
            <div className="p-4 rounded-[2px] bg-[#142219] border border-[#C4A77D]/35 space-y-2 text-xs">
              <p className="font-mono uppercase text-[#C4A77D]">Single-Use Backup Codes</p>
              <div className="flex flex-wrap gap-2">
                {backupCodes.map((c) => (
                  <span key={c} className="px-2.5 py-1 rounded bg-[#0B100D] border border-white/10 font-mono text-white">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Recovery & Change Password Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  const res = await dashboardApi.updateRecoveryOptions({
                    recovery_email: recoveryEmail,
                    recovery_phone: recoveryPhone,
                    emergency_contacts: emergencyContacts,
                  });
                  setMsg(res?.message || 'Recovery & SOS contacts saved.');
                  loadSettings();
                } catch (err) {
                  setError(err?.response?.data?.message || 'Recovery save failed.');
                } finally {
                  setBusy(false);
                }
              }}
              className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-3"
            >
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
                Recovery &amp; Emergency SOS Contacts (MySQL)
              </h3>
              <input
                type="email"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="Backup recovery email"
                className="atelier-input w-full h-10 px-3"
              />
              <input
                type="tel"
                value={recoveryPhone}
                onChange={(e) => setRecoveryPhone(e.target.value)}
                placeholder="Primary SOS / recovery phone (+91...)"
                className="atelier-input w-full h-10 px-3"
              />

              <div className="pt-2 border-t border-white/10 space-y-2">
                <p className="text-[10px] font-mono uppercase text-[#8E9B90]">
                  Saved Emergency Contacts ({emergencyContacts.length}/5)
                </p>
                {emergencyContacts.length > 0 && (
                  <div className="space-y-1.5">
                    {emergencyContacts.map((c, idx) => (
                      <div
                        key={`${c.phone}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-[2px] bg-[#0B100D] border border-white/10"
                      >
                        <span className="text-[#F1F3ED] truncate">
                          {c.name} ({c.relation}) &bull; <span className="font-mono text-[#C4A77D]">{c.phone}</span>
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = emergencyContacts.filter((_, i) => i !== idx);
                            setEmergencyContacts(next);
                            await dashboardApi.updateRecoveryOptions({ emergency_contacts: next });
                          }}
                          className="text-red-300 hover:underline text-[10.5px] font-mono shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                    placeholder="Contact name"
                    className="atelier-input h-9 px-2.5"
                  />
                  <input
                    type="tel"
                    value={newContactPhone}
                    onChange={(e) => setNewContactPhone(e.target.value)}
                    placeholder="Phone (+91...)"
                    className="atelier-input h-9 px-2.5"
                  />
                  <button
                    type="button"
                    disabled={busy || !newContactPhone.trim()}
                    onClick={async () => {
                      const next = [
                        ...emergencyContacts,
                        {
                          name: newContactName.trim() || 'Emergency Contact',
                          phone: newContactPhone.trim(),
                          relation: newContactRelation,
                        },
                      ].slice(0, 5);
                      setBusy(true);
                      try {
                        await dashboardApi.updateRecoveryOptions({ emergency_contacts: next });
                        setEmergencyContacts(next);
                        setNewContactName('');
                        setNewContactPhone('');
                        setMsg('Emergency SOS contact saved to MySQL.');
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Unable to save SOS contact.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="atelier-btn-brass h-9 px-3 text-[10.5px] cursor-pointer disabled:opacity-50"
                  >
                    + Add Contact
                  </button>
                </div>
              </div>

              <button type="submit" disabled={busy} className="atelier-btn-ghost px-4 py-2 cursor-pointer">
                Save Recovery Contacts
              </button>
            </form>

            <form
              onSubmit={handlePasswordChange}
              className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-3"
            >
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                Change Account Password
              </h3>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="atelier-input w-full h-10 px-3"
              />
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (must include a special character)"
                className="atelier-input w-full h-10 px-3"
              />
              <button type="submit" disabled={busy} className="atelier-btn-brass px-4 py-2 cursor-pointer">
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 16 / Active Sessions & Trusted Devices (/dashboard/sessions)
 */
export function DashboardSessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [trustedDevices, setTrustedDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, dRes] = await Promise.allSettled([
        dashboardApi.getActiveSessions(),
        dashboardApi.getTrustedDevices(),
      ]);
      if (sRes.status === 'fulfilled') setSessions(Array.isArray(sRes.value) ? sRes.value : sRes.value?.sessions || []);
      if (dRes.status === 'fulfilled') setTrustedDevices(Array.isArray(dRes.value) ? dRes.value : dRes.value?.devices || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load active sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="16"
        category="Security & Safety"
        title="Active Devices & Sessions"
        subtitle="Inspect active browser logins, revoke individual session tokens, or manage 30-day trusted devices."
        actions={
          <button
            type="button"
            onClick={async () => {
              await dashboardApi.revokeOtherSessions();
              loadSessions();
            }}
            className="px-4 py-2 rounded-[2px] border border-[#8B2635]/60 text-[#E4B8B8] text-xs font-mono cursor-pointer"
          >
            Sign Out Other Devices
          </button>
        }
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="space-y-6 text-xs">
          <div className="space-y-2.5">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
              Active Sessions ({sessions.length})
            </h3>
            {sessions.map((s) => (
              <div
                key={s.session_id || s.id}
                className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-medium text-white flex items-center gap-2">
                    <MonitorSmartphone className="w-4 h-4 text-[#C4A77D]" />
                    <span>{s.device_name || s.device_type || 'Browser Session'} ({s.browser || s.os || 'Web'})</span>
                  </p>
                  <p className="font-mono text-[#8E9B90]">
                    IP: {s.ip_address || '—'} &bull; Location: {s.location || 'Verified'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.device_id && (
                    <button
                      type="button"
                      onClick={async () => {
                        await dashboardApi.markDeviceTrusted(s.device_id);
                        loadSessions();
                      }}
                      className="atelier-btn-ghost px-3 py-1.5 text-[11px] cursor-pointer"
                    >
                      Trust Device
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await dashboardApi.revokeSession(s.session_id || s.id);
                      loadSessions();
                    }}
                    className="p-2 text-[#E4B8B8] hover:bg-[#8B2635]/20 rounded-[2px] cursor-pointer"
                    aria-label="Revoke session"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {trustedDevices.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
                Trusted Device Identifiers ({trustedDevices.length})
              </h3>
              {trustedDevices.map((dev, idx) => {
                const devId = typeof dev === 'string' ? dev : dev.device_id || dev.id;
                return (
                  <div
                    key={devId || idx}
                    className="p-3.5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/14 flex items-center justify-between"
                  >
                    <span className="font-mono text-[#F1F3ED]">{devId}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await dashboardApi.removeTrustedDevice(devId);
                        loadSessions();
                      }}
                      className="text-[#E4B8B8] font-mono text-[11px] hover:underline cursor-pointer"
                    >
                      Untrust
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 17 / Activity & Login Audit (/dashboard/activity)
 */
export function DashboardActivityPage() {
  const [logs, setLogs] = useState([]);
  const [logins, setLogins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([
      dashboardApi.getActivityLogs({ limit: 30, offset: 0 }),
      dashboardApi.getLoginHistory(),
    ])
      .then(([aRes, lRes]) => {
        if (cancelled) return;
        if (aRes.status === 'fulfilled') {
          setLogs(Array.isArray(aRes.value) ? aRes.value : aRes.value?.logs || aRes.value?.activity || []);
        }
        if (lRes.status === 'fulfilled') setLogins(Array.isArray(lRes.value) ? lRes.value : lRes.value?.history || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Failed to load logs.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="17"
        category="Security & Safety"
        title="Activity & Login History"
        subtitle="Chronological security audit trail recorded by the Express session middleware."
      />
      {error && <CapabilityNotice mode="error" title="Error" description={error} />}
      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-3">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              Account Events ({logs.length})
            </h3>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {logs.map((l, i) => (
                <div key={l.id || i} className="p-2.5 rounded-[2px] bg-[#0B100D] border border-white/5 flex justify-between gap-2">
                  <span className="font-mono text-[#F1F3ED]">{l.event_type || l.action}</span>
                  <span className="font-mono text-[#8E9B90]">
                    {l.created_at ? new Date(l.created_at).toLocaleString() : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-3">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
              Recent Sign-Ins ({logins.length})
            </h3>
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {logins.map((h, i) => (
                <div key={h.id || i} className="p-2.5 rounded-[2px] bg-[#0B100D] border border-white/5 space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-[#F1F3ED]">{h.device_info || h.browser || 'Verified Session'}</span>
                    <span className="font-mono text-[#91B39A]">{h.ip_address || '—'}</span>
                  </div>
                  <p className="font-mono text-[10px] text-[#8E9B90]">
                    {h.location || 'India'} &bull; {h.login_time ? new Date(h.login_time).toLocaleString() : ''}
                  </p>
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
 * 18 / Help & Support Desk (/dashboard/support)
 */
export function DashboardSupportPage() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Booking Issue');
  const [priority, setPriority] = useState('Medium');
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [supportConsent, setSupportConsent] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getSupportTickets();
      setTickets(res?.tickets || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load support tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleOpenTicket = async (id) => {
    try {
      const res = await dashboardApi.getTicketDetails(id);
      setSelected(res?.ticket || null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load ticket thread.');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    if (!supportConsent) {
      setError('Please consent to the Privacy Policy before submitting a support ticket.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('subject', subject.trim());
      fd.append('category', category);
      fd.append('priority', priority);
      fd.append('message', message.trim());
      for (const f of files) {
        fd.append('attachments', f);
      }
      await dashboardApi.createSupportTicket(fd);
      setSubject('');
      setMessage('');
      setFiles([]);
      setSupportConsent(false);
      await loadTickets();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to submit support ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selected?.id || !replyText.trim()) return;
    try {
      await dashboardApi.replyToTicket(selected.id, replyText.trim());
      setReplyText('');
      handleOpenTicket(selected.id);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to send reply.');
    }
  };

  const downloadAttachment = async (att) => {
    try {
      const blob = await dashboardApi.downloadSupportAttachment(att.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.file_name || `attachment-${att.id}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to download attachment.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="18"
        category="Security & Safety"
        title="Concierge & Support Tickets"
        subtitle="Raise authenticated support inquiries with encrypted file attachments and real-time replies."
      />

      {error && <CapabilityNotice mode="error" title="Support Desk Error" description={error} />}

      <form
        onSubmit={handleCreate}
        className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-3 text-xs"
      >
        <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">Open New Support Case</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            aria-label="Support ticket subject"
            placeholder="Ticket subject..."
            className="atelier-input h-10 px-3 sm:col-span-1"
          />
          <select aria-label="Support ticket category" value={category} onChange={(e) => setCategory(e.target.value)} className="atelier-input h-10 px-3">
            <option value="Booking Issue">Booking Issue</option>
            <option value="Payment & Refund">Payment &amp; Refund</option>
            <option value="Hotel Stay">Hotel Stay</option>
            <option value="Account Security">Account Security</option>
          </select>
          <select aria-label="Support ticket priority" value={priority} onChange={(e) => setPriority(e.target.value)} className="atelier-input h-10 px-3">
            <option value="Low">Low Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="High">High Priority</option>
          </select>
        </div>
        <textarea
          rows={3}
          required
          aria-label="Support ticket message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your issue or PNR/booking reference..."
          className="atelier-input w-full p-3"
        />
        <label className="flex items-start gap-2 text-[11.5px] text-[#B8BEC7] cursor-pointer select-none">
          <input
            type="checkbox"
            required
            checked={supportConsent}
            onChange={(e) => setSupportConsent(e.target.checked)}
            className="mt-0.5 w-3.5 h-3.5 accent-[#C4A77D] cursor-pointer shrink-0"
          />
          <span>
            I agree to the Privacy Policy and consent to processing my support details and attachments.
          </span>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="atelier-btn-ghost px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer">
            <Paperclip className="w-3.5 h-3.5" />
            <span>
              {files.length > 0 ? `${files.length} file(s) attached` : 'Attach Receipt/Screenshot (Max 3)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*,.pdf"
              onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
              className="hidden"
            />
          </label>
          <button type="submit" disabled={busy} className="atelier-btn-brass px-5 py-2.5 cursor-pointer">
            {busy ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      </form>

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-5 space-y-2.5">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleOpenTicket(t.id)}
                className={`w-full text-left p-4 rounded-[2px] border cursor-pointer transition-colors ${
                  selected?.id === t.id
                    ? 'bg-[#142219] border-[#C4A77D]'
                    : 'bg-[#111A14] border-[#C4A77D]/16 hover:border-[#C4A77D]/45'
                }`}
              >
                <div className="flex justify-between font-mono text-[10px] text-[#C4A77D] mb-1">
                  <span>#{t.id} &bull; {t.category}</span>
                  <span>{t.status}</span>
                </div>
                <p className="text-sm font-medium text-[#F1F3ED]">{t.subject}</p>
              </button>
            ))}
            {tickets.length === 0 && (
              <p className="text-[#8E9B90]">No support tickets created yet.</p>
            )}
          </div>

          <div className="lg:col-span-7 p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16">
            {!selected ? (
              <div className="py-12 text-center text-[#8E9B90] space-y-2">
                <LifeBuoy className="w-6 h-6 text-[#C4A77D] mx-auto" />
                <p>Select a support ticket on the left to inspect conversation messages and attachments.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-[#C4A77D]/16 pb-3 flex justify-between items-center">
                  <div>
                    <h4 className="font-atelier text-xl text-white">{selected.subject}</h4>
                    <span className="font-mono text-[10px] text-[#91B39A]">{selected.status}</span>
                  </div>
                </div>

                {Array.isArray(selected.SupportAttachments) && selected.SupportAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selected.SupportAttachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => downloadAttachment(att)}
                        className="px-3 py-1.5 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/25 text-[11px] font-mono text-[#C4A77D] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{att.file_name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-2.5 max-h-[280px] overflow-y-auto">
                  {(selected.SupportMessages || []).map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-[2px] border ${
                        m.sender_type === 'Admin'
                          ? 'bg-[#142219] border-[#C4A77D]/30'
                          : 'bg-[#0B100D] border-white/10'
                      }`}
                    >
                      <span className="font-mono text-[10px] uppercase text-[#C4A77D] block mb-1">
                        {m.sender_type}
                      </span>
                      <p className="text-[#F1F3ED]">{m.message}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleReply} className="flex gap-2 pt-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="atelier-input flex-1 h-10 px-3"
                  />
                  <button type="submit" className="atelier-btn-brass px-4 h-10 inline-flex items-center gap-1.5 cursor-pointer">
                    <Send className="w-3.5 h-3.5" />
                    <span>Reply</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
