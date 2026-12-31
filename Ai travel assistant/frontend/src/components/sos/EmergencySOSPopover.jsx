import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  CheckCircle2,
  Crosshair,
  HeartPulse,
  HelpCircle,
  Loader2,
  MapPin,
  PhoneCall,
  Radio,
  ShieldAlert,
  Train,
  X,
} from 'lucide-react';
import { getSafeExternalUrl } from '../../utils/safeUrl';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../services/api/dashboardApi';

const INCIDENT_TYPES = [
  { id: 'medical', label: 'Medical Emergency', icon: HeartPulse },
  { id: 'security', label: 'Safety Threat', icon: ShieldAlert },
  { id: 'stranded', label: 'Stranded / Missed', icon: Train },
  { id: 'assistance', label: 'Urgent Help', icon: HelpCircle },
];

const HOLD_DURATION_SEC = 2.0;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function EmergencySOSPopover({
  isOpen,
  onClose,
  anchorEl = null,
  anchorRect = null,
}) {
  const { user } = useAuth();
  const panelRef = useRef(null);
  const progressBarRef = useRef(null);
  const holdTweenRef = useRef(null);
  const isHoldingRef = useRef(false);

  const [incidentType, setIncidentType] = useState('medical');
  const [note, setNote] = useState('');
  const [trainInfo, setTrainInfo] = useState('');
  const [berthSeat, setBerthSeat] = useState('');
  const [phase, setPhase] = useState('ready'); // ready | dispatching | dispatched | error
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);

  // Verified telemetry state
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [activeBooking, setActiveBooking] = useState(null);
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [savedSosContacts, setSavedSosContacts] = useState([]);

  // GPS state
  const [gpsStatus, setGpsStatus] = useState('idle'); // idle | locating | locked | denied
  const [coords, setCoords] = useState(null);

  // Dispatch response / error
  const [dispatchResult, setDispatchResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolvedDone, setResolvedDone] = useState(false);

  // Dynamic viewport-safe anchored position
  const [popoverStyle, setPopoverStyle] = useState(null);

  const computePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;

    let rect = anchorRect;
    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function' && document.contains(anchorEl)) {
      rect = anchorEl.getBoundingClientRect();
    }

    if (isMobile) {
      const top = rect ? Math.min(Math.max(rect.bottom + 8, 60), vh - 220) : 70;
      setPopoverStyle({
        position: 'fixed',
        top: `${Math.round(top)}px`,
        right: '12px',
        width: 'min(calc(100vw - 24px), 296px)',
        maxHeight: `calc(100vh - ${Math.round(top + 16)}px)`,
      });
      return;
    }

    const panelWidth = 290;
    if (rect) {
      const top = Math.min(Math.max(rect.bottom + 8, 64), vh - 260);
      const rawRight = vw - rect.right;
      const clampedRight = Math.max(12, Math.min(rawRight, vw - panelWidth - 12));
      setPopoverStyle({
        position: 'fixed',
        top: `${Math.round(top)}px`,
        right: `${Math.round(clampedRight)}px`,
        width: `${panelWidth}px`,
        maxHeight: `calc(100vh - ${Math.round(top + 16)}px)`,
      });
    } else {
      setPopoverStyle({
        position: 'fixed',
        top: '70px',
        right: '24px',
        width: `${panelWidth}px`,
        maxHeight: 'calc(100vh - 86px)',
      });
    }
  }, [anchorEl, anchorRect]);

  useEffect(() => {
    if (!isOpen) return undefined;
    computePosition();
    window.addEventListener('resize', computePosition);
    window.addEventListener('scroll', computePosition, { passive: true });
    return () => {
      window.removeEventListener('resize', computePosition);
      window.removeEventListener('scroll', computePosition);
    };
  }, [isOpen, computePosition]);

  // GSAP entrance animation
  useEffect(() => {
    if (!isOpen || !panelRef.current) return;
    if (prefersReducedMotion()) {
      gsap.set(panelRef.current, { opacity: 1, y: 0, scale: 1 });
      return;
    }
    gsap.fromTo(
      panelRef.current,
      { y: -10, opacity: 0, scale: 0.97 },
      {
        y: 0,
        opacity: 1,
        scale: 1,
        duration: 0.25,
        ease: 'power3.out',
        transformOrigin: 'top right',
        clearProps: 'transform',
      }
    );
  }, [isOpen]);

  // Reset state & load verified telemetry when opened
  useEffect(() => {
    if (!isOpen) {
      if (holdTweenRef.current) {
        holdTweenRef.current.kill();
        holdTweenRef.current = null;
      }
      isHoldingRef.current = false;
      setIsHolding(false);
      setHoldProgress(0);
      return;
    }

    setPhase('ready');
    setDispatchResult(null);
    setErrorMessage('');
    setResolvedDone(false);
    setHoldProgress(0);
    if (progressBarRef.current) {
      gsap.set(progressBarRef.current, { width: '0%' });
    }

    if (!user) {
      setActiveBooking(null);
      setRecoveryPhone('');
      return;
    }

    let cancelled = false;
    setTelemetryLoading(true);
    Promise.allSettled([
      dashboardApi.getBookings({ page: 1, limit: 1 }),
      dashboardApi.getSecuritySettings(),
    ])
      .then(([bookingsRes, secRes]) => {
        if (cancelled) return;
        if (bookingsRes.status === 'fulfilled') {
          const first = bookingsRes.value?.bookings?.[0] || null;
          setActiveBooking(first);
          if (first) {
            const initialTrain = [first.train_number, first.train_name].filter(Boolean).join(' - ');
            setTrainInfo((prev) => prev || initialTrain);
            const firstPax = Array.isArray(first.passengers) ? first.passengers[0] : null;
            const seatParts = [
              firstPax?.seat_number || firstPax?.berth_number,
              firstPax?.berth_preference && firstPax.berth_preference !== 'No Preference'
                ? firstPax.berth_preference
                : null,
              firstPax?.seat_preference && firstPax.seat_preference !== 'No Preference'
                ? firstPax.seat_preference
                : null,
              !firstPax && first.berth_preference && first.berth_preference !== 'No Preference'
                ? first.berth_preference
                : null,
              !firstPax && first.seat_preference && first.seat_preference !== 'No Preference'
                ? first.seat_preference
                : null,
              first.travel_class ? `Class ${first.travel_class}` : null,
            ].filter(Boolean);
            if (seatParts.length > 0) {
              const initialSeat = Array.from(new Set(seatParts)).join(' / ');
              setBerthSeat((prev) => prev || initialSeat);
            }
          }
        }
        if (secRes.status === 'fulfilled') {
          const phone = secRes.value?.settings?.recovery_phone || '';
          const contacts = Array.isArray(secRes.value?.settings?.emergency_contacts)
            ? secRes.value.settings.emergency_contacts
            : [];
          setRecoveryPhone(phone);
          setSavedSosContacts(contacts);
        }
      })
      .finally(() => {
        if (!cancelled) setTelemetryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, user]);

  // Escape & outside pointerdown dismissal (blocked during active dispatch)
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && phase !== 'dispatching') {
        e.preventDefault();
        onClose();
      }
    };

    const handlePointerDown = (e) => {
      if (phase === 'dispatching') return;
      const target = e.target;
      if (panelRef.current && panelRef.current.contains(target)) return;
      if (anchorEl && anchorEl.contains && anchorEl.contains(target)) return;
      onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, phase, onClose, anchorEl]);

  const emergencyContact = useMemo(() => {
    const primaryPhone = user?.phone || user?.phone_number || recoveryPhone || '';
    const extraNumbers = savedSosContacts.map((c) => c?.phone).filter(Boolean);
    const merged = Array.from(new Set([primaryPhone, ...extraNumbers].filter(Boolean)));
    return merged.join(', ');
  }, [user, recoveryPhone, savedSosContacts]);

  const emergencyContactArray = useMemo(() => {
    const primaryPhone = user?.phone || user?.phone_number || recoveryPhone || '';
    const extraNumbers = savedSosContacts.map((c) => c?.phone).filter(Boolean);
    return Array.from(new Set([primaryPhone, ...extraNumbers].filter(Boolean)));
  }, [user, recoveryPhone, savedSosContacts]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setGpsStatus('locked');
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  const executeDispatch = useCallback(async () => {
    if (phase === 'dispatching') return;
    setPhase('dispatching');
    setErrorMessage('');

    const selectedMeta =
      INCIDENT_TYPES.find((item) => item.id === incidentType) || INCIDENT_TYPES[0];
    const locationParts = [];
    if (activeBooking?.source_station_code && activeBooking?.destination_station_code) {
      locationParts.push(
        `${activeBooking.source_station_code} -> ${activeBooking.destination_station_code}`
      );
    }
    if (activeBooking?.train_number) {
      locationParts.push(`Train ${activeBooking.train_number}`);
    }
    if (activeBooking?.booking_reference) {
      locationParts.push(`Ref ${activeBooking.booking_reference}`);
    }

    const trimmedTrain = trainInfo.trim();
    const trainNumMatch = trimmedTrain.match(/\b(\d{4,6})\b/);
    const derivedTrainNumber = trainNumMatch ? trainNumMatch[1] : activeBooking?.train_number || undefined;
    const derivedTrainName = trimmedTrain
      ? trimmedTrain.replace(/\b\d{4,6}\b\s*[-–·:]?\s*/, '').trim() || undefined
      : activeBooking?.train_name || undefined;

    const payload = {
      emergency_type: selectedMeta.label,
      location_name: locationParts.join(' · ') || 'Aveora Traveler Portal',
      latitude: coords?.latitude ?? undefined,
      longitude: coords?.longitude ?? undefined,
      note: note.trim() || undefined,
      issue: note.trim() || selectedMeta.label,
      train_number: derivedTrainNumber,
      train_name: derivedTrainName,
      berth_seat_number: berthSeat.trim() || undefined,
      booking_reference: activeBooking?.booking_reference || undefined,
      emergency_contacts: emergencyContactArray,
    };

    try {
      const response = await dashboardApi.triggerSOS(payload);
      setDispatchResult({
        alertId: response?.alertId || response?.alert?.id || null,
        message: response?.message || 'Emergency SOS signal dispatched.',
        mapsLink: response?.mapsLink || null,
        dispatchedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      });
      setPhase('dispatched');
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to reach Aveora SOS dispatch server. Call 112 / 182 / 139 immediately.'
      );
      setPhase('error');
    }
  }, [phase, incidentType, activeBooking, coords, note, trainInfo, berthSeat, emergencyContactArray]);

  const startHold = useCallback(() => {
    if (phase !== 'ready' || isHoldingRef.current) return;
    isHoldingRef.current = true;
    setIsHolding(true);

    if (holdTweenRef.current) {
      holdTweenRef.current.kill();
    }

    const state = { pct: 0 };
    holdTweenRef.current = gsap.to(state, {
      pct: 100,
      duration: HOLD_DURATION_SEC,
      ease: 'none',
      onUpdate: () => {
        const rounded = Math.round(state.pct);
        setHoldProgress(rounded);
        if (progressBarRef.current) {
          progressBarRef.current.style.width = `${state.pct}%`;
        }
      },
      onComplete: () => {
        isHoldingRef.current = false;
        setIsHolding(false);
        setHoldProgress(100);
        executeDispatch();
      },
    });
  }, [phase, executeDispatch]);

  const cancelHold = useCallback(() => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
    setIsHolding(false);
    if (holdTweenRef.current) {
      holdTweenRef.current.kill();
      holdTweenRef.current = null;
    }
    setHoldProgress(0);
    if (progressBarRef.current) {
      gsap.to(progressBarRef.current, {
        width: '0%',
        duration: prefersReducedMotion() ? 0 : 0.2,
        ease: 'power2.out',
      });
    }
  }, []);

  const handleStandDown = async () => {
    if (!dispatchResult?.alertId || resolving) return;
    setResolving(true);
    try {
      await dashboardApi.resolveSecurityAlert(dispatchResult.alertId);
      setResolvedDone(true);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Could not resolve SOS alert automatically.');
    } finally {
      setResolving(false);
    }
  };

  if (!isOpen) return null;

  const reducedMotion = prefersReducedMotion();

  return (
    <div
      id="aveora-sos-popover"
      ref={panelRef}
      role="dialog"
      aria-label="Emergency SOS Dispatch"
      style={popoverStyle || undefined}
      className="z-50 flex flex-col bg-[#140608] border border-[rgba(239,68,68,0.5)] shadow-[0_18px_50px_rgba(220,38,38,0.28)] rounded-[4px] overflow-hidden font-atelier-sans text-[#FFFFFF]"
    >
      {/* 2px High-Urgency Top Hazard Bar */}
      <div className="h-[2px] w-full bg-[#EF4444]" />

      {/* Compact Header Row */}
      <div className="px-3 py-2 bg-[#1B070A] border-b border-[rgba(239,68,68,0.3)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            {!reducedMotion && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75" />
            )}
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#EF4444]" />
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFFFFF] truncate">
            EMERGENCY SOS
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={gpsStatus === 'locating' || phase === 'dispatching'}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] border text-[9px] font-mono uppercase tracking-[0.06em] transition-colors cursor-pointer ${
              gpsStatus === 'locked'
                ? 'bg-[#DC2626] border-[#EF4444] text-[#FFFFFF]'
                : 'bg-[#220A0E] border-[rgba(239,68,68,0.38)] text-[#FDA4AF] hover:text-[#FFFFFF] hover:border-[#EF4444]'
            }`}
            title="Attach live GPS coordinates"
          >
            {gpsStatus === 'locating' ? (
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
            ) : (
              <Crosshair className="w-2.5 h-2.5" />
            )}
            <span>
              {gpsStatus === 'locked'
                ? 'GPS LOCKED'
                : gpsStatus === 'denied'
                ? 'GPS DENIED'
                : 'GPS'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            disabled={phase === 'dispatching'}
            aria-label="Close Emergency SOS"
            className="w-6 h-6 inline-flex items-center justify-center rounded-[3px] bg-[#220A0E] border border-[rgba(239,68,68,0.35)] text-[#FDA4AF] hover:text-[#FFFFFF] hover:border-[#EF4444] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-2.5 space-y-2 flex-1 min-h-0 overflow-y-auto aveora-scroll">
        {/* Compact Verified Telemetry Strip */}
        <div className="px-2 py-1.5 rounded-[3px] bg-[#220A0E] border border-[rgba(239,68,68,0.28)] flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[9.5px] font-mono">
          {telemetryLoading ? (
            <span className="text-[#D6A5AC] uppercase tracking-[0.1em]">
              SYNCING TELEMETRY...
            </span>
          ) : (
            <>
              <span className="text-[#FFFFFF] truncate">
                {activeBooking?.booking_reference
                  ? `${activeBooking.booking_reference} · ${
                      activeBooking.source_station_code || ''
                    }→${activeBooking.destination_station_code || ''}`
                  : 'NO ACTIVE BOOKING'}
              </span>
              <span className="text-[#FDA4AF] tabular-nums">
                {coords
                  ? `${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`
                  : emergencyContact || 'DIRECT DISPATCH'}
              </span>
            </>
          )}
        </div>

        {phase === 'ready' && (
          <>
            {/* 2x2 Incident Quick-Select Grid */}
            <div>
              <p className="text-[9px] uppercase tracking-[0.14em] text-[#D6A5AC] mb-1 font-semibold">
                Incident Type
              </p>
              <div className="grid grid-cols-2 gap-1">
                {INCIDENT_TYPES.map((item) => {
                  const Icon = item.icon;
                  const active = incidentType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setIncidentType(item.id)}
                      className={`px-2 py-1.5 rounded-[3px] border text-left flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#DC2626] border-[#EF4444] text-[#FFFFFF]'
                          : 'bg-[#220A0E] border-[rgba(239,68,68,0.3)] text-[#FDA4AF] hover:text-[#FFFFFF] hover:border-[rgba(239,68,68,0.65)]'
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="text-[10px] font-semibold leading-tight line-clamp-2">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Train & Berth/Seat Inputs */}
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={trainInfo}
                onChange={(e) => setTrainInfo(e.target.value)}
                maxLength={80}
                placeholder="Train name / number"
                aria-label="Train name or number"
                className="w-full px-2 py-1.5 rounded-[3px] bg-[#220A0E] border border-[rgba(239,68,68,0.35)] focus:border-[#EF4444] focus:outline-none text-[10.5px] text-[#FFFFFF] placeholder:text-[#D6A5AC]/65"
              />
              <input
                type="text"
                value={berthSeat}
                onChange={(e) => setBerthSeat(e.target.value)}
                maxLength={40}
                placeholder="Berth / Seat no."
                aria-label="Berth or seat number"
                className="w-full px-2 py-1.5 rounded-[3px] bg-[#220A0E] border border-[rgba(239,68,68,0.35)] focus:border-[#EF4444] focus:outline-none text-[10.5px] text-[#FFFFFF] placeholder:text-[#D6A5AC]/65"
              />
            </div>

            {/* Compact Issue / Problem Input */}
            <div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={160}
                placeholder="Describe your issue / problem..."
                aria-label="Issue or problem description"
                className="w-full px-2 py-1.5 rounded-[3px] bg-[#220A0E] border border-[rgba(239,68,68,0.35)] focus:border-[#EF4444] focus:outline-none text-[11px] text-[#FFFFFF] placeholder:text-[#D6A5AC]/65"
              />
            </div>

            {/* Tactile Press & Hold (2s) Red Dispatch Bar */}
            <button
              type="button"
              onPointerDown={startHold}
              onPointerUp={cancelHold}
              onPointerLeave={cancelHold}
              onPointerCancel={cancelHold}
              onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                  e.preventDefault();
                  startHold();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  cancelHold();
                }
              }}
              className="relative w-full h-9 rounded-[3px] overflow-hidden bg-[#220A0E] border border-[#EF4444] text-[#FFFFFF] select-none touch-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
            >
              <div
                ref={progressBarRef}
                style={{ width: `${holdProgress}%` }}
                className="absolute inset-y-0 left-0 bg-[#DC2626]"
              />
              <span className="relative z-10 flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] tabular-nums">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isHolding
                    ? `HOLDING SOS · ${holdProgress}%`
                    : 'HOLD (2S) TO DISPATCH SOS'}
                </span>
              </span>
            </button>
          </>
        )}

        {phase === 'dispatching' && (
          <div className="py-5 px-3 rounded-[3px] bg-[#220A0E] border border-[#EF4444] text-center space-y-2.5">
            <div className="mx-auto w-10 h-10 rounded-full bg-[#DC2626]/25 border border-[#EF4444] flex items-center justify-center">
              <Radio className={`w-5 h-5 text-[#EF4444] ${reducedMotion ? '' : 'animate-pulse'}`} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFFFFF]">
              TRANSMITTING SOS DISPATCH...
            </p>
            <p className="text-[11px] text-[#FDA4AF]">
              Sending verified telemetry to Aveora Command.
            </p>
          </div>
        )}

        {phase === 'dispatched' && (
          <div className="space-y-2.5">
            <div className="p-3 rounded-[3px] bg-[#220A0E] border border-[#EF4444] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFFFFF]">
                  <CheckCircle2 className="w-4 h-4 text-[#EF4444]" />
                  {resolvedDone ? 'SOS STOOD DOWN' : 'SOS DISPATCHED'}
                </span>
                {dispatchResult?.alertId && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#DC2626] text-[#FFFFFF] tabular-nums">
                    AEV-SOS-#{dispatchResult.alertId}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#FDA4AF]">
                {dispatchResult?.message} ({dispatchResult?.dispatchedAt})
              </p>
              {getSafeExternalUrl(dispatchResult?.mapsLink) && (
                <a
                  href={getSafeExternalUrl(dispatchResult.mapsLink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#FFFFFF] underline hover:text-[#FDA4AF]"
                >
                  <MapPin className="w-3 h-3" />
                  <span>View Shared Coordinates</span>
                </a>
              )}
            </div>

            {errorMessage && (
              <p className="text-[11px] text-[#FDA4AF] bg-[#220A0E] border border-[#EF4444]/40 px-2.5 py-1.5 rounded-[3px]">
                {errorMessage}
              </p>
            )}

            <div className="flex items-center gap-2">
              {user && dispatchResult?.alertId && !resolvedDone && (
                <button
                  type="button"
                  onClick={handleStandDown}
                  disabled={resolving}
                  className="flex-1 py-2 px-3 rounded-[3px] bg-[#DC2626] hover:bg-[#EF4444] text-[11px] font-bold uppercase tracking-[0.12em] text-[#FFFFFF] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {resolving ? 'STANDING DOWN...' : 'STAND DOWN'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPhase('ready');
                  setDispatchResult(null);
                  setResolvedDone(false);
                }}
                className="flex-1 py-2 px-3 rounded-[3px] bg-[#220A0E] border border-[rgba(239,68,68,0.45)] hover:border-[#EF4444] text-[11px] font-bold uppercase tracking-[0.12em] text-[#FFFFFF] transition-colors cursor-pointer"
              >
                NEW ALERT
              </button>
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div className="space-y-2.5">
            <div className="p-3 rounded-[3px] bg-[#220A0E] border border-[#EF4444] space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFFFFF]">
                DISPATCH FAILED
              </p>
              <p className="text-[11px] text-[#FDA4AF]">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setPhase('ready')}
              className="w-full py-2 px-3 rounded-[3px] bg-[#DC2626] hover:bg-[#EF4444] text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFFFFF] transition-colors cursor-pointer"
            >
              RETRY DISPATCH
            </button>
          </div>
        )}

        {/* Direct Emergency Helpline Strip */}
        <div className="pt-1.5 border-t border-[rgba(239,68,68,0.25)] flex items-center justify-between gap-1">
          <span className="text-[8.5px] uppercase tracking-[0.12em] text-[#D6A5AC] font-semibold">
            HELPLINES
          </span>
          <div className="flex items-center gap-1 font-mono text-[9.5px] tabular-nums">
            <a
              href="tel:112"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#220A0E] border border-[rgba(239,68,68,0.38)] text-[#FFFFFF] hover:bg-[#DC2626] transition-colors"
            >
              <PhoneCall className="w-2.5 h-2.5" />
              <span>112</span>
            </a>
            <a
              href="tel:182"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#220A0E] border border-[rgba(239,68,68,0.38)] text-[#FFFFFF] hover:bg-[#DC2626] transition-colors"
            >
              <PhoneCall className="w-2.5 h-2.5" />
              <span>182</span>
            </a>
            <a
              href="tel:139"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#220A0E] border border-[rgba(239,68,68,0.38)] text-[#FFFFFF] hover:bg-[#DC2626] transition-colors"
            >
              <PhoneCall className="w-2.5 h-2.5" />
              <span>139</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
