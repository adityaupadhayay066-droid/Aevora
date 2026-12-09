import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bookmark,
  Building2,
  Compass,
  Leaf,
  RefreshCw,
  ShieldAlert,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../services/api/dashboardApi';
import {
  AtelierStatCard,
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 01 / Dashboard Overview (/dashboard)
 */
export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    bookings: [],
    trips: [],
    carbon: null,
    notifications: [],
    activity: [],
    rewards: null,
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, tRes, cRes, nRes, aRes, rRes] = await Promise.allSettled([
        dashboardApi.getBookings({ page: 1, limit: 10 }),
        dashboardApi.getTrips({ page: 1, limit: 10 }),
        dashboardApi.getCarbonSummary(),
        dashboardApi.getNotifications(),
        dashboardApi.getActivityLogs({ limit: 6, offset: 0 }),
        dashboardApi.getRewards(),
      ]);

      setStats({
        bookings: bRes.status === 'fulfilled' ? bRes.value?.bookings || [] : [],
        trips: tRes.status === 'fulfilled' ? tRes.value?.trips || [] : [],
        carbon: cRes.status === 'fulfilled' ? cRes.value : null,
        notifications: nRes.status === 'fulfilled' && Array.isArray(nRes.value) ? nRes.value : [],
        activity:
          aRes.status === 'fulfilled'
            ? aRes.value?.logs || aRes.value?.activity || (Array.isArray(aRes.value) ? aRes.value : [])
            : [],
        rewards: rRes.status === 'fulfilled' ? rRes.value : null,
      });

      if (bRes.status === 'rejected' && tRes.status === 'rejected') {
        setError('Unable to sync telemetry from Aveora Express backend.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const confirmedCount = stats.bookings.filter((b) => b.booking_status === 'Confirmed').length;
  const unreadAlerts = stats.notifications.filter((n) => n.unread).length;
  const carbonSavedKg = Number(
    stats.carbon?.total_saved_co2_kg ?? stats.carbon?.total_co2_saved_kg ?? stats.carbon?.savedKg ?? 0
  ).toFixed(1);

  return (
    <div className="space-y-8">
      <DashboardSectionHeader
        indexLabel="01"
        category="Travel & Bookings"
        title={
          <>
            Welcome back, <span className="italic text-[#C4A77D]">{user?.name || 'Traveler'}</span>
          </>
        }
        subtitle="Your live travel reservations, saved itineraries, ecological impact, and account security at a glance."
        actions={
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        }
      />

      {error && (
        <CapabilityNotice
          mode="error"
          title="Telemetry Unavailable"
          description={error}
          onRetry={loadOverview}
        />
      )}

      {loading ? (
        <DashboardLoadingState rows={4} />
      ) : (
        <>
          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <AtelierStatCard
              label="Total Bookings"
              value={stats.bookings.length}
              detail={`${confirmedCount} confirmed ticket(s)`}
              tone="gold"
            />
            <AtelierStatCard
              label="Planned Trips"
              value={stats.trips.length}
              detail="Persisted destination dossiers"
              tone="emerald"
            />
            <AtelierStatCard
              label="Carbon Footprint"
              value={`${carbonSavedKg} kg`}
              detail="Estimated net rail CO₂ efficiency"
            />
            <AtelierStatCard
              label="Loyalty & Alerts"
              value={`${stats.rewards?.rewards_points ?? stats.rewards?.points ?? 0} pts`}
              detail={`${unreadAlerts} unread notification(s)`}
              tone={unreadAlerts > 0 ? 'crimson' : 'neutral'}
            />
          </div>

          {/* Quick Module Links */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'My Bookings', to: '/dashboard/bookings', icon: Ticket },
              { label: 'Hotels & Stays', to: '/dashboard/hotels', icon: Building2 },
              { label: 'Plan Journey', to: '/plan', icon: Compass },
              { label: 'Saved Routes', to: '/dashboard/saved', icon: Bookmark },
              { label: 'Carbon Impact', to: '/dashboard/carbon', icon: Leaf },
              { label: 'Emergency SOS', to: '/dashboard/sos', icon: ShieldAlert },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="p-4 rounded-[2px] bg-[#111A14] hover:bg-[#142219] border border-[#C4A77D]/16 hover:border-[#C4A77D]/45 flex flex-col gap-2 transition-colors"
                >
                  <Icon className="w-4 h-4 text-[#C4A77D]" />
                  <span className="text-xs font-medium text-[#F1F3ED]">{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Recent Bookings + Recent Security Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-4">
              <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
                <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C4A77D]">
                  Recent Reservations
                </span>
                <Link
                  to="/dashboard/bookings"
                  className="text-[11px] font-mono text-[#C4A77D] hover:underline inline-flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {stats.bookings.length === 0 ? (
                <p className="text-xs text-[#8E9B90] py-4">
                  No reservations recorded yet. Search trains or destinations to create your first booking.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {stats.bookings.slice(0, 5).map((bk) => (
                    <Link
                      key={bk.id}
                      to={`/dashboard/bookings/${bk.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[2px] bg-[#0B100D]/80 hover:bg-[#142219] border border-[#C4A77D]/12 transition-colors"
                    >
                      <div>
                        <p className="text-xs font-medium text-[#F1F3ED]">
                          {bk.source_station_code} &rarr; {bk.destination_station_code}{' '}
                          <span className="text-[#C4A77D] font-mono">
                            #{bk.train_number || 'RAIL'}
                          </span>
                        </p>
                        <p className="text-[11px] font-mono text-[#8E9B90]">
                          Ref: {bk.booking_reference || bk.id} &bull; {bk.journey_date || 'Scheduled'}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-mono text-white block">
                          ₹{Number(bk.ticket_fare || 0).toLocaleString('en-IN')}
                        </span>
                        <span
                          className={`text-[10px] font-mono uppercase ${
                            bk.booking_status === 'Confirmed'
                              ? 'text-[#91B39A]'
                              : bk.booking_status === 'Cancelled'
                              ? 'text-[#E4B8B8]'
                              : 'text-[#C4A77D]'
                          }`}
                        >
                          {bk.booking_status} / {bk.payment_status}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-4">
              <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
                <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C4A77D] inline-flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  Account Activity
                </span>
                <Link
                  to="/dashboard/activity"
                  className="text-[11px] font-mono text-[#C4A77D] hover:underline"
                >
                  Full Log
                </Link>
              </div>

              {stats.activity.length === 0 ? (
                <p className="text-xs text-[#8E9B90] py-4">No recent account activity entries.</p>
              ) : (
                <div className="space-y-2">
                  {stats.activity.slice(0, 5).map((log, i) => (
                    <div
                      key={log.id || i}
                      className="p-2.5 rounded-[2px] bg-[#0B100D]/70 border border-[#C4A77D]/10 text-xs flex items-center justify-between gap-2"
                    >
                      <span className="font-mono text-[11px] text-[#F1F3ED]">
                        {log.event_type || log.action || 'Session Event'}
                      </span>
                      <span className="font-mono text-[10px] text-[#8E9B90]">
                        {log.created_at
                          ? new Date(log.created_at).toLocaleDateString()
                          : log.ip_address || 'Verified'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
