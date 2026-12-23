import React, { useEffect, useMemo } from 'react';
import { Check, LayoutGrid, Train, Plane, Bus, Ship, X } from 'lucide-react';
import { formatDuration } from '../../data/routeExplorerData';

const MODE_ICONS = {
  rail: Train,
  air: Plane,
  road: Bus,
  transit: Ship,
};

/**
 * Interactive Route Comparison Matrix comparing 2-4 selected multimodal routes
 * strictly on verified fields returned by the backend.
 */
export default function RouteComparisonModal({
  isOpen,
  onClose,
  routes = [],
  comparedIds = [],
  onToggleCompare,
  onSelectRoute,
  onBookRoute,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const comparedRoutes = useMemo(() => {
    const selected = routes.filter((r) => comparedIds.includes(r.id));
    if (selected.length > 0) return selected.slice(0, 4);
    return routes.slice(0, 3);
  }, [routes, comparedIds]);

  const bestStats = useMemo(() => {
    if (comparedRoutes.length === 0) return {};
    const minFare = Math.min(...comparedRoutes.map((r) => Number(r.estimatedCostInr || Infinity)));
    const minDur = Math.min(...comparedRoutes.map((r) => Number(r.totalDurationMin || Infinity)));
    const minTransfers = Math.min(...comparedRoutes.map((r) => Number(r.transfersCount ?? Math.max(0, r.legs.length - 1))));
    return { minFare, minDur, minTransfers };
  }, [comparedRoutes]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Route Comparison Matrix"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-5xl max-h-[88dvh] rounded-[4px] bg-[#0B120E] border border-[#C4A77D]/30 shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden font-atelier-sans">
        {/* Header */}
        <div className="px-5 py-4 bg-[#080C0A] border-b border-[#C4A77D]/18 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="w-4 h-4 text-[#C4A77D]" />
            <div>
              <h2 className="font-atelier text-2xl font-normal text-[#F1F3ED]">
                Route Comparison Matrix
              </h2>
              <p className="text-[11px] font-mono text-[#8E9B90]">
                Side-by-side comparison of verified fares, durations, transfers &amp; schedules
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison matrix"
            className="p-2 rounded-[2px] border border-[#C4A77D]/20 text-[#8E9B90] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Route Selector Strip */}
        {routes.length > 0 && (
          <div className="px-5 py-3 bg-[#0E1511] border-b border-[#C4A77D]/14 flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#8E9B90] mr-1">
              Routes ({comparedRoutes.length}/4):
            </span>
            {routes.slice(0, 8).map((r) => {
              const active = comparedRoutes.some((c) => c.id === r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onToggleCompare?.(r.id)}
                  className={`px-2.5 py-1 rounded-[2px] border text-[10.5px] font-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#142219] border-[#C4A77D] text-[#C4A77D]'
                      : 'bg-transparent border-white/12 text-[#8E9B90] hover:text-white'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  <span className="truncate max-w-[170px]">{r.provider || r.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Matrix Body */}
        <div className="p-5 overflow-auto aveora-scroll flex-1">
          {comparedRoutes.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-atelier text-xl text-[#F1F3ED]">No Routes to Compare</p>
              <p className="text-xs text-[#8E9B90]">
                Search for a route between an origin and destination first, then select routes to compare.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C4A77D]/20">
                    <th className="py-3 px-3 text-[10px] font-mono uppercase tracking-[0.18em] text-[#8E9B90] w-40">
                      Attribute
                    </th>
                    {comparedRoutes.map((r) => {
                      const ModeIcon = MODE_ICONS[r.mode] || Train;
                      return (
                        <th key={r.id} className="py-3 px-4 min-w-[200px] align-top">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#C4A77D] mb-1">
                            <ModeIcon className="w-3.5 h-3.5" />
                            <span>{r.badge}</span>
                          </div>
                          <div className="font-atelier text-lg font-normal text-[#F1F3ED]">
                            {r.provider}
                          </div>
                          <div className="text-[11px] font-mono text-[#8E9B90] mt-0.5">
                            {r.serviceNumber !== 'SVC' ? `#${r.serviceNumber}` : r.categoryTag}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] font-mono">
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Fare
                    </td>
                    {comparedRoutes.map((r) => {
                      const isBest = Number(r.estimatedCostInr) === bestStats.minFare;
                      return (
                        <td key={r.id} className="py-3 px-4">
                          <span className={`text-sm font-semibold ${isBest ? 'text-[#C4A77D]' : 'text-[#F1F3ED]'}`}>
                            ₹{Number(r.estimatedCostInr || 0).toLocaleString('en-IN')}
                          </span>
                          {isBest && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-[#C4A77D]/15 text-[9px] text-[#C4A77D]">
                              LOWEST
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Duration
                    </td>
                    {comparedRoutes.map((r) => {
                      const isBest = Number(r.totalDurationMin) === bestStats.minDur;
                      return (
                        <td key={r.id} className="py-3 px-4">
                          <span className={isBest ? 'text-[#91B39A] font-semibold' : 'text-[#F1F3ED]'}>
                            {formatDuration(r.totalDurationMin)}
                          </span>
                          {isBest && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-[#91B39A]/15 text-[9px] text-[#91B39A]">
                              FASTEST
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Transfers
                    </td>
                    {comparedRoutes.map((r) => {
                      const transfers = r.transfersCount ?? Math.max(0, r.legs.length - 1);
                      const isBest = transfers === bestStats.minTransfers;
                      return (
                        <td key={r.id} className="py-3 px-4 text-[#F1F3ED]">
                          {transfers === 0 ? 'Direct (0)' : `${transfers} transfer(s)`}
                          {isBest && transfers === 0 && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-[#91B39A]/15 text-[9px] text-[#91B39A]">
                              DIRECT
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Departure
                    </td>
                    {comparedRoutes.map((r) => (
                      <td key={r.id} className="py-3 px-4 text-[#F1F3ED]">
                        <div>{r.origin?.city || r.origin?.code}</div>
                        <div className="text-[11px] text-[#8E9B90]">{r.departureTime || '—'}</div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Arrival
                    </td>
                    {comparedRoutes.map((r) => (
                      <td key={r.id} className="py-3 px-4 text-[#F1F3ED]">
                        <div>{r.destination?.city || r.destination?.code}</div>
                        <div className="text-[11px] text-[#8E9B90]">{r.arrivalTime || '—'}</div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Distance &amp; Status
                    </td>
                    {comparedRoutes.map((r) => (
                      <td key={r.id} className="py-3 px-4 text-[#8E9B90]">
                        <div>{r.totalDistanceKm} km</div>
                        <div className="text-[11px] text-[#91B39A]">{r.availability || 'Available'}</div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-[10.5px] uppercase tracking-[0.14em] text-[#8E9B90]">
                      Action
                    </td>
                    {comparedRoutes.map((r) => (
                      <td key={r.id} className="py-3 px-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectRoute?.(r.id);
                              onClose?.();
                            }}
                            className="px-3 py-1.5 rounded-[2px] border border-[#C4A77D]/40 text-[#C4A77D] hover:bg-[#142219] text-[10.5px] uppercase tracking-[0.12em] cursor-pointer"
                          >
                            Focus Globe
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectRoute?.(r.id);
                              onClose?.();
                              onBookRoute?.(r);
                            }}
                            className="px-3 py-1.5 rounded-[2px] bg-[#C4A77D] hover:bg-[#d3b992] text-[#080C0A] font-semibold text-[10.5px] uppercase tracking-[0.12em] cursor-pointer"
                          >
                            Book
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
