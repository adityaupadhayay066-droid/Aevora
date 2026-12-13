import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { adminApi } from '../../services/api/adminApi';
import {
  AdminCardTicks,
  AdminSectionHeader,
  useAdminChoreography,
} from '../../components/admin/AdminPrimitives';
import {
  CapabilityNotice,
  DashboardLoadingState,
} from '../../components/dashboard/DashboardPrimitives';

const PLAN_OPTIONS = ['free', 'starter', 'pro', 'enterprise'];

function formatDateTime(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminDeveloperPage() {
  const scopeRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [keys, setKeys] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [editingKey, setEditingKey] = useState(null);
  const [keyForm, setKeyForm] = useState({ name: '', rate_limit_per_minute: '' });

  const [editingOrg, setEditingOrg] = useState(null);
  const [orgForm, setOrgForm] = useState({
    plan_tier: 'free',
    monthly_quota: '',
    used_quota: '',
    is_active: true,
  });

  const [confirmAction, setConfirmAction] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useAdminChoreography(scopeRef, [loading]);

  const loadDeveloperData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [keysRes, orgsRes] = await Promise.all([
        adminApi.getDeveloperKeys(),
        adminApi.getDeveloperOrganizations(),
      ]);
      setKeys(Array.isArray(keysRes?.keys) ? keysRes.keys : []);
      setOrganizations(Array.isArray(orgsRes?.organizations) ? orgsRes.organizations : []);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to load Developer & B2B governance records.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeveloperData();
  }, [loadDeveloperData]);

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return keys.filter((k) => {
      if (statusFilter === 'active' && k.is_revoked) return false;
      if (statusFilter === 'revoked' && !k.is_revoked) return false;
      if (!q) return true;
      const orgName = k.organization?.name || '';
      const ownerEmail = k.organization?.owner?.email || '';
      const ownerName = k.organization?.owner?.name || '';
      return (
        String(k.name || '').toLowerCase().includes(q) ||
        String(k.masked_key || '').toLowerCase().includes(q) ||
        orgName.toLowerCase().includes(q) ||
        ownerEmail.toLowerCase().includes(q) ||
        ownerName.toLowerCase().includes(q)
      );
    });
  }, [keys, searchQuery, statusFilter]);

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organizations.filter((org) => {
      if (statusFilter === 'active' && !org.is_active) return false;
      if (statusFilter === 'revoked' && org.is_active) return false;
      if (!q) return true;
      const ownerEmail = org.User?.email || '';
      const ownerName = org.User?.name || '';
      return (
        String(org.name || '').toLowerCase().includes(q) ||
        String(org.plan_tier || '').toLowerCase().includes(q) ||
        ownerEmail.toLowerCase().includes(q) ||
        ownerName.toLowerCase().includes(q)
      );
    });
  }, [organizations, searchQuery, statusFilter]);

  const activeKeyCount = keys.filter((k) => !k.is_revoked).length;
  const revokedKeyCount = keys.filter((k) => k.is_revoked).length;
  const activeOrgCount = organizations.filter((o) => o.is_active).length;

  const openKeyEdit = (keyItem) => {
    setEditingKey(keyItem);
    setKeyForm({
      name: keyItem.name || '',
      rate_limit_per_minute: String(keyItem.rate_limit ?? 60),
    });
    setActionError('');
    setActionNotice('');
  };

  const openOrgEdit = (orgItem) => {
    setEditingOrg(orgItem);
    setOrgForm({
      plan_tier: orgItem.plan_tier || 'free',
      monthly_quota: String(orgItem.monthly_quota ?? 100),
      used_quota: String(orgItem.used_quota ?? 0),
      is_active: Boolean(orgItem.is_active),
    });
    setActionError('');
    setActionNotice('');
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setSubmitting(true);
    setActionError('');
    setActionNotice('');
    try {
      if (confirmAction.type === 'toggle-key') {
        const nextRevoked = !confirmAction.item.is_revoked;
        await adminApi.updateDeveloperKey(confirmAction.item.id, {
          is_revoked: nextRevoked,
        });
        setActionNotice(
          `API key "${confirmAction.item.name}" ${nextRevoked ? 'revoked' : 'restored'} successfully.`
        );
      } else if (confirmAction.type === 'save-key') {
        const parsedRate = Number(keyForm.rate_limit_per_minute);
        await adminApi.updateDeveloperKey(editingKey.id, {
          name: keyForm.name.trim(),
          rate_limit_per_minute: Number.isFinite(parsedRate) ? parsedRate : undefined,
        });
        setActionNotice(`API key "${keyForm.name.trim()}" updated successfully.`);
        setEditingKey(null);
      } else if (confirmAction.type === 'toggle-org') {
        const nextActive = !confirmAction.item.is_active;
        await adminApi.updateDeveloperOrganization(confirmAction.item.id, {
          is_active: nextActive,
        });
        setActionNotice(
          `Organization "${confirmAction.item.name}" ${nextActive ? 'activated' : 'suspended'}.`
        );
      } else if (confirmAction.type === 'save-org') {
        await adminApi.updateDeveloperOrganization(editingOrg.id, {
          plan_tier: orgForm.plan_tier,
          monthly_quota: Number(orgForm.monthly_quota),
          used_quota: Number(orgForm.used_quota),
          is_active: Boolean(orgForm.is_active),
        });
        setActionNotice(`Organization "${editingOrg.name}" updated successfully.`);
        setEditingOrg(null);
      }
      setConfirmAction(null);
      await loadDeveloperData();
    } catch (err) {
      setActionError(
        err?.response?.data?.error || err?.message || 'Governance update failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLoadingState
        eyebrow="Developer & B2B Governance"
        title="Loading API Keys & Organizations"
        subtitle="Querying B2B organization quotas and masked developer key registry."
      />
    );
  }

  return (
    <div ref={scopeRef} className="space-y-6">
      <AdminSectionHeader
        eyebrow="08 / Developer & B2B"
        title="Developer & B2B Governance"
        subtitle="Manage partner organizations, monthly API quotas, rate limits, and masked API key lifecycles."
        actions={
          <button
            type="button"
            onClick={loadDeveloperData}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#F5F2EC] transition hover:border-[#C7AD85]/50 hover:bg-[#C7AD85]/10"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#C7AD85]" />
            Refresh Registry
          </button>
        }
      />

      {error ? (
        <CapabilityNotice
          tone="danger"
          title="Unable to load Developer & B2B records"
          message={error}
        />
      ) : null}

      {actionError ? (
        <CapabilityNotice tone="danger" title="Action failed" message={actionError} />
      ) : null}

      {actionNotice ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{actionNotice}</span>
        </div>
      ) : null}

      {/* Summary KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative rounded-2xl border border-white/10 bg-[#11151D] p-5">
          <AdminCardTicks />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E95A2]">
            Organizations
          </p>
          <p className="mt-2 font-serif text-3xl text-[#F5F2EC]">
            {organizations.length}
          </p>
          <p className="mt-1 text-xs text-emerald-400">{activeOrgCount} active</p>
        </div>
        <div className="relative rounded-2xl border border-white/10 bg-[#11151D] p-5">
          <AdminCardTicks />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E95A2]">
            Issued API Keys
          </p>
          <p className="mt-2 font-serif text-3xl text-[#F5F2EC]">{keys.length}</p>
          <p className="mt-1 text-xs text-[#C7AD85]">Masked secrets enforced</p>
        </div>
        <div className="relative rounded-2xl border border-white/10 bg-[#11151D] p-5">
          <AdminCardTicks />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E95A2]">
            Active Keys
          </p>
          <p className="mt-2 font-serif text-3xl text-emerald-300">{activeKeyCount}</p>
          <p className="mt-1 text-xs text-[#8E95A2]">Authorized for gateway</p>
        </div>
        <div className="relative rounded-2xl border border-white/10 bg-[#11151D] p-5">
          <AdminCardTicks />
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#8E95A2]">
            Revoked Keys
          </p>
          <p className="mt-2 font-serif text-3xl text-rose-300">{revokedKeyCount}</p>
          <p className="mt-1 text-xs text-[#8E95A2]">Blocked at API middleware</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#11151D] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E95A2]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by key name, masked prefix, organization, or owner email..."
            className="w-full rounded-xl border border-white/10 bg-[#0A0D12] py-2 pl-10 pr-4 text-xs text-[#F5F2EC] placeholder-[#6B7280] focus:border-[#C7AD85]/60 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          {['all', 'active', 'revoked'].map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setStatusFilter(opt)}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition ${
                statusFilter === opt
                  ? 'border border-[#C7AD85]/60 bg-[#C7AD85]/15 text-[#C7AD85]'
                  : 'border border-white/10 bg-white/[0.03] text-[#9CA3AF] hover:text-[#F5F2EC]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* API Keys Table */}
      <section className="relative rounded-2xl border border-white/10 bg-[#11151D] p-5">
        <AdminCardTicks />
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[#C7AD85]" />
            <h2 className="font-serif text-lg text-[#F5F2EC]">
              API Keys Registry ({filteredKeys.length})
            </h2>
          </div>
          <span className="text-[11px] uppercase tracking-[0.16em] text-[#8E95A2]">
            Plaintext keys are never exposed
          </span>
        </div>

        {filteredKeys.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#0A0D12]/60 p-8 text-center text-xs text-[#8E95A2]">
            No API keys match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.18em] text-[#8E95A2]">
                  <th className="pb-3 pr-4">Key Name</th>
                  <th className="pb-3 pr-4">Masked Key</th>
                  <th className="pb-3 pr-4">Organization & Owner</th>
                  <th className="pb-3 pr-4">Rate Limit</th>
                  <th className="pb-3 pr-4">Last Used</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredKeys.map((keyItem) => (
                  <tr key={keyItem.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 pr-4 font-medium text-[#F5F2EC]">
                      {keyItem.name || 'Unnamed Key'}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-[11px] text-[#C7AD85]">
                      {keyItem.masked_key || `${keyItem.key_prefix || 'av_'}••••`}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="text-[#F5F2EC]">
                        {keyItem.organization?.name || '—'}
                      </p>
                      <p className="text-[11px] text-[#8E95A2]">
                        {keyItem.organization?.owner?.email || 'No owner linked'}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4 text-[#D1D5DB]">
                      {keyItem.rate_limit ?? '—'} req/min
                    </td>
                    <td className="py-3.5 pr-4 text-[#8E95A2]">
                      {formatDateTime(keyItem.last_used_at)}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] ${
                          keyItem.is_revoked
                            ? 'border border-rose-500/40 bg-rose-500/10 text-rose-300'
                            : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        }`}
                      >
                        {keyItem.is_revoked ? 'Revoked' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openKeyEdit(keyItem)}
                          className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#F5F2EC] transition hover:border-[#C7AD85]/50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'toggle-key',
                              item: keyItem,
                              title: keyItem.is_revoked
                                ? 'Restore API Key?'
                                : 'Revoke API Key?',
                              message: keyItem.is_revoked
                                ? `Restore "${keyItem.name}" (${keyItem.masked_key}) so requests using it succeed again?`
                                : `Immediately revoke "${keyItem.name}" (${keyItem.masked_key})? Integrations using this key will receive 401/403 responses.`,
                            })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                            keyItem.is_revoked
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                              : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                          }`}
                        >
                          {keyItem.is_revoked ? 'Restore' : 'Revoke'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Organizations Table */}
      <section className="relative rounded-2xl border border-white/10 bg-[#11151D] p-5">
        <AdminCardTicks />
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-4 w-4 text-[#C7AD85]" />
            <h2 className="font-serif text-lg text-[#F5F2EC]">
              B2B Organizations ({filteredOrgs.length})
            </h2>
          </div>
        </div>

        {filteredOrgs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-[#0A0D12]/60 p-8 text-center text-xs text-[#8E95A2]">
            No organizations match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.18em] text-[#8E95A2]">
                  <th className="pb-3 pr-4">Organization</th>
                  <th className="pb-3 pr-4">Owner</th>
                  <th className="pb-3 pr-4">Plan Tier</th>
                  <th className="pb-3 pr-4">Quota Usage</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredOrgs.map((org) => {
                  const used = Number(org.used_quota ?? 0);
                  const total = Number(org.monthly_quota ?? 0);
                  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
                  return (
                    <tr key={org.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 pr-4 font-medium text-[#F5F2EC]">
                        {org.name}
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="text-[#F5F2EC]">{org.User?.name || '—'}</p>
                        <p className="text-[11px] text-[#8E95A2]">{org.User?.email || '—'}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="rounded-full border border-[#C7AD85]/40 bg-[#C7AD85]/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#C7AD85]">
                          {org.plan_tier || 'free'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="w-40">
                          <div className="flex justify-between text-[11px] text-[#D1D5DB]">
                            <span>{used.toLocaleString()}</span>
                            <span className="text-[#8E95A2]">/ {total.toLocaleString()}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#C7AD85]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] ${
                            org.is_active
                              ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                              : 'border border-rose-500/40 bg-rose-500/10 text-rose-300'
                          }`}
                        >
                          {org.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openOrgEdit(org)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#F5F2EC] transition hover:border-[#C7AD85]/50"
                          >
                            <SlidersHorizontal className="h-3 w-3 text-[#C7AD85]" />
                            Configure
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                type: 'toggle-org',
                                item: org,
                                title: org.is_active
                                  ? 'Suspend Organization?'
                                  : 'Activate Organization?',
                                message: org.is_active
                                  ? `Suspend "${org.name}"? All API calls for this organization will be rejected.`
                                  : `Re-activate "${org.name}" and restore API quota access?`,
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                              org.is_active
                                ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                            }`}
                          >
                            {org.is_active ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Key Modal */}
      {editingKey ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#11151D] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-[#F5F2EC]">
                Edit API Key Governance
              </h3>
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="text-[#8E95A2] hover:text-[#F5F2EC]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[#C7AD85]">
              {editingKey.masked_key}
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-[0.15em] text-[#8E95A2]">
                  Key Name
                </label>
                <input
                  type="text"
                  value={keyForm.name}
                  onChange={(e) => setKeyForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-[#0A0D12] px-3 py-2 text-xs text-[#F5F2EC] focus:border-[#C7AD85]/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-[0.15em] text-[#8E95A2]">
                  Rate Limit (requests / minute)
                </label>
                <input
                  type="number"
                  min={1}
                  value={keyForm.rate_limit_per_minute}
                  onChange={(e) =>
                    setKeyForm((f) => ({ ...f, rate_limit_per_minute: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0A0D12] px-3 py-2 text-xs text-[#F5F2EC] focus:border-[#C7AD85]/60 focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F5F2EC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfirmAction({
                    type: 'save-key',
                    title: 'Apply API Key Changes?',
                    message: `Update "${keyForm.name}" rate limit to ${keyForm.rate_limit_per_minute} req/min?`,
                  })
                }
                className="rounded-xl bg-[#C7AD85] px-4 py-2 text-xs font-semibold text-[#080B10] hover:bg-[#d6be98]"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit Organization Modal */}
      {editingOrg ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#11151D] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-[#F5F2EC]">
                Configure Organization
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrg(null)}
                className="text-[#8E95A2] hover:text-[#F5F2EC]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#8E95A2]">{editingOrg.name}</p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-[0.15em] text-[#8E95A2]">
                  Plan Tier
                </label>
                <select
                  value={orgForm.plan_tier}
                  onChange={(e) =>
                    setOrgForm((f) => ({ ...f, plan_tier: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0A0D12] px-3 py-2 text-xs text-[#F5F2EC] focus:border-[#C7AD85]/60 focus:outline-none"
                >
                  {PLAN_OPTIONS.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-[0.15em] text-[#8E95A2]">
                    Monthly Quota
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={orgForm.monthly_quota}
                    onChange={(e) =>
                      setOrgForm((f) => ({ ...f, monthly_quota: e.target.value }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0A0D12] px-3 py-2 text-xs text-[#F5F2EC] focus:border-[#C7AD85]/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-[0.15em] text-[#8E95A2]">
                    Used Quota
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={orgForm.used_quota}
                    onChange={(e) =>
                      setOrgForm((f) => ({ ...f, used_quota: e.target.value }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0A0D12] px-3 py-2 text-xs text-[#F5F2EC] focus:border-[#C7AD85]/60 focus:outline-none"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#D1D5DB]">
                <input
                  type="checkbox"
                  checked={orgForm.is_active}
                  onChange={(e) =>
                    setOrgForm((f) => ({ ...f, is_active: e.target.checked }))
                  }
                  className="rounded border-white/20 bg-[#0A0D12]"
                />
                Organization is Active
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingOrg(null)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F5F2EC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfirmAction({
                    type: 'save-org',
                    title: 'Confirm Organization Update?',
                    message: `Save tier "${orgForm.plan_tier}" and monthly quota ${orgForm.monthly_quota} for "${editingOrg.name}"?`,
                  })
                }
                className="rounded-xl bg-[#C7AD85] px-4 py-2 text-xs font-semibold text-[#080B10] hover:bg-[#d6be98]"
              >
                Apply Quota & Tier
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Confirmation Dialog */}
      {confirmAction ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-[#C7AD85]/30 bg-[#11151D] p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#C7AD85]">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="font-serif text-lg text-[#F5F2EC]">
                {confirmAction.title}
              </h3>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#9CA3AF]">
              {confirmAction.message}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F5F2EC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={executeConfirmedAction}
                className="rounded-xl bg-[#C7AD85] px-4 py-2 text-xs font-semibold text-[#080B10] hover:bg-[#d6be98] disabled:opacity-50"
              >
                {submitting ? 'Applying...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
