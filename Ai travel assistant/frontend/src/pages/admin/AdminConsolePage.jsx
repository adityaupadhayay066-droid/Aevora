import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  LifeBuoy,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Ticket,
  Trash2,
  Users,
  Workflow,
} from 'lucide-react';
import Container from '../../components/ui/Container';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../services/api/adminApi';
import {
  AtelierStatCard,
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

const ADMIN_TABS = [
  { id: 'overview', label: 'System Health', icon: Activity },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'bookings', label: 'Bookings', icon: Ticket },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'alerts', label: 'Security & SOS', icon: ShieldAlert },
  { id: 'tickets', label: 'Support Queue', icon: LifeBuoy },
];

export default function AdminConsolePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [health, setHealth] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [bookings, setBookings] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [securityAlerts, setSecurityAlerts] = useState([]);
  const [sosAlerts, setSosAlerts] = useState([]);
  const [tickets, setTickets] = useState([]);

  // New coupon form state
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(15);
  const [couponMaxDiscount, setCouponMaxDiscount] = useState(500);
  const [couponBusy, setCouponBusy] = useState(false);

  const loadTab = useCallback(async (tab = activeTab, searchTerm = userSearch) => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'overview') {
        const [healthRes, analyticsRes] = await Promise.allSettled([
          adminApi.getSystemHealth(),
          adminApi.getAnalytics(),
        ]);
        if (healthRes.status === 'fulfilled') setHealth(healthRes.value);
        if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value);
        if (healthRes.status === 'rejected' && analyticsRes.status === 'rejected') {
          setError(
            healthRes.reason?.response?.data?.message ||
              'Unable to load administrator system telemetry.'
          );
        }
      } else if (tab === 'users') {
        const res = await adminApi.getUsers({ page: 1, limit: 20, search: searchTerm });
        setUsers(res?.users || []);
      } else if (tab === 'bookings') {
        const res = await adminApi.getBookings({ page: 1, limit: 20 });
        setBookings(res?.bookings || []);
      } else if (tab === 'coupons') {
        const res = await adminApi.getCoupons();
        setCoupons(res?.coupons || []);
      } else if (tab === 'alerts') {
        const [secRes, sosRes] = await Promise.allSettled([
          adminApi.getSecurityAlerts(),
          adminApi.getSosAlerts(),
        ]);
        if (secRes.status === 'fulfilled') setSecurityAlerts(secRes.value?.alerts || []);
        if (sosRes.status === 'fulfilled') {
          setSosAlerts(Array.isArray(sosRes.value) ? sosRes.value : sosRes.value?.alerts || []);
        }
        if (secRes.status === 'rejected' && sosRes.status === 'rejected') {
          setError(
            secRes.reason?.response?.data?.message || 'Unable to load security or SOS alerts.'
          );
        }
      } else if (tab === 'tickets') {
        const res = await adminApi.getTickets();
        setTickets(res?.tickets || []);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Permission denied or administrator endpoint unreachable.'
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab, userSearch]);

  useEffect(() => {
    loadTab(activeTab);
  }, [activeTab]);

  const handleResolveAlert = async (alertId) => {
    try {
      await adminApi.resolveSecurityAlert(alertId);
      setSecurityAlerts((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, resolved: true, is_resolved: true } : a))
      );
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to resolve security alert.');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCouponBusy(true);
    setError('');
    try {
      const res = await adminApi.createCoupon({
        code: couponCode.trim().toUpperCase(),
        discount_percentage: Number(couponDiscount) || 10,
        max_discount_amount: Number(couponMaxDiscount) || 500,
      });
      if (res?.coupon) {
        setCoupons((prev) => [res.coupon, ...prev]);
        setCouponCode('');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not create coupon.');
    } finally {
      setCouponBusy(false);
    }
  };

  const handleDeleteCoupon = async (id) => {
    try {
      await adminApi.deleteCoupon(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete coupon.');
    }
  };

  return (
    <div className="space-y-6 text-[#F1F3ED] font-atelier-sans">
      <DashboardSectionHeader
          indexLabel="ADMIN"
          category={`Governance • ${String(user?.admin_role || user?.role || 'admin').toUpperCase()}`}
          title="Administrator Operations Console"
          subtitle="Authorized governance cockpit backed strictly by Express adminProtect & RBAC endpoints (/api/admin/*, /api/sos/alerts)."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/ai-studio/automation"
                className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-2"
              >
                <Workflow className="w-3.5 h-3.5" />
                <span>n8n Automation</span>
              </Link>
              <button
                type="button"
                onClick={() => loadTab(activeTab)}
                className="atelier-btn-ghost px-4 py-2 inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          }
        />

        {/* Architectural Admin Tab Strip */}
        <div
          role="tablist"
          aria-label="Administrator modules"
          className="flex flex-wrap gap-2 border-b border-[#C4A77D]/16 pb-4 mb-7"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-[2px] text-[10.5px] uppercase tracking-[0.2em] border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#142219] border-[#C4A77D] text-[#F1F3ED]'
                    : 'bg-[#111A14]/70 border-[#C4A77D]/16 text-[#8E9B90] hover:text-[#F1F3ED] hover:border-[#C4A77D]/40'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#C4A77D]' : 'text-[#8E9B90]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-6">
            <CapabilityNotice
              mode="error"
              title="Administrator Request Notice"
              description={error}
              onRetry={() => loadTab(activeTab)}
            />
          </div>
        )}

        {loading ? (
          <DashboardLoadingState rows={4} />
        ) : activeTab === 'overview' ? (
          <div className="space-y-6">
            {analytics?.kpis && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <AtelierStatCard
                  tone="gold"
                  label="Registered Accounts"
                  value={analytics.kpis.totalUsers?.value ?? '—'}
                  detail={`+${analytics.kpis.totalUsers?.newToday ?? 0} today`}
                />
                <AtelierStatCard
                  tone="emerald"
                  label="Route Searches (Month)"
                  value={analytics.kpis.totalSearches?.thisMonth ?? '—'}
                  detail={`${analytics.kpis.totalSearches?.today ?? 0} today`}
                />
                <AtelierStatCard
                  label="AI Queries Executed"
                  value={analytics.kpis.aiUsage?.totalQueries ?? '—'}
                  detail={`${analytics.kpis.aiUsage?.successRate ?? '—'} success`}
                />
                <AtelierStatCard
                  tone={analytics.kpis.reports?.critical > 0 ? 'crimson' : 'neutral'}
                  label="Open Reports"
                  value={analytics.kpis.reports?.open ?? 0}
                  detail={`${analytics.kpis.reports?.critical ?? 0} critical`}
                />
              </div>
            )}

            {health?.services && (
              <div className="p-6 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 space-y-4">
                <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
                  <span className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Core Infrastructure Telemetry</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#8E9B90]">
                    RSS {health.system_metrics?.memory_used_mb ?? '—'} MB • Load{' '}
                    {health.system_metrics?.cpu_load ?? '—'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Object.entries(health.services).map(([key, svc]) => (
                    <div
                      key={key}
                      className="p-4 rounded-[2px] bg-[#0B100D]/75 border border-[#C4A77D]/14 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm text-[#F1F3ED] font-medium">{svc.name}</p>
                        <p className="text-[11px] font-mono text-[#8E9B90] mt-1">
                          Latency: {svc.latency}
                          {svc.engine ? ` • ${svc.engine}` : ''}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-[2px] text-[10px] font-mono uppercase tracking-[0.18em] bg-[#142219] border border-[#315B40] text-[#91B39A]">
                        {svc.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'users' ? (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadTab('users', userSearch);
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#C4A77D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user name or email..."
                  className="atelier-input w-full h-11 pl-10 pr-4 text-sm"
                />
              </div>
              <button type="submit" className="atelier-btn-brass px-5 h-11 cursor-pointer">
                Filter Directory
              </button>
            </form>

            <div className="overflow-x-auto rounded-[2px] border border-[#C4A77D]/18 bg-[#111A14]">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#C4A77D]/16 text-[10px] uppercase tracking-[0.2em] text-[#8E9B90]">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C4A77D]/10 text-xs">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#142219]/50">
                      <td className="py-3 px-4 font-mono tabular-nums text-[#8E9B90]">#{u.id}</td>
                      <td className="py-3 px-4 text-[#F1F3ED] font-medium">{u.name}</td>
                      <td className="py-3 px-4 font-mono text-[#D4DDD6]">{u.email}</td>
                      <td className="py-3 px-4 font-mono uppercase text-[10.5px] text-[#C4A77D]">
                        {u.admin_role || u.role}
                      </td>
                      <td className="py-3 px-4 font-mono capitalize text-[#91B39A]">
                        {u.account_status}
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#8E9B90]">
                        No matching users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'bookings' ? (
          <div className="overflow-x-auto rounded-[2px] border border-[#C4A77D]/18 bg-[#111A14]">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#C4A77D]/16 text-[10px] uppercase tracking-[0.2em] text-[#8E9B90]">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Traveler</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Fare</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C4A77D]/10 text-xs">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#142219]/50">
                    <td className="py-3 px-4 font-mono tabular-nums text-[#C4A77D]">
                      {b.booking_reference || `#${b.id}`}
                    </td>
                    <td className="py-3 px-4 text-[#D4DDD6]">
                      {b.User?.name || b.User?.email || `User #${b.user_id}`}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#F1F3ED]">
                      {b.source_station_code} → {b.destination_station_code} ({b.train_number})
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#F1F3ED]">
                      ₹{Number(b.ticket_fare || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#91B39A]">
                      {b.booking_status} • {b.payment_status}
                    </td>
                  </tr>
                ))}
                {bookings.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#8E9B90]">
                      No bookings returned.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : activeTab === 'coupons' ? (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateCoupon}
              className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label
                  htmlFor="admin-coupon-code"
                  className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5"
                >
                  Promo Code
                </label>
                <input
                  id="admin-coupon-code"
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="AVEORA15"
                  required
                  className="atelier-input w-full h-10 px-3 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-coupon-pct"
                  className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5"
                >
                  Discount %
                </label>
                <input
                  id="admin-coupon-pct"
                  type="number"
                  min={1}
                  max={100}
                  value={couponDiscount}
                  onChange={(e) => setCouponDiscount(e.target.value)}
                  className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-coupon-cap"
                  className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-1.5"
                >
                  Max Cap (INR)
                </label>
                <input
                  id="admin-coupon-cap"
                  type="number"
                  min={50}
                  value={couponMaxDiscount}
                  onChange={(e) => setCouponMaxDiscount(e.target.value)}
                  className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={couponBusy}
                className="atelier-btn-champagne h-10 px-4 cursor-pointer disabled:opacity-50"
              >
                {couponBusy ? 'Creating...' : 'Create Coupon'}
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/20 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono text-sm text-[#C4A77D] font-semibold">{c.code}</p>
                    <p className="text-xs text-[#D4DDD6] mt-1 tabular-nums">
                      {c.discount_percentage}% off • Cap ₹{c.max_discount_amount}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(c.id)}
                    aria-label={`Delete coupon ${c.code}`}
                    className="p-2 text-[#C98B8B] hover:bg-[#1B1212] rounded-[2px] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {coupons.length === 0 && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <CapabilityNotice
                    mode="empty"
                    title="No Active Coupons"
                    description="Create a promotional coupon above to populate the ledger."
                  />
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'alerts' ? (
          <div className="space-y-6">
            {sosAlerts.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-[10.5px] uppercase tracking-[0.22em] text-[#E4B8B8]">
                  Emergency SOS Dispatches ({sosAlerts.length})
                </h2>
                {sosAlerts.slice(0, 10).map((sos) => {
                  const pName = sos.passenger_name || sos.user_name || sos.User?.name || sos.email || 'Traveler';
                  const issueStr = sos.note || sos.issue || sos.emergency_type || 'SOS Dispatch';
                  const trainStr = [sos.train_number, sos.train_name].filter(Boolean).join(' • ');
                  return (
                    <div
                      key={sos.id}
                      className="p-4 rounded-[2px] bg-[#191012] border border-[#8B2635]/60 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm text-[#F1F3ED] font-medium">
                          #{sos.id} • {pName} — {issueStr}
                        </p>
                        <p className="text-xs text-[#E4B8B8] font-mono">
                          {trainStr ? `Train ${trainStr}` : 'Train N/A'} •{' '}
                          {sos.berth_seat_number ? `Berth/Seat ${sos.berth_seat_number}` : 'Berth/Seat N/A'} •{' '}
                          {sos.location_name || sos.location || 'Location unavailable'}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-[2px] bg-[#8B2635]/30 text-[10px] font-mono uppercase text-[#E4B8B8]">
                        {sos.status || 'active'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-[10.5px] uppercase tracking-[0.22em] text-[#C4A77D]">
                System Security Alerts ({securityAlerts.length})
              </h2>
              {securityAlerts.slice(0, 20).map((al) => {
                const resolved = Boolean(al.resolved || al.is_resolved);
                return (
                  <div
                    key={al.id}
                    className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-mono uppercase text-[#C4A77D]">{al.alert_type}</p>
                      <p className="text-sm text-[#F1F3ED]">
                        {al.details?.message || al.location || 'Security event logged'}
                      </p>
                      <p className="text-[11px] font-mono text-[#8E9B90]">
                        {al.User?.email || 'Guest'} • IP {al.ip_address || '—'}
                      </p>
                    </div>
                    {resolved ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-[#91B39A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolved
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleResolveAlert(al.id)}
                        className="atelier-btn-brass px-3.5 py-1.5 cursor-pointer"
                      >
                        Resolve Alert
                      </button>
                    )}
                  </div>
                );
              })}
              {securityAlerts.length === 0 && sosAlerts.length === 0 && (
                <CapabilityNotice
                  mode="empty"
                  title="No Security or SOS Alerts"
                  description="All monitored security and passenger dispatch channels are clear."
                />
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm text-[#F1F3ED] font-medium">
                    #{t.id} • {t.subject}
                  </p>
                  <p className="text-xs text-[#8E9B90] mt-1">
                    {t.User?.email || 'Passenger'} • {t.category} • Priority: {t.priority}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-[2px] border border-[#C4A77D]/25 text-[10px] font-mono uppercase text-[#C4A77D]">
                  {t.status}
                </span>
              </div>
            ))}
            {tickets.length === 0 && (
              <CapabilityNotice
                mode="empty"
                title="Support Queue Empty"
                description="No support tickets are currently open."
              />
            )}
          </div>
        )}
    </div>
  );
}
