import React from 'react';
import { ArrowRight, Bus, Car, Plane, Repeat, ShieldCheck, Train } from 'lucide-react';

function LegModeIcon({ mode, className = 'w-3.5 h-3.5' }) {
  const m = String(mode || '').toLowerCase();
  if (m === 'flight' || m === 'air') return <Plane className={className} />;
  if (m === 'train' || m === 'rail') return <Train className={className} />;
  if (m === 'cab' || m === 'taxi') return <Car className={className} />;
  if (m === 'transfer') return <Repeat className={className} />;
  return <Bus className={className} />;
}

function formatDuration(mins) {
  const m = Number(mins) || 0;
  if (!m) return null;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function JourneyTimeline({ service }) {
  const stops = Array.isArray(service?.stops) ? service.stops : [];
  const legs = Array.isArray(service?.legs) ? service.legs : [];

  return (
    <section className="rounded-lg bg-[#0B111A] border border-white/[0.08] p-5 sm:p-6 space-y-6">
      {/* Multi-Leg Connection & Transfer Breakdown (when present) */}
      {legs.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-white">Connection &amp; Transfer Segments</h2>
            <span className="text-xs text-[#8E96A3]">{legs.length} segments</span>
          </div>

          <div className="space-y-2.5">
            {legs.map((leg, idx) => {
              const dur = formatDuration(leg.durationMinutes ?? leg.duration_minutes);
              const dep = leg.departureTime || leg.departure_time;
              const arr = leg.arrivalTime || leg.arrival_time;
              const isTransfer = String(leg.mode || '').toLowerCase() === 'transfer';

              return (
                <div
                  key={leg.legOrder ?? idx}
                  className={`p-3.5 rounded-md border transition-colors ${
                    isTransfer
                      ? 'bg-[#121611] border-[#C7AD85]/25'
                      : 'bg-[#070B11] border-white/[0.07] hover:border-white/[0.15]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C7AD85] capitalize">
                        <LegModeIcon mode={leg.mode} className="w-3.5 h-3.5" />
                        <span>
                          Leg {leg.legOrder ?? idx + 1} &middot; {leg.mode}
                        </span>
                      </div>
                      <h3 className="text-xs font-medium text-white">
                        {leg.serviceName || leg.service_name}
                      </h3>
                      <p className="text-[11.5px] text-[#9BA3B2] flex flex-wrap items-center gap-1.5">
                        <span>{leg.from}</span>
                        <ArrowRight className="w-3 h-3 text-[#8E96A3] shrink-0" />
                        <span>{leg.to}</span>
                      </p>
                    </div>

                    {(dep || arr || dur) && (
                      <div className="text-right shrink-0 font-mono text-[11px] space-y-0.5">
                        {(dep || arr) && (
                          <div className="text-white">
                            {dep || '—'} &rarr; {arr || '—'}
                          </div>
                        )}
                        {dur && <div className="text-[#8E96A3]">{dur}</div>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Vertical Boarding / Intermediate / Dropping Journey Timeline */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-white">Journey Route &amp; Stops</h2>
          {stops.length > 0 && (
            <span className="text-xs text-[#8E96A3]">
              {stops.length} {stops.length === 1 ? 'stop' : 'stops'}
            </span>
          )}
        </div>

        {stops.length === 0 ? (
          <p className="text-xs text-[#8E96A3]">
            Detailed intermediate stop timings are not published for this service.
          </p>
        ) : (
          <ol className="relative space-y-0">
            {stops.map((stop, idx) => {
              const isOrigin = idx === 0;
              const isDestination = idx === stops.length - 1;
              const roleLabel = isOrigin
                ? 'Boarding'
                : isDestination
                ? 'Dropping'
                : 'Intermediate stop';

              return (
                <li
                  key={stop.id || stop.stop_order || idx}
                  className="relative flex items-start justify-between gap-4 pb-5 last:pb-0 group"
                >
                  {/* Vertical Route Connector Line */}
                  {!isDestination && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[7px] top-[18px] bottom-0 w-px bg-gradient-to-b from-[#C7AD85]/55 via-white/[0.15] to-white/[0.15]"
                    />
                  )}

                  {/* Left Marker + Stop Name */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`mt-1 shrink-0 rounded-full transition-transform motion-safe:group-hover:scale-110 ${
                        isOrigin
                          ? 'w-[15px] h-[15px] bg-[#C7AD85] ring-4 ring-[#C7AD85]/15'
                          : isDestination
                          ? 'w-[15px] h-[15px] bg-[#91B39A] ring-4 ring-[#91B39A]/15'
                          : 'w-[9px] h-[9px] ml-[3px] mr-[3px] mt-[6px] bg-[#0B111A] border-2 border-[#C7AD85]/65'
                      }`}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm leading-snug ${
                            isOrigin || isDestination
                              ? 'font-medium text-white'
                              : 'font-normal text-[#D1D5DB]'
                          }`}
                        >
                          {stop.stop_name}
                        </span>
                        {(isOrigin || isDestination) && (
                          <span
                            className={`text-[10.5px] font-medium ${
                              isOrigin ? 'text-[#C7AD85]' : 'text-[#91B39A]'
                            }`}
                          >
                            {roleLabel}
                          </span>
                        )}
                      </div>
                      {stop.stop_city && (
                        <p className="text-xs text-[#8E96A3]">{stop.stop_city}</p>
                      )}
                    </div>
                  </div>

                  {/* Right Arrival / Departure Times (only fields returned by backend) */}
                  <div className="text-right shrink-0 font-mono text-[11.5px] tabular-nums space-y-0.5">
                    {stop.arrival_time && (
                      <div className={isDestination ? 'text-white font-semibold' : 'text-[#9BA3B2]'}>
                        Arr {stop.arrival_time}
                      </div>
                    )}
                    {stop.departure_time && (
                      <div className={isOrigin ? 'text-[#C7AD85] font-semibold' : 'text-[#D1D5DB]'}>
                        Dep {stop.departure_time}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Cancellation Policy */}
      {service?.cancellation_policy && (
        <div className="pt-4 border-t border-white/[0.08] flex items-start gap-2.5 text-xs text-[#9BA3B2] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
          <span>{service.cancellation_policy}</span>
        </div>
      )}
    </section>
  );
}
