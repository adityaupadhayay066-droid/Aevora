import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Train, X, Search, Radio, Clock, MapPin, RefreshCw, Calendar
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

/**
 * Live Train Tracking Modal / Drawer displaying live running status,
 * current station marker, platform numbers, and stop-by-stop timeline.
 */
export default function LiveTrainTrackerModal({
  isOpen,
  onClose,
  liveStatus,
  isLoading,
  defaultTrainNumber = '12005',
  onFetchStatus,
}) {
  const [trainQuery, setTrainQuery] = useState(defaultTrainNumber);
  const modalRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    setTrainQuery(defaultTrainNumber || '12005');
  }, [defaultTrainNumber]);

  useEffect(() => {
    if (!isOpen || reducedMotion || !modalRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(modalRef.current, {
        y: 20,
        opacity: 0,
        duration: 0.35,
        ease: 'power3.out',
      });
    }, modalRef);
    return () => ctx.revert();
  }, [isOpen, reducedMotion]);

  if (!isOpen) return null;

  const timeline = liveStatus?.timeline || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Live Train Running Status"
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl rounded-2xl bg-[#0B100D]/95 border border-[#C4A77D]/35 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#315B40]/35 border border-[#315B40]/60 flex items-center justify-center">
              <Radio className="w-4 h-4 text-[#C4A77D] animate-pulse" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#F1F3ED]">
                Live Train Telemetry & Running Status
              </h3>
              <p className="text-[11px] font-mono text-[#8F9E93]">
                {liveStatus?.source === 'live'
                  ? 'Connected to Express Live Rail Feed'
                  : 'Simulated Telemetry Fallback (Offline Mode)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close live tracker"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#A6B1A7] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Train Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trainQuery.trim()) onFetchStatus?.(trainQuery.trim());
          }}
          className="px-5 py-3 bg-[#111A14]/70 border-b border-white/10 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Train className="w-4 h-4 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={trainQuery}
              onChange={(e) => setTrainQuery(e.target.value)}
              placeholder="Enter train number (e.g. 12005, 22824)..."
              className="glass-input w-full h-10 pl-9 pr-3 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-4 h-10 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] flex items-center gap-1.5 cursor-pointer"
          >
            {isLoading ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Track</span>
          </button>
        </form>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {isLoading ? (
            <div className="space-y-2.5" aria-busy="true">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-14 rounded-xl bg-white/5 animate-pulse" />
              ))}
            </div>
          ) : !liveStatus ? (
            <div className="p-8 text-center text-xs text-[#8F9E93]">
              Enter a train number above to inspect real-time route progress and station stops.
            </div>
          ) : (
            <>
              {/* Train Summary Banner */}
              <div className="p-4 rounded-xl bg-[#17221A]/85 border border-[#C4A77D]/30 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A77D]">
                    Train #{liveStatus.train_number}
                  </span>
                  <h4 className="font-display text-sm sm:text-base font-bold text-[#F1F3ED]">
                    {liveStatus.train_name}
                  </h4>
                  {liveStatus.current_station && (
                    <p className="text-xs text-[#91B39A] mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Current Position: {liveStatus.current_station}</span>
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <span className="inline-block px-2.5 py-1 rounded-full bg-[#315B40]/40 border border-[#91B39A]/40 text-xs font-mono text-[#F1F3ED]">
                    {liveStatus.running_status || 'On Time'}
                  </span>
                  {Array.isArray(liveStatus.runs_on) && (
                    <div className="flex items-center justify-end gap-1 mt-1.5 text-[10px] font-mono text-[#8F9E93]">
                      <Calendar className="w-3 h-3 text-[#C4A77D]" />
                      <span>{liveStatus.runs_on.join(' • ')}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Stop-by-Stop Timeline */}
              <div className="relative pl-6 space-y-3 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-white/10">
                {timeline.map((stop, idx) => {
                  const isCurrent = stop.status === 'At Station' || idx === liveStatus.current_station_index;
                  const isDeparted = stop.status === 'Departed';
                  return (
                    <div
                      key={`${stop.station_code}-${idx}`}
                      className={`relative p-3 rounded-xl border transition-colors ${
                        isCurrent
                          ? 'bg-[#17221A] border-[#C4A77D]/60'
                          : 'bg-[#111A14]/75 border-white/10'
                      }`}
                    >
                      {/* Node dot */}
                      <span
                        className={`absolute -left-[19px] top-4 w-3 h-3 rounded-full border-2 ${
                          isCurrent
                            ? 'bg-[#C4A77D] border-[#0B100D] ring-4 ring-[#C4A77D]/25'
                            : isDeparted
                            ? 'bg-[#315B40] border-[#91B39A]'
                            : 'bg-[#111A14] border-white/30'
                        }`}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-[#C4A77D]">
                              {stop.station_code}
                            </span>
                            <span className="text-xs font-semibold text-[#F1F3ED]">
                              {stop.station_name}
                            </span>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full bg-[#C4A77D]/20 text-[9.5px] font-mono text-[#C4A77D]">
                                LIVE HERE
                              </span>
                            )}
                          </div>
                          <p className="text-[10.5px] font-mono text-[#8F9E93] mt-0.5">
                            Day {stop.day_count || 1} • Platform {stop.platform || 'TBD'}
                          </p>
                        </div>

                        <div className="text-right font-mono text-xs">
                          <span className="text-[#F1F3ED] flex items-center justify-end gap-1">
                            <Clock className="w-3 h-3 text-[#91B39A]" />
                            {stop.expected_arrival || stop.arrival_time || stop.departure_time || '—'}
                          </span>
                          <span className="text-[10px] text-[#8F9E93]">{stop.status || 'Scheduled'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
