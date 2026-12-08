import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Train, X, Search, Radio, Clock, MapPin, RefreshCw, Calendar
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { AtelierStatusDot } from '../../features/ai-studio/components/StudioPrimitives';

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
        y: 18,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, modalRef);
    return () => ctx.revert();
  }, [isOpen, reducedMotion]);

  if (!isOpen) return null;

  const timeline = liveStatus?.timeline || [];
  const ls = liveStatus?.live_status || {};
  const currentStationDisplay =
    liveStatus?.current_station || ls.current_station_name || ls.current_station_code || '';
  const runningStatusDisplay =
    liveStatus?.running_status || ls.delay_text || ls.status || 'On Time';
  const runningDaysDisplay = Array.isArray(liveStatus?.runs_on)
    ? liveStatus.runs_on
    : Array.isArray(liveStatus?.weekly_running_days)
    ? liveStatus.weekly_running_days.filter((wd) => wd.runs).map((wd) => wd.day)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm font-atelier-sans"
      role="dialog"
      aria-modal="true"
      aria-label="Live Train Running Status"
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl rounded-[2px] bg-[#0B100D]/95 border border-[#C4A77D]/30 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#C4A77D]/16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[2px] bg-[#142219] border border-[#C4A77D]/30 flex items-center justify-center">
              <Radio className="w-4 h-4 text-[#C4A77D]" />
            </div>
            <div>
              <h3 className="font-atelier text-2xl font-light text-[#F1F3ED]">
                Live Rail <span className="italic text-[#C4A77D]">Telemetry</span>
              </h3>
              <p className="text-[10.5px] font-mono text-[#8E9B90]">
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
            className="p-2 rounded-[2px] border border-[#C4A77D]/20 text-[#8E9B90] hover:text-[#F1F3ED] cursor-pointer"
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
          className="px-6 py-3 bg-[#111A14]/80 border-b border-[#C4A77D]/16 flex items-center gap-2.5"
        >
          <div className="relative flex-1">
            <Train className="w-4 h-4 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={trainQuery}
              onChange={(e) => setTrainQuery(e.target.value)}
              placeholder="Enter train number (e.g. 12005, 22824)..."
              className="atelier-input w-full h-10 pl-9 pr-3 text-xs font-mono tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="atelier-btn-ivory px-5 h-10 inline-flex items-center gap-1.5 cursor-pointer"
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
        <div className="p-6 overflow-y-auto space-y-5">
          {isLoading ? (
            <div className="space-y-2.5" aria-busy="true">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-14 rounded-[2px] bg-[#142219]/60 animate-pulse" />
              ))}
            </div>
          ) : !liveStatus ? (
            <div className="p-8 text-center text-xs text-[#8E9B90]">
              Enter a train number above to inspect live route progress and station halts.
            </div>
          ) : (
            <>
              {/* Train Summary Banner */}
              <div className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/25 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono tabular-nums uppercase tracking-[0.2em] text-[#C4A77D]">
                    Train #{liveStatus.train_number}
                  </span>
                  <h4 className="font-atelier text-xl font-normal text-[#F1F3ED] mt-0.5">
                    {liveStatus.train_name}
                  </h4>
                  {currentStationDisplay && (
                    <p className="text-xs text-[#91B39A] mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Current Position: {currentStationDisplay}</span>
                    </p>
                  )}
                </div>

                <div className="text-right space-y-1.5">
                  <AtelierStatusDot
                    tone="live"
                    label={runningStatusDisplay}
                  />
                  {Array.isArray(runningDaysDisplay) && runningDaysDisplay.length > 0 && (
                    <div className="flex items-center justify-end gap-1 text-[10px] font-mono text-[#8E9B90]">
                      <Calendar className="w-3 h-3 text-[#C4A77D]" />
                      <span>{runningDaysDisplay.join(' • ')}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Stop-by-Stop Timeline */}
              <div className="relative pl-6 space-y-3 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-[#C4A77D]/25">
                {timeline.map((stop, idx) => {
                  const isCurrent =
                    Boolean(stop.is_current) ||
                    stop.status === 'At Station' ||
                    idx === liveStatus.current_station_index;
                  const isDeparted = Boolean(stop.is_completed) || stop.status === 'Departed';
                  const stopStatus = stop.status || (isCurrent ? 'At Station' : isDeparted ? 'Departed' : 'Scheduled');
                  const stopArrival =
                    stop.expected_arrival ||
                    stop.actual_arr ||
                    stop.scheduled_arr ||
                    stop.arrival_time ||
                    stop.departure_time ||
                    '—';
                  return (
                    <div
                      key={`${stop.station_code}-${idx}`}
                      className={`relative p-3.5 rounded-[2px] border transition-colors ${
                        isCurrent
                          ? 'bg-[#142219] border-[#C4A77D]/60'
                          : 'bg-[#111A14]/75 border-[#C4A77D]/14'
                      }`}
                    >
                      <span
                        className={`absolute -left-[18px] top-4 w-2.5 h-2.5 rotate-45 border ${
                          isCurrent
                            ? 'bg-[#C4A77D] border-[#0B100D]'
                            : isDeparted
                            ? 'bg-[#315B40] border-[#91B39A]'
                            : 'bg-[#0B100D] border-[#C4A77D]/40'
                        }`}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-semibold text-[#C4A77D]">
                              {stop.station_code}
                            </span>
                            <span className="text-xs font-medium text-[#F1F3ED]">
                              {stop.station_name}
                            </span>
                            {isCurrent && (
                              <AtelierStatusDot tone="standby" label="Live Here" />
                            )}
                          </div>
                          <p className="text-[10.5px] font-mono tabular-nums text-[#8E9B90] mt-0.5">
                            Day {stop.day_count || 1} • Platform {stop.platform || 'TBD'}
                          </p>
                        </div>

                        <div className="text-right font-mono tabular-nums text-xs">
                          <span className="text-[#F1F3ED] flex items-center justify-end gap-1">
                            <Clock className="w-3 h-3 text-[#91B39A]" />
                            {stopArrival}
                          </span>
                          <span className="text-[10px] text-[#8E9B90]">{stopStatus}</span>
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
