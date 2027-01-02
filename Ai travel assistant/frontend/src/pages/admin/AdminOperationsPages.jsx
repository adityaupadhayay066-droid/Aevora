import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  Download,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Ticket,
  Train,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../services/api/adminApi';
import {
  AdminSectionHeader,
  AnimatedCounter,
} from '../../components/admin/AdminPrimitives';
import {
  CapabilityNotice,
  DashboardLoadingState,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 02 / Members & RBAC Directory (/admin/users)
 */
const getCanonicalRole = (u) => {
  if (!u) return 'USER';
  if (u.role === 'admin' && u.admin_role === 'super_admin') return 'SUPER_ADMIN';
  if (u.role === 'admin') return 'ADMIN';
  return 'USER';
};

const ROLE_BADGE_STYLES = {
  SUPER_ADMIN: 'bg-[#C4A77D]/18 border-[#C4A77D]/60 text-[#E5C99B]',
  ADMIN: 'bg-[#13251D] border-[#4E8B63]/55 text-[#91B39A]',
  USER: 'bg-white/5 border-white/15 text-[#8A968C]',
};

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [inspected, setInspected] = useState(null);
  const [activity, setActivity] = useState([]);
  const [search, setSearch] = useState('');
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [roleModalUser, setRoleModalUser] = useState(null);
  const [selectedNewRole, setSelectedNewRole] = useState('USER');
  const [roleConfirmStep, setRoleConfirmStep] = useState(false);
  const [roleSubmitting, setRoleSubmitting] = useState(false);
  const [roleModalError, setRoleModalError] = useState('');

  const loadData = useCallback(async (q = search) => {
    setLoading(true);
    setError('');
    try {
      const [uRes, aRes] = await Promise.allSettled([
        adminApi.getUsers({ page: 1, limit: 25, search: q }),
        adminApi.getAdmins(),
      ]);
      if (uRes.status === 'fulfilled') setUsers(uRes.value?.users || []);
      else setError(uRes.reason?.response?.data?.message || 'Unable to load members list.');
      if (aRes.status === 'fulfilled') setAdmins(aRes.value?.admins || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Error fetching users.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, []);

  const inspectUser = async (id) => {
    setError('');
    try {
      const [detailRes, actRes] = await Promise.all([
        adminApi.getUserById(id),
        adminApi.getUserActivity(id).catch(() => ({ activity: [] })),
      ]);
      setInspected(detailRes?.user ? { ...detailRes.user, stats: detailRes.stats } : detailRes);
      setActivity(actRes?.activity || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not inspect member dossier.');
    }
  };

  const handleStatusChange = async (id, account_status) => {
    try {
      await adminApi.updateUser(id, { account_status });
      setStatusMsg(`Account status updated to ${account_status}.`);
      loadData();
      if (inspected?.id === id) inspectUser(id);
    } catch (err) {
      setError(err?.response?.data?.message || 'Update rejected.');
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (!inspected?.id || !resetPwdValue.trim()) return;
    try {
      await adminApi.resetUserPassword(inspected.id, resetPwdValue);
      setResetPwdValue('');
      setStatusMsg(`Password reset completed for ${inspected.email}.`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Password reset failed.');
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    try {
      await adminApi.bulkUpdateUsers({ userIds: selectedIds, action });
      setStatusMsg(`Bulk action "${action}" applied to ${selectedIds.length} member(s).`);
      setSelectedIds([]);
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Bulk action failed.');
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openRoleModal = (target) => {
    setRoleModalUser(target);
    setSelectedNewRole(getCanonicalRole(target));
    setRoleConfirmStep(false);
    setRoleModalError('');
  };

  const closeRoleModal = () => {
    if (roleSubmitting) return;
    setRoleModalUser(null);
    setRoleConfirmStep(false);
    setRoleModalError('');
  };

  const handleConfirmRoleChange = async () => {
    if (!roleModalUser || roleSubmitting) return;
    setRoleSubmitting(true);
    setRoleModalError('');
    setError('');
    try {
      const res = await adminApi.changeUserRole(roleModalUser.id, selectedNewRole);
      const updated = res?.data;
      if (updated) {
        setUsers((prev) =>
          prev.map((item) =>
            item.id === roleModalUser.id
              ? { ...item, role: updated.system_role, admin_role: updated.admin_role }
              : item
          )
        );
        if (inspected?.id === roleModalUser.id) {
          setInspected((prev) =>
            prev ? { ...prev, role: updated.system_role, admin_role: updated.admin_role } : prev
          );
        }
      }
      setStatusMsg(
        `Role updated: ${roleModalUser.name} (${roleModalUser.email}) is now ${selectedNewRole}. Active sessions were invalidated.`
      );
      setRoleModalUser(null);
      setRoleConfirmStep(false);
      await loadData(search);
    } catch (err) {
      const msg = err?.response?.data?.message || 'Failed to update user role.';
      setRoleModalError(msg);
      setError(msg);
    } finally {
      setRoleSubmitting(false);
    }
  };

  const isSuperAdmin = currentUser?.role === 'admin' && currentUser?.admin_role === 'super_admin';

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="02"
        category="Operations"
        title="Members & RBAC Directory"
        subtitle="Inspect patron accounts, enforce suspensions, issue strong password resets, and oversee admin roles."
        actions={
          <button type="button" onClick={() => loadData(search)} className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error && <CapabilityNotice mode="error" title="Directory Error" description={error} />}
      {statusMsg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData(search);
          }}
          className="flex gap-2 flex-1 min-w-[240px]"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="atelier-input w-full h-10 pl-9 pr-3 text-xs"
            />
          </div>
          <button type="submit" className="atelier-btn-brass px-4 h-10 text-xs cursor-pointer">
            Filter
          </button>
        </form>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-[#C4A77D]">{selectedIds.length} selected</span>
            <button type="button" onClick={() => handleBulkAction('enable')} className="atelier-btn-ghost px-3 py-1.5 cursor-pointer">
              Activate
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmDialog({
                  title: 'Suspend Selected Members?',
                  message: `Suspend ${selectedIds.length} selected user account(s)? They will be unable to sign in until reactivated.`,
                  onConfirm: async () => {
                    await handleBulkAction('disable');
                  },
                })
              }
              className="px-3 py-1.5 rounded-[2px] border border-[#8B2635]/60 text-[#E4B8B8] cursor-pointer"
            >
              Suspend
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 space-y-2.5">
            {users.map((u) => {
              const canonicalRole = getCanonicalRole(u);
              const badgeClass = ROLE_BADGE_STYLES[canonicalRole] || ROLE_BADGE_STYLES.USER;
              return (
              <div
                key={u.id}
                className="p-4 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/16 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(u.id)}
                    onChange={() => toggleSelect(u.id)}
                    className="accent-[#C4A77D]"
                  />
                  <div>
                    <p className="font-medium text-[#F1F3ED] flex flex-wrap items-center gap-2">
                      <span>{u.name}</span>
                      <span className={`px-2 py-0.5 rounded-[2px] border font-mono text-[10px] uppercase tracking-wider ${badgeClass}`}>
                        {canonicalRole}
                      </span>
                      {u.admin_role && u.admin_role !== 'admin' && u.admin_role !== 'super_admin' && (
                        <span className="font-mono text-[10px] uppercase text-[#C4A77D]/80">
                          ({u.admin_role})
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-[11px] text-[#8A968C] mt-0.5">
                      {u.email} &bull; Status: {u.account_status}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => inspectUser(u.id)}
                    className="atelier-btn-ghost px-3 py-1.5 cursor-pointer"
                  >
                    Inspect
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={u.id === currentUser?.id}
                      onClick={() => openRoleModal(u)}
                      title={u.id === currentUser?.id ? 'You cannot modify your own role' : 'Change member role'}
                      className="px-2.5 py-1.5 rounded-[2px] border border-[#C4A77D]/45 text-[#E5C99B] hover:bg-[#C4A77D]/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Change Role</span>
                    </button>
                  )}
                  {u.account_status !== 'suspended' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDialog({
                          title: `Suspend ${u.name}?`,
                          message: `Immediately suspend account ${u.email}?`,
                          onConfirm: async () => {
                            await handleStatusChange(u.id, 'suspended');
                          },
                        })
                      }
                      className="px-2.5 py-1.5 rounded-[2px] border border-[#8B2635]/55 text-[#E4B8B8] cursor-pointer"
                    >
                      Suspend
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(u.id, 'active')}
                      className="atelier-btn-brass px-2.5 py-1.5 cursor-pointer"
                    >
                      Activate
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/20 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {inspected ? `Dossier #${inspected.id}: ${inspected.name}` : 'Select a Member to Inspect'}
              </h3>
              {inspected ? (
                <div className="space-y-3">
                  <div className="font-mono text-[11px] text-[#8A968C] space-y-1">
                    <p>Email: {inspected.email}</p>
                    <p>Status: {inspected.account_status}</p>
                    <p>Bookings: {inspected.bookingCount ?? inspected.stats?.totalBookings ?? inspected.stats?.bookings ?? 0}</p>
                  </div>
                  <form onSubmit={handlePasswordReset} className="space-y-2 pt-2 border-t border-white/10">
                    <label className="block font-mono text-[10px] uppercase text-[#C4A77D]">
                      <KeyRound className="w-3 h-3 inline mr-1" />
                      Admin Password Reset
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={resetPwdValue}
                        onChange={(e) => setResetPwdValue(e.target.value)}
                        placeholder="Strong new password (10+ chars)"
                        className="atelier-input flex-1 h-9 px-3"
                      />
                      <button type="submit" className="atelier-btn-brass px-3 h-9 cursor-pointer">
                        Reset
                      </button>
                    </div>
                  </form>
                  {activity.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <p className="font-mono text-[10px] uppercase text-[#8A968C]">Recent Logins</p>
                      {activity.slice(0, 5).map((a, idx) => (
                        <p key={idx} className="font-mono text-[10.5px] text-[#F1F3ED]">
                          {a.ip_address} &bull; {a.location || 'India'}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[#8A968C]">Click Inspect on any member record to review their activity and security options.</p>
              )}
            </div>

            {admins.length > 0 && (
              <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-2.5">
                <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">Admin Tier Roster</h3>
                {admins.map((adm) => (
                  <div key={adm.id} className="flex items-center justify-between gap-2 p-2.5 rounded-[2px] bg-[#080B09]">
                    <div>
                      <p className="text-[#F1F3ED] font-medium">{adm.name}</p>
                      <p className="font-mono text-[10px] text-[#8A968C]">{adm.email}</p>
                    </div>
                    {currentUser?.admin_role === 'super_admin' && adm.id !== currentUser.id ? (
                      <select
                        value={adm.admin_role || 'admin'}
                        onChange={async (e) => {
                          await adminApi.updateAdminRole(adm.id, e.target.value);
                          loadData();
                        }}
                        className="atelier-input h-8 px-2 font-mono text-[10.5px]"
                      >
                        <option value="super_admin">super_admin</option>
                        <option value="admin">admin</option>
                        <option value="data_manager">data_manager</option>
                        <option value="support_admin">support_admin</option>
                      </select>
                    ) : (
                      <span className="font-mono text-[10.5px] text-[#C4A77D]">{adm.admin_role || 'admin'}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {roleModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[2px] border border-[#C4A77D]/40 bg-[#0B100D] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="font-mono uppercase text-[10px] tracking-[0.2em] text-[#C4A77D]">
                  RBAC Privilege Assignment
                </p>
                <h3 className="font-serif text-lg text-[#F1F3ED] mt-0.5">Change Member Role</h3>
              </div>
              <span className={`px-2 py-0.5 rounded-[2px] border font-mono text-[10px] uppercase ${ROLE_BADGE_STYLES[getCanonicalRole(roleModalUser)]}`}>
                Current: {getCanonicalRole(roleModalUser)}
              </span>
            </div>

            <div className="p-3.5 rounded-[2px] bg-[#0F1612] border border-white/10 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="font-mono text-[10.5px] uppercase text-[#8A968C]">Name</span>
                <span className="text-[#F1F3ED] font-medium">{roleModalUser.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-mono text-[10.5px] uppercase text-[#8A968C]">Email</span>
                <span className="font-mono text-[#D4DDD6]">{roleModalUser.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-mono text-[10.5px] uppercase text-[#8A968C]">Status</span>
                <span className="font-mono uppercase text-[#91B39A]">{roleModalUser.account_status}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-mono uppercase text-[10px] tracking-wider text-[#C4A77D]">
                New Role
              </label>
              <select
                value={selectedNewRole}
                disabled={roleSubmitting || roleConfirmStep}
                onChange={(e) => setSelectedNewRole(e.target.value)}
                className="atelier-input w-full h-10 px-3 font-mono text-xs"
              >
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
            </div>

            {roleConfirmStep && (
              <div className="p-3 rounded-[2px] bg-[#1C140A] border border-[#C4A77D]/45 text-xs text-[#E5C99B]">
                Confirm changing <strong>{roleModalUser.email}</strong> from{' '}
                <strong>{getCanonicalRole(roleModalUser)}</strong> to{' '}
                <strong>{selectedNewRole}</strong>? Existing sessions for this member will be invalidated immediately.
              </div>
            )}

            {roleModalError && (
              <div className="p-3 rounded-[2px] bg-[#241013] border border-[#8B2635]/60 text-xs text-[#E4B8B8]">
                {roleModalError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={roleSubmitting}
                onClick={closeRoleModal}
                className="atelier-btn-ghost px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              {!roleConfirmStep ? (
                <button
                  type="button"
                  disabled={selectedNewRole === getCanonicalRole(roleModalUser)}
                  onClick={() => setRoleConfirmStep(true)}
                  className="atelier-btn-brass px-4 py-2 text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Review Change
                </button>
              ) : (
                <button
                  type="button"
                  disabled={roleSubmitting}
                  onClick={handleConfirmRoleChange}
                  className="atelier-btn-brass px-4 py-2 text-xs cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${roleSubmitting ? 'animate-spin' : ''}`} />
                  <span>{roleSubmitting ? 'Updating...' : 'Confirm Role Change'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[2px] border border-[#C4A77D]/40 bg-[#0F1612] p-5 space-y-4">
            <h3 className="font-mono uppercase text-xs text-[#C4A77D]">{confirmDialog.title}</h3>
            <p className="text-xs text-[#D4DDD6]">{confirmDialog.message}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="atelier-btn-ghost px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await fn();
                }}
                className="px-3 py-1.5 rounded-[2px] bg-[#8B2635] text-white text-xs cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 03 / Bookings, Revenue Analytics & Coupon Ledger (/admin/bookings)
 */
export function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [revenue, setRevenue] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [hotelReservations, setHotelReservations] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [code, setCode] = useState('');
  const [discountPct, setDiscountPct] = useState(15);
  const [maxDisc, setMaxDisc] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, rRes, cRes, hRes, aRes] = await Promise.allSettled([
        adminApi.getBookings({ page: 1, limit: 25 }),
        adminApi.getRevenueAnalytics(),
        adminApi.getCoupons(),
        adminApi.getHotelReservations(),
        adminApi.getAnnouncements(),
      ]);
      if (bRes.status === 'fulfilled') setBookings(bRes.value?.bookings || []);
      if (rRes.status === 'fulfilled') setRevenue(rRes.value?.revenue || rRes.value);
      if (cRes.status === 'fulfilled') setCoupons(cRes.value?.coupons || []);
      if (hRes.status === 'fulfilled') {
        const list = Array.isArray(hRes.value)
          ? hRes.value
          : hRes.value?.reservations || hRes.value?.data || [];
        setHotelReservations(list);
      }
      if (aRes.status === 'fulfilled') {
        const annList = Array.isArray(aRes.value)
          ? aRes.value
          : aRes.value?.announcements || [];
        setAnnouncements(annList);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load bookings ledger.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = async () => {
    try {
      const blob = await adminApi.exportReport('bookings');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aveora_bookings_report_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'CSV export failed.');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      await adminApi.createCoupon({
        code: code.trim().toUpperCase(),
        discount_percentage: Number(discountPct) || 10,
        max_discount_amount: Number(maxDisc) || 500,
      });
      setCode('');
      loadData();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not create coupon.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="03"
        category="Operations"
        title="Bookings, Revenue & Coupons"
        subtitle="Audit booking state machines, inspect real MySQL revenue analytics, export CSV reports, and manage promo codes."
        actions={
          <button type="button" onClick={handleExport} className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        }
      />

      {error && <CapabilityNotice mode="error" title="Error" description={error} />}
      {notice && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {notice}
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <div className="space-y-6 text-xs">
          {revenue && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18">
                <p className="font-mono text-[10px] uppercase text-[#8A968C]">Total Confirmed Revenue</p>
                <p className="font-atelier text-3xl text-[#C4A77D] mt-1">
                  ₹<AnimatedCounter value={revenue.totalRevenue} />
                </p>
              </div>
              <div className="p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18">
                <p className="font-mono text-[10px] uppercase text-[#8A968C]">Monthly Revenue</p>
                <p className="font-atelier text-3xl text-[#F1F3ED] mt-1">
                  ₹<AnimatedCounter value={revenue.monthlyRevenue} />
                </p>
              </div>
              <div className="p-5 rounded-[2px] bg-[#141E18] border border-[#C4A77D]/18">
                <p className="font-mono text-[10px] uppercase text-[#8A968C]">Avg Ticket Value</p>
                <p className="font-atelier text-3xl text-[#91B39A] mt-1">
                  ₹<AnimatedCounter value={revenue.avgTicketValue} />
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5" />
                  Recent Bookings ({bookings.filter((b) => bookingStatusFilter === 'all' || b.booking_status === bookingStatusFilter).length})
                </h3>
                <select
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                  className="atelier-input h-8 px-2 font-mono text-[10.5px]"
                >
                  <option value="all">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
              {bookings
                .filter((b) => bookingStatusFilter === 'all' || b.booking_status === bookingStatusFilter)
                .map((bk) => (
                <div key={bk.id} className="p-4 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/16 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-white">
                      {bk.booking_reference || `BK-${bk.id}`} &bull; {bk.source_station_code} &rarr; {bk.destination_station_code}
                    </p>
                    <p className="font-mono text-[#8A968C]">
                      {bk.User?.email || `User #${bk.user_id}`} &bull; ₹{bk.ticket_fare} &bull; {bk.payment_status}
                    </p>
                  </div>
                  <select
                    value={bk.booking_status}
                    onChange={async (e) => {
                      try {
                        await adminApi.updateBooking(bk.id, { booking_status: e.target.value });
                        loadData();
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Booking status transition denied.');
                      }
                    }}
                    className="atelier-input h-8 px-2 font-mono text-[11px]"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-4">
              <form onSubmit={handleCreateCoupon} className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
                <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Create Promo Coupon
                </h3>
                <input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="Code (e.g. AVEORA15)" className="atelier-input w-full h-9 px-3 font-mono" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min={1} max={80} value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} placeholder="%" className="atelier-input h-9 px-3 font-mono" />
                  <input type="number" min={50} value={maxDisc} onChange={(e) => setMaxDisc(e.target.value)} placeholder="Max ₹" className="atelier-input h-9 px-3 font-mono" />
                </div>
                <button type="submit" className="atelier-btn-brass w-full h-9 cursor-pointer">Create Coupon</button>
              </form>

              <div className="space-y-2">
                {coupons.map((cp) => (
                  <div key={cp.id} className="p-3 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/14 flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[#C4A77D] font-semibold">{cp.code}</span>
                      <span className="text-[#8A968C] ml-2">{cp.discount_percentage}% (Max ₹{cp.max_discount_amount})</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete coupon ${cp.code}?`)) return;
                        await adminApi.deleteCoupon(cp.id);
                        setNotice(`Coupon ${cp.code} deleted.`);
                        loadData();
                      }}
                      className="text-[#E4B8B8] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Hotel Reservation KYC Queue & Announcements */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
                Hotel Reservations & KYC Verification ({hotelReservations.length})
              </h3>
              {hotelReservations.length === 0 ? (
                <p className="text-[#8A968C]">No hotel reservations pending KYC verification.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto aveora-scroll">
                  {hotelReservations.map((hr) => (
                    <div
                      key={hr.id}
                      className="p-3 rounded-[2px] bg-[#080B09] border border-white/10 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-[#F1F3ED] font-medium">
                          {hr.hotel_name || `Reservation #${hr.id}`}
                        </p>
                        <p className="font-mono text-[10.5px] text-[#8A968C]">
                          Guest: {hr.guest_name || hr.User?.email || `User #${hr.user_id}`} &bull; KYC:{' '}
                          <span className="text-[#C4A77D]">{hr.kyc_status || 'pending'}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await adminApi.verifyHotelKyc(hr.id, { kyc_status: 'verified', status: 'verified' });
                              setNotice(`KYC verified for reservation #${hr.id}.`);
                              loadData();
                            } catch (err) {
                              setError(err?.response?.data?.message || 'KYC verification failed.');
                            }
                          }}
                          className="atelier-btn-brass px-2.5 py-1 text-[10.5px] cursor-pointer"
                        >
                          Verify KYC
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
              <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
                Platform Announcements ({announcements.length})
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!annTitle.trim() || !annMessage.trim()) return;
                  try {
                    await adminApi.createAnnouncement({ title: annTitle.trim(), message: annMessage.trim() });
                    setAnnTitle('');
                    setAnnMessage('');
                    setNotice('Announcement published.');
                    loadData();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Failed to publish announcement.');
                  }
                }}
                className="space-y-2"
              >
                <input
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title..."
                  className="atelier-input w-full h-8 px-3"
                />
                <input
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Broadcast message..."
                  className="atelier-input w-full h-8 px-3"
                />
                <button type="submit" className="atelier-btn-brass w-full h-8 cursor-pointer">
                  Publish Announcement
                </button>
              </form>
              <div className="space-y-1.5 max-h-40 overflow-y-auto aveora-scroll">
                {announcements.slice(0, 5).map((a) => (
                  <div key={a.id} className="p-2 rounded bg-[#080B09]">
                    <p className="text-[#F1F3ED] font-medium">{a.title}</p>
                    <p className="text-[11px] text-[#8A968C] line-clamp-2">{a.message}</p>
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

/**
 * 04 / Routes, Trains, Stations, Destinations & Datasets (/admin/corridors)
 */
export function AdminCorridorsPage() {
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [routesList, setRoutesList] = useState([]);
  const [sourcesHealth, setSourcesHealth] = useState(null);
  const [trainNum, setTrainNum] = useState('');
  const [trainName, setTrainName] = useState('');
  const [liveTrainQuery, setLiveTrainQuery] = useState('');
  const [liveTrainResult, setLiveTrainResult] = useState(null);
  const [stationCode, setStationCode] = useState('');
  const [stationName, setStationName] = useState('');
  const [destName, setDestName] = useState('');
  const [destState, setDestState] = useState('');
  const [editingDest, setEditingDest] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCorridors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, sRes, dRes, hRes, rRes] = await Promise.allSettled([
        adminApi.getTrains({ page: 1, limit: 15 }),
        adminApi.getStations({ page: 1, limit: 15 }),
        adminApi.getDestinations(),
        adminApi.getSourcesHealth(),
        adminApi.getRoutesManagement(),
      ]);
      if (tRes.status === 'fulfilled') setTrains(tRes.value?.trains || []);
      if (sRes.status === 'fulfilled') setStations(sRes.value?.stations || []);
      if (dRes.status === 'fulfilled') setDestinations(dRes.value?.destinations || []);
      if (hRes.status === 'fulfilled') setSourcesHealth(hRes.value);
      if (rRes.status === 'fulfilled') {
        const list = Array.isArray(rRes.value)
          ? rRes.value
          : rRes.value?.routes || rRes.value?.corridors || [];
        setRoutesList(list);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load fleet inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCorridors();
  }, [loadCorridors]);

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await adminApi.uploadDataset(fd);
      setMsg(res?.message || 'CSV dataset imported.');
      loadCorridors();
    } catch (err) {
      setError(err?.response?.data?.message || 'Dataset import failed.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="04"
        category="Operations"
        title="Corridors, Stations & Destinations"
        subtitle="Manage railway timetable entries, verified stations, MySQL destination guides, and CSV datasets."
        actions={
          <label className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer text-xs">
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV Dataset</span>
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          </label>
        }
      />

      {error && <CapabilityNotice mode="error" title="Corridor Error" description={error} />}
      {msg && (
        <div className="p-3.5 rounded-[2px] bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A]">
          {msg}
        </div>
      )}

      {sourcesHealth && (
        <div className="p-4 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 flex flex-wrap gap-6 text-xs font-mono">
          <span>Engine Status: {sourcesHealth.status || 'Operational'}</span>
          <span>
            Rail Registry: {sourcesHealth.providers?.irctc_sql_database?.status || 'Operational'} (
            {sourcesHealth.counts?.trains ?? trains.length} trains, {sourcesHealth.counts?.stations ?? stations.length} stations)
          </span>
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 text-xs">
          {/* Trains */}
          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3 min-w-0">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <Train className="w-3.5 h-3.5" />
              Trains Registry
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                try {
                  await adminApi.createTrain({ train_number: trainNum, train_name: trainName });
                  setTrainNum('');
                  setTrainName('');
                  setMsg('Train registered.');
                  loadCorridors();
                } catch (err) {
                  setError(err?.response?.data?.message || 'Failed to add train.');
                }
              }}
              className="flex flex-wrap sm:flex-nowrap gap-2"
            >
              <input value={trainNum} onChange={(e) => setTrainNum(e.target.value)} required aria-label="Train number" placeholder="#" className="atelier-input w-20 h-8 px-2 font-mono shrink-0" />
              <input value={trainName} onChange={(e) => setTrainName(e.target.value)} required aria-label="Train name" placeholder="Train name" className="atelier-input flex-1 min-w-0 h-8 px-2" />
              <button type="submit" aria-label="Add train" className="atelier-btn-brass px-2.5 h-8 cursor-pointer shrink-0"><Plus className="w-3.5 h-3.5" aria-hidden="true" /></button>
            </form>
            <div className="space-y-1.5 max-h-64 overflow-y-auto aveora-scroll">
              {trains.map((t) => (
                <div key={t.train_number} className="p-2 rounded bg-[#080B09] flex justify-between items-center gap-2">
                  <span className="min-w-0 truncate"><strong className="text-[#C4A77D] font-mono">{t.train_number}</strong> {t.train_name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete train ${t.train_number}?`)) return;
                      try {
                        await adminApi.deleteTrain(t.train_number);
                        loadCorridors();
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Failed to remove train.');
                      }
                    }}
                    className="text-[#E4B8B8] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Stations */}
          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3 min-w-0">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Stations Directory
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                try {
                  await adminApi.createStation({ station_code: stationCode, station_name: stationName });
                  setStationCode('');
                  setStationName('');
                  setMsg('Station registered.');
                  loadCorridors();
                } catch (err) {
                  setError(err?.response?.data?.message || 'Failed to add station.');
                }
              }}
              className="flex flex-wrap sm:flex-nowrap gap-2"
            >
              <input value={stationCode} onChange={(e) => setStationCode(e.target.value)} required aria-label="Station code" placeholder="CODE" className="atelier-input w-20 h-8 px-2 font-mono uppercase shrink-0" />
              <input value={stationName} onChange={(e) => setStationName(e.target.value)} required aria-label="Station name" placeholder="Station name" className="atelier-input flex-1 min-w-0 h-8 px-2" />
              <button type="submit" aria-label="Add station" className="atelier-btn-brass px-2.5 h-8 cursor-pointer shrink-0"><Plus className="w-3.5 h-3.5" aria-hidden="true" /></button>
            </form>
            <div className="space-y-1.5 max-h-64 overflow-y-auto aveora-scroll">
              {stations.map((s) => (
                <div key={s.station_code} className="p-2 rounded bg-[#080B09] flex justify-between items-center gap-2">
                  <span className="min-w-0 truncate"><strong className="text-[#C4A77D] font-mono">{s.station_code}</strong> {s.station_name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete station ${s.station_code}?`)) return;
                      try {
                        await adminApi.deleteStation(s.station_code);
                        loadCorridors();
                      } catch (err) {
                        setError(err?.response?.data?.message || 'Failed to remove station.');
                      }
                    }}
                    className="text-[#E4B8B8] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Destinations */}
          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3 min-w-0">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              MySQL Destinations ({destinations.length})
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                try {
                  await adminApi.createDestination({ name: destName, state: destState });
                  setDestName('');
                  setDestState('');
                  setMsg('Destination created.');
                  loadCorridors();
                } catch (err) {
                  setError(err?.response?.data?.message || 'Failed to add destination.');
                }
              }}
              className="flex flex-wrap sm:flex-nowrap gap-2"
            >
              <input value={destName} onChange={(e) => setDestName(e.target.value)} required aria-label="Destination name" placeholder="Destination" className="atelier-input flex-1 min-w-0 h-8 px-2" />
              <input value={destState} onChange={(e) => setDestState(e.target.value)} aria-label="Destination state" placeholder="State" className="atelier-input w-24 h-8 px-2 shrink-0" />
              <button type="submit" aria-label="Add destination" className="atelier-btn-brass px-2.5 h-8 cursor-pointer shrink-0"><Plus className="w-3.5 h-3.5" aria-hidden="true" /></button>
            </form>
            <div className="space-y-1.5 max-h-64 overflow-y-auto aveora-scroll">
              {destinations.map((d) => (
                <div key={d.id} className="p-2 rounded bg-[#080B09] flex justify-between items-center gap-2">
                  <span className="min-w-0 truncate">{d.name} <span className="text-[#8A968C]">({d.state})</span></span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingDest({ ...d })}
                      className="text-[10.5px] font-mono text-[#C4A77D] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Delete destination ${d.name}?`)) return;
                        try {
                          await adminApi.deleteDestination(d.id);
                          loadCorridors();
                        } catch (err) {
                          setError(err?.response?.data?.message || 'Failed to remove destination.');
                        }
                      }}
                      className="text-[#E4B8B8] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Live Train Status */}
          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
              Live Train Telemetry Lookup
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!liveTrainQuery.trim()) return;
                setError('');
                try {
                  const res = await adminApi.updateLiveTrainStatus({
                    trainNumber: liveTrainQuery.trim(),
                  });
                  setLiveTrainResult(res?.data || res);
                } catch (err) {
                  setError(err?.response?.data?.message || 'Live status check failed.');
                }
              }}
              className="flex gap-2"
            >
              <input
                value={liveTrainQuery}
                onChange={(e) => setLiveTrainQuery(e.target.value)}
                placeholder="Enter train number (e.g. 12801)"
                className="atelier-input flex-1 h-8 px-3 font-mono"
              />
              <button type="submit" className="atelier-btn-brass px-3 h-8 cursor-pointer">
                Check Status
              </button>
            </form>
            {liveTrainResult && (
              <div className="p-3 rounded bg-[#080B09] border border-white/10 space-y-1 font-mono text-[11px]">
                <p className="text-[#C4A77D]">
                  Train {liveTrainResult.train_number || liveTrainQuery} &bull;{' '}
                  {liveTrainResult.status || liveTrainResult.running_status || 'Updated'}
                </p>
                {liveTrainResult.message && <p className="text-[#8A968C]">{liveTrainResult.message}</p>}
              </div>
            )}
          </div>

          {/* Routes Management */}
          <div className="p-5 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-3">
            <h3 className="font-mono uppercase text-[10.5px] text-[#C4A77D]">
              Verified Corridors & Routes ({routesList.length})
            </h3>
            {routesList.length === 0 ? (
              <p className="text-[#8A968C]">No route telemetry records returned.</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto aveora-scroll">
                {routesList.slice(0, 12).map((rt, idx) => (
                  <div key={rt.id || idx} className="p-2 rounded bg-[#080B09] flex justify-between gap-2">
                    <span className="truncate text-[#F1F3ED]">
                      {rt.source || rt.origin || rt.source_station_code} &rarr;{' '}
                      {rt.destination || rt.destination_station_code}
                    </span>
                    <span className="font-mono text-[#C4A77D] shrink-0">
                      {rt.mode || rt.transport_mode || 'rail'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {editingDest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[2px] border border-[#C4A77D]/40 bg-[#0F1612] p-5 space-y-4 text-xs">
            <h3 className="font-mono uppercase text-[#C4A77D]">Edit Destination: {editingDest.name}</h3>
            <div className="space-y-2.5">
              <input
                value={editingDest.name || ''}
                onChange={(e) => setEditingDest((d) => ({ ...d, name: e.target.value }))}
                placeholder="Destination Name"
                className="atelier-input w-full h-9 px-3"
              />
              <input
                value={editingDest.state || ''}
                onChange={(e) => setEditingDest((d) => ({ ...d, state: e.target.value }))}
                placeholder="State"
                className="atelier-input w-full h-9 px-3"
              />
              <textarea
                rows={3}
                value={editingDest.description || ''}
                onChange={(e) => setEditingDest((d) => ({ ...d, description: e.target.value }))}
                placeholder="Description"
                className="atelier-input w-full p-2.5"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingDest(null)} className="atelier-btn-ghost px-3 py-1.5 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminApi.updateDestination(editingDest.id, {
                      name: editingDest.name,
                      state: editingDest.state,
                      description: editingDest.description,
                    });
                    setMsg(`Destination "${editingDest.name}" updated.`);
                    setEditingDest(null);
                    loadCorridors();
                  } catch (err) {
                    setError(err?.response?.data?.message || 'Failed to update destination.');
                  }
                }}
                className="atelier-btn-brass px-3 py-1.5 cursor-pointer"
              >
                Save Destination
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
