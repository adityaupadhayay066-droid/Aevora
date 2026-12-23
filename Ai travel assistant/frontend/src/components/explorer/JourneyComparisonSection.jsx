import React, { useMemo } from 'react';
import Container from '../ui/Container';
import { formatDuration } from '../../data/routeExplorerData';

/**
 * 06 / Dedicated Journey Comparison Workspace (Warm Ivory #F1EBDD)
 */
export default function JourneyComparisonSection({
  routes = [],
  comparedIds = [],
  onSelectRoute,
  onBookRoute,
}) {
  const comparedRoutes = useMemo(() => {
    const picked = routes.filter((r) => comparedIds.includes(r.id));
    if (picked.length > 0) return picked.slice(0, 4);
    return routes.slice(0, 3);
  }, [routes, comparedIds]);

  const highlights = useMemo(() => {
    if (comparedRoutes.length === 0) return {};
    return {
      minFare: Math.min(...comparedRoutes.map((r) => Number(r.estimatedCostInr || Infinity))),
      minDuration: Math.min(...comparedRoutes.map((r) => Number(r.totalDurationMin || Infinity))),
    };
  }, [comparedRoutes]);

  return (
    <section
      id="comparison-workspace"
      className="bg-[#F1EBDD] text-[#14231C] py-16 sm:py-24 border-b border-[#14231C]/15"
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[10px] uppercase tracking-[0.28em] text-[#26352A] font-semibold block mb-2">
              Comparison Workspace
            </span>
            <h2 className="font-atelier text-3xl sm:text-5xl text-[#14231C] font-normal">
              Compare <span className="italic">Selected Journeys.</span>
            </h2>
          </div>
          <p className="text-xs font-mono text-[#26352A]">
            Showing {comparedRoutes.length} verified journey(s) side-by-side
          </p>
        </div>

        {comparedRoutes.length === 0 ? (
          <div className="p-10 rounded-[2px] border border-[#14231C]/15 bg-[#D8C9AB]/30 text-center text-sm text-[#26352A]">
            Select &ldquo;Compare&rdquo; on any journey result above to inspect fares, durations, transfers, and schedules side-by-side.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#14231C]/20 rounded-[2px] bg-[#F1EBDD]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#14231C]/20 bg-[#D8C9AB]/40">
                  <th className="py-4 px-4 text-[10px] font-mono uppercase tracking-[0.2em] text-[#26352A] w-44">
                    Attribute
                  </th>
                  {comparedRoutes.map((r) => (
                    <th key={r.id} className="py-4 px-5 min-w-[210px] align-top">
                      <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#26352A] block mb-1">
                        {r.badge}
                      </span>
                      <span className="font-atelier text-2xl font-normal text-[#14231C] block">
                        {r.provider}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#14231C]/12 font-mono">
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Fare</td>
                  {comparedRoutes.map((r) => {
                    const isBest = Number(r.estimatedCostInr) === highlights.minFare;
                    return (
                      <td key={r.id} className="py-3.5 px-5">
                        <span className="text-base font-semibold text-[#14231C]">
                          ₹{Number(r.estimatedCostInr || 0).toLocaleString('en-IN')}
                        </span>
                        {isBest && (
                          <span className="ml-2 px-2 py-0.5 rounded-[2px] bg-[#14231C] text-[#BDA77E] text-[9px]">
                            LOWEST
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Duration</td>
                  {comparedRoutes.map((r) => {
                    const isBest = Number(r.totalDurationMin) === highlights.minDuration;
                    return (
                      <td key={r.id} className="py-3.5 px-5 text-[#14231C]">
                        {formatDuration(r.totalDurationMin)}
                        {isBest && (
                          <span className="ml-2 px-2 py-0.5 rounded-[2px] bg-[#26352A] text-[#F1EBDD] text-[9px]">
                            FASTEST
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Departure</td>
                  {comparedRoutes.map((r) => (
                    <td key={r.id} className="py-3.5 px-5 text-[#14231C]">
                      {r.origin?.city} ({r.origin?.code}) &bull; {r.departureTime || '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Arrival</td>
                  {comparedRoutes.map((r) => (
                    <td key={r.id} className="py-3.5 px-5 text-[#14231C]">
                      {r.destination?.city} ({r.destination?.code}) &bull; {r.arrivalTime || '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Transfers</td>
                  {comparedRoutes.map((r) => {
                    const t = r.transfersCount ?? Math.max(0, r.legs.length - 1);
                    return (
                      <td key={r.id} className="py-3.5 px-5 text-[#14231C]">
                        {t === 0 ? 'Direct (0)' : `${t} Transfer(s)`}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Availability</td>
                  {comparedRoutes.map((r) => (
                    <td key={r.id} className="py-3.5 px-5 text-[#26352A]">
                      {r.availability || 'Available'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-4 uppercase text-[10.5px] text-[#26352A]">Action</td>
                  {comparedRoutes.map((r) => (
                    <td key={r.id} className="py-3.5 px-5">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectRoute?.(r.id);
                            document.getElementById('map-discovery')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-3 py-1.5 rounded-[2px] border border-[#14231C]/30 hover:border-[#14231C] text-[#14231C] text-[10px] uppercase cursor-pointer"
                        >
                          Map
                        </button>
                        <button
                          type="button"
                          onClick={() => onBookRoute?.(r, r.availableClasses?.[0] || '3A')}
                          className="px-3.5 py-1.5 rounded-[2px] bg-[#14231C] hover:bg-[#26352A] text-[#F1EBDD] text-[10px] font-semibold uppercase cursor-pointer"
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
      </Container>
    </section>
  );
}
