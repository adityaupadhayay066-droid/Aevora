import React, { useEffect, useState } from 'react';
import { ExternalLink, ShieldCheck, AlertTriangle, Clock, Info } from 'lucide-react';
import { api } from '../../services/api';
import { getSafeExternalUrl } from '../../utils/safeUrl';

const STATUS_BADGES = {
  verified: {
    label: 'Verified Reference',
    className: 'bg-[#91B39A]/15 text-[#91B39A] border-[#91B39A]/30',
    Icon: ShieldCheck,
  },
  unverified_reference: {
    label: 'Unverified Reference',
    className: 'bg-[#C7AD85]/15 text-[#C7AD85] border-[#C7AD85]/30',
    Icon: Info,
  },
  conflicting: {
    label: 'Conflicting Data',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Icon: AlertTriangle,
  },
  outdated: {
    label: 'Outdated Reference',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    Icon: Clock,
  },
};

export default function ReferenceRouteGuide({ origin, destination }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const cleanOrig = String(origin || '').trim();
    const cleanDest = String(destination || '').trim();
    if (!cleanOrig || !cleanDest) {
      setData(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    api
      .get('/travel/reference-routes', {
        params: { origin: cleanOrig, destination: cleanDest, includeConflicting: 'true' },
      })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [origin, destination]);

  if (loading || !data || !Array.isArray(data.routes) || data.routes.length === 0) {
    return null;
  }

  const lastUpdated = data.freshness?.last_updated
    ? new Date(data.freshness.last_updated).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <div className="mt-6 rounded-2xl bg-[#0B111A] border border-white/[0.1] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.16em] bg-[#C7AD85]/15 text-[#C7AD85] border border-[#C7AD85]/30">
              Reference Estimate &bull; Not Live Inventory
            </span>
            {lastUpdated && (
              <span className="text-[11px] text-[#9BA3B2]">Updated {lastUpdated}</span>
            )}
          </div>
          <h3 className="mt-1.5 font-serif text-lg text-[#F5F2EA]">
            Multi-Leg Reference Corridor Guide ({origin} &rarr; {destination})
          </h3>
        </div>
        <p className="text-[11px] text-[#9BA3B2] max-w-md">
          Indicative fares and durations grounded in Aveora&apos;s curated reference dataset. Live seat availability and final pricing are confirmed at checkout.
        </p>
      </div>

      {Array.isArray(data.conflicts) && data.conflicts.length > 0 && (
        <div className="rounded-xl bg-amber-500/[0.08] border border-amber-500/25 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          <div className="space-y-0.5">
            <p className="font-medium">Data Verification Notice</p>
            <p className="text-amber-200/80">{data.conflicts[0]}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {data.routes.map((route) => {
          const badge = STATUS_BADGES[route.verification_status] || STATUS_BADGES.unverified_reference;
          const BadgeIcon = badge.Icon;

          return (
            <div
              key={route.id || route.route_id}
              className="rounded-xl bg-[#060A10] border border-white/[0.08] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#C7AD85]">
                    {route.route_id}
                    {route.is_duplicate_of ? ` (Duplicate of ${route.is_duplicate_of})` : ''}
                  </span>
                  <h4 className="text-sm font-medium text-[#F5F2EA]">{route.route_name}</h4>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${badge.className}`}
                >
                  <BadgeIcon className="w-3 h-3" />
                  {badge.label}
                </span>
              </div>

              <div className="space-y-2.5">
                {route.legs?.map((leg) => (
                  <div
                    key={`${route.route_id}-leg-${leg.leg_no}`}
                    className="rounded-lg bg-white/[0.02] border border-white/[0.06] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#E5E7EB]">
                        Leg {leg.leg_no}: {leg.from} &rarr; {leg.to}
                      </span>
                      <span className="text-[11px] text-[#9BA3B2]">{leg.duration_hours} hrs est.</span>
                    </div>

                    <div className="space-y-1.5">
                      {leg.options?.map((opt) => (
                        <div
                          key={opt.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs py-1 border-t border-white/[0.05] first:border-t-0"
                        >
                          <div className="text-[#B8BEC7]">
                            <span className="text-[#F5F2EA] font-medium">{opt.mode}</span>
                            <span className="text-[#9BA3B2]"> &bull; {opt.class_or_type}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[#C7AD85]">
                              &#8377;{opt.price_min_inr.toLocaleString('en-IN')}
                              {opt.price_max_inr !== opt.price_min_inr
                                ? `–₹${opt.price_max_inr.toLocaleString('en-IN')}`
                                : ''}{' '}
                              <span className="text-[10px] text-[#9BA3B2]">{opt.price_unit}</span>
                            </span>
                            {getSafeExternalUrl(opt.source?.url) && (
                              <a
                                href={getSafeExternalUrl(opt.source.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={opt.source.domain}
                                className="text-[#9BA3B2] hover:text-[#C7AD85] inline-flex items-center gap-0.5 text-[10px]"
                              >
                                <span>{opt.source.domain}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
