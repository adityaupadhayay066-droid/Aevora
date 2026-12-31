import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Phone,
  PhoneCall,
  Radio,
  ShieldAlert,
  Ticket,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../services/api/dashboardApi';
import { getSafeExternalUrl } from '../../utils/safeUrl';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const INCIDENT_CATEGORIES = [
  'Medical Emergency',
  'Transit / Safety Threat',
  'Stranded / Missed Connection',
  'General Urgent Help',
];

const HOLD_DURATION_SEC = 2.0;

/**
 * Urgent Crimson & Obsidian Emergency SOS Modal Popup.
 * Native <dialog showModal()> top-layer modal with:
 *   - Verified active trip/booking & emergency contact context strip
 *   - 2x2 incident category quick-select + short note (max 160 chars)
 *   - Deliberate Press & Hold (2.0s) GSAP trigger bar (pointer + keyboard Space/Enter)
 *   - Pulsing crimson radar dispatching state + verified backend confirmation / Stand Down
 */
export default function EmergencySOSModal({ isOpen, onClose }) {
  const { user, isAuthenticated } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  const dialogRef = useRef(null);
  const surfaceRef = useRef(null);
  const holdFillRef = useRef(null);
  const radarRingRef = useRef(null);
  const holdTweenRef = useRef(null);
  const pointerDownOutsideRef = useRef(false);

  // Modal state
  const [phase, setPhase] = useState('compose'); // 'compose' | 'dispatching' | 'dispatched' | 'error'
  const [category, setCategory] = useState(INCIDENT_CATEGORIES[1]);
  const [note, setNote] = useState('');
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);

  // Verified context state
  const [activeBooking, setActiveBooking] = useState(null);
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [coords, setCoords] = useState({ latitude: null, longitude: null });
  const [locating, setLocating] = useState(false);
  const [locationHint, setLocationHint] = useState('');

  // Dispatch outcome state
  const [dispatchResult, setDispatchResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [standingDown, setStandingDown] = useState(false);
  const [stoodDown, setStoodDown] = useState(false);

  // Open/Close native <dialog> via showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      if (!reducedMotion && surfaceRef.current) {
        gsap.fromTo(
          surfaceRef.current,
          { y: 12, opacity: 0, scale: 0.98 },
          { y: 0, opacity: 1, scale: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      }
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen, reducedMotion]);

  // Fetch verified booking + recovery contact context when authenticated user opens modal
  useEffect(() => {
    if (!isOpen || !isAuthenticated) {
      setActiveBooking(null);
      setRecoveryPhone('');
      return undefined;
    }

    let cancelled = false;
    const loadVerifiedContext = async () => {
      const [bookingsRes, secRes] = await Promise.allSettled([
        dashboardApi.getBookings({ page: 1, limit: 1 }),
        dashboardApi.getSecuritySettings(),
      ]);
      if (cancelled) return;

      if (bookingsRes.status === 'fulfilled' && Array.isArray(bookingsRes.value?.bookings)) {
        const latest = bookingsRes.value.bookings[0] || null;
        setActiveBooking(latest);
      }
      if (secRes.status === 'fulfilled' && secRes.value?.settings?.recovery_phone) {
        setRecoveryPhone(secRes.value.settings.recovery_phone);
      }
    };

    loadVerifiedContext();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated]);

  // Radar pulse animation while dispatching
  useEffect(() => {
    if (phase !== 'dispatching' || reducedMotion || !radarRingRef.current) return undefined;
    const tween = gsap.fromTo(
      radarRingRef.current,
      { scale: 0.85, opacity: 0.85 },
      { scale: 1.55, opacity: 0, duration: 1.15, repeat: -1, ease: 'power2.out' }
    );
    return () => tween.kill();
  }, [phase, reducedMotion]);

  // Cleanup active hold tween on close/unmount
  useEffect(() => {
    return () => {
      holdTweenRef.current?.kill();
    };
  }, []);

  const handleClose = useCallback(() => {
    if (phase === 'dispatching') return;
    holdTweenRef.current?.kill();
    setIsHolding(false);
    setHoldProgress(0);
    if (holdFillRef.current) {
      gsap.set(holdFillRef.current, { scaleX: 0 });
    }
    onClose?.();
  }, [phase, onClose]);

  // Native cancel (Escape) & outside click handling
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const onCancel = (e) => {
      if (phase === 'dispatching') {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      handleClose();
    };

    const isOutsideSurface = (e) => {
      if (!surfaceRef.current) return false;
      const r = surfaceRef.current.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const onPointerDown = (e) => {
      pointerDownOutsideRef.current = isOutsideSurface(e);
    };

    const onPointerUp = (e) => {
      if (pointerDownOutsideRef.current && isOutsideSurface(e)) {
        handleClose();
      }
      pointerDownOutsideRef.current = false;
    };

    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [phase, handleClose]);

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      setLocationHint('Browser geolocation unavailable.');
      return;
    }
    setLocating(true);
    setLocationHint('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
      },
      () => {
        setLocationHint('Location permission denied or unavailable.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const dispatchSosToBackend = useCallback(async () => {
    setPhase('dispatching');
    setErrorMessage('');
    setStoodDown(false);

    const contextLocation = activeBooking
      ? `${activeBooking.source_station_code} -> ${activeBooking.destination_station_code} (Train ${activeBooking.train_number}, Ref ${activeBooking.booking_reference})`
      : coords.latitude
      ? `GPS ${coords.latitude}, ${coords.longitude}`
      : 'Active Passenger Session';

    const contactList = [];
    const primaryPhone = user?.phone || user?.phone_number || recoveryPhone;
    if (primaryPhone) contactList.push(primaryPhone);

    try {
      const res = await dashboardApi.triggerSOS({
        emergency_type: category,
        location_name: contextLocation,
        latitude: coords.latitude,
        longitude: coords.longitude,
        note: note.trim() || undefined,
        emergency_contacts: contactList.length > 0 ? contactList : undefined,
      });
      setDispatchResult(res);
      setPhase('dispatched');
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.message ||
          'Emergency SOS server could not be reached. Please dial 112 / 182 / 139 immediately.'
      );
      setPhase('error');
    }
  }, [activeBooking, coords, user, recoveryPhone, category, note]);

  // Press & Hold (2.0s) tactile GSAP choreography
  const startHold = () => {
    if (phase !== 'compose' || isHolding) return;
    setIsHolding(true);
    holdTweenRef.current?.kill();

    const duration = reducedMotion ? 0.35 : HOLD_DURATION_SEC;
    const progressObj = { pct: 0 };

    if (holdFillRef.current) {
      gsap.set(holdFillRef.current, { scaleX: 0, transformOrigin: 'left center' });
    }

    holdTweenRef.current = gsap.to(progressObj, {
      pct: 100,
      duration,
      ease: 'none',
      onUpdate: () => {
        const rounded = Math.round(progressObj.pct);
        setHoldProgress(rounded);
        if (holdFillRef.current) {
          gsap.set(holdFillRef.current, { scaleX: progressObj.pct / 100 });
        }
      },
      onComplete: () => {
        setIsHolding(false);
        setHoldProgress(100);
        dispatchSosToBackend();
      },
    });
  };

  const cancelHold = () => {
    if (!isHolding) return;
    setIsHolding(false);
    holdTweenRef.current?.kill();
    setHoldProgress(0);
    if (holdFillRef.current) {
      gsap.to(holdFillRef.current, {
        scaleX: 0,
        duration: reducedMotion ? 0 : 0.22,
        ease: 'power2.out',
      });
    }
  };

  const handleStandDown = async () => {
    if (!isAuthenticated || !dispatchResult?.alertId || standingDown) return;
    setStandingDown(true);
    try {
      await dashboardApi.resolveSecurityAlert(dispatchResult.alertId);
      setStoodDown(true);
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || 'Unable to stand down alert.');
    } finally {
      setStandingDown(false);
    }
  };

  const handleResetModal = () => {
    setPhase('compose');
    setDispatchResult(null);
    setErrorMessage('');
    setHoldProgress(0);
    setStoodDown(false);
    if (holdFillRef.current) {
      gsap.set(holdFillRef.current, { scaleX: 0 });
    }
  };

  const emergencyPhone = user?.phone || user?.phone_number || recoveryPhone || 'Not configured';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="sos-dialog-title"
      className="aveora-sos-dialog"
    >
      <div
        ref={surfaceRef}
        className="rounded-[2px] bg-[#140B0D] text-[#F8F4F0] border border-[#C81E32]/45 shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden font-atelier-sans"
      >
        {/* Urgent Signal Crimson Top Accent Bar */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#C81E32] via-[#DC2626] to-[#E59A3C]" />

        {/* Header */}
        <div className="px-5 py-4 bg-[#1E1013] border-b border-[#C81E32]/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-[2px] bg-[#C81E32]/20 border border-[#C81E32]/60 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
            </span>
            <div className="min-w-0">
              <p className="text-[9.5px] uppercase tracking-[0.22em] text-[#E59A3C] font-semibold">
                Priority Safety Protocol
              </p>
              <h1
                id="sos-dialog-title"
                className="text-base font-semibold tracking-[-0.01em] text-[#F8F4F0] truncate"
              >
                Emergency SOS Dispatch
              </h1>
            </div>
          </div>

          <button
            type="button"
            autoFocus
            disabled={phase === 'dispatching'}
            onClick={handleClose}
            aria-label="Close Emergency SOS dialog"
            className="p-1.5 rounded-[2px] border border-[#C81E32]/35 text-[#C7B5B8] hover:text-[#F8F4F0] hover:border-[#C81E32] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {phase === 'compose' && (
            <>
              {/* Verified Context Summary Strip */}
              <div className="p-3.5 rounded-[2px] bg-[#1E1013] border border-[#C81E32]/30 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] uppercase tracking-[0.2em] text-[#C7B5B8]">
                    Verified Telemetry Context
                  </span>
                  <button
                    type="button"
                    onClick={handleRequestGps}
                    disabled={locating}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] border border-[#E59A3C]/50 bg-[#E59A3C]/10 hover:bg-[#E59A3C]/20 text-[10px] font-medium uppercase tracking-[0.14em] text-[#E59A3C] transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" />
                    <span className="tabular-nums">
                      {locating
                        ? 'Locating...'
                        : coords.latitude
                        ? `${coords.latitude}, ${coords.longitude}`
                        : 'Attach GPS'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1.5 text-[11.5px] text-[#C7B5B8]">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-3.5 h-3.5 text-[#E59A3C] shrink-0" />
                    <span className="truncate tabular-nums">
                      {activeBooking ? (
                        <>
                          Active Ref{' '}
                          <strong className="text-[#F8F4F0] font-mono">
                            {activeBooking.booking_reference}
                          </strong>{' '}
                          • {activeBooking.source_station_code} →{' '}
                          {activeBooking.destination_station_code} (#{activeBooking.train_number})
                        </>
                      ) : isAuthenticated ? (
                        'No active rail booking attached'
                      ) : (
                        'Guest emergency dispatch (no login required)'
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#E59A3C] shrink-0" />
                    <span className="truncate tabular-nums">
                      Contact: <strong className="text-[#F8F4F0] font-mono">{emergencyPhone}</strong>
                    </span>
                  </div>
                  {locationHint && (
                    <p className="text-[11px] text-[#E59A3C]">{locationHint}</p>
                  )}
                </div>
              </div>

              {/* 2x2 Incident Category Quick-Select */}
              <div className="space-y-2">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7B5B8]">
                  Incident Category
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {INCIDENT_CATEGORIES.map((item) => {
                    const selected = category === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setCategory(item)}
                        aria-pressed={selected}
                        className={`px-3 py-2.5 rounded-[2px] text-left text-xs font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#C81E32]/25 border-[#DC2626] text-[#F8F4F0]'
                            : 'bg-[#1E1013] border-[#C81E32]/25 text-[#C7B5B8] hover:border-[#C81E32]/60 hover:text-[#F8F4F0]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Short Note (max 160 chars) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sos-modal-note"
                    className="text-[10px] uppercase tracking-[0.2em] text-[#C7B5B8]"
                  >
                    Coach / Platform / Note (Optional)
                  </label>
                  <span className="text-[10px] font-mono tabular-nums text-[#C7B5B8]">
                    {note.length}/160
                  </span>
                </div>
                <input
                  id="sos-modal-note"
                  type="text"
                  maxLength={160}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Coach B2, Seat 44, approaching Ambala"
                  className="w-full h-10 px-3 rounded-[2px] bg-[#1E1013] border border-[#C81E32]/30 focus:border-[#DC2626] focus:outline-none text-xs text-[#F8F4F0] placeholder:text-[#C7B5B8]/60"
                />
              </div>

              {/* Tactile Press & Hold (2.0s) Dispatch Trigger Bar */}
              <div className="pt-1 space-y-2">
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
                  aria-label="Press and hold for 2 seconds to dispatch Emergency SOS"
                  className="relative w-full h-12 rounded-[2px] bg-[#1E1013] border border-[#DC2626]/75 overflow-hidden select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F8F4F0]"
                >
                  <span
                    ref={holdFillRef}
                    aria-hidden="true"
                    className="absolute inset-0 bg-[#C81E32] origin-left"
                    style={{ transform: 'scaleX(0)' }}
                  />
                  <span className="relative z-10 flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F8F4F0] tabular-nums">
                    <ShieldAlert className="w-4 h-4" />
                    <span>
                      {isHolding
                        ? `Arming SOS • ${holdProgress}%`
                        : 'Press & Hold (2s) to Dispatch SOS'}
                    </span>
                  </span>
                </button>
                <p className="text-[10.5px] text-center text-[#C7B5B8]">
                  Release early to cancel. Hold Space/Enter for keyboard dispatch.
                </p>
              </div>
            </>
          )}

          {phase === 'dispatching' && (
            <div
              role="status"
              aria-live="assertive"
              className="py-10 flex flex-col items-center text-center space-y-5"
            >
              <div className="relative w-20 h-20 flex items-center justify-center">
                <span
                  ref={radarRingRef}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border border-[#DC2626]"
                />
                <span className="w-12 h-12 rounded-full bg-[#C81E32]/25 border border-[#DC2626] flex items-center justify-center">
                  <Radio className="w-5 h-5 text-[#F8F4F0]" />
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-[10.5px] uppercase tracking-[0.24em] text-[#E59A3C] font-semibold">
                  Transmitting Emergency Signal
                </p>
                <p className="text-sm text-[#F8F4F0]">
                  Dispatching alert to Aveora Security & RPF Desk...
                </p>
              </div>
            </div>
          )}

          {phase === 'dispatched' && dispatchResult && (
            <div role="status" aria-live="polite" className="space-y-4">
              <div className="p-4 rounded-[2px] bg-[#1E1013] border border-[#DC2626]/65 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E59A3C]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {stoodDown ? 'Alert Stood Down' : 'Active SOS Dispatched'}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#F8F4F0]">
                    AEV-SOS-#{dispatchResult.alertId}
                  </span>
                </div>
                <p className="text-xs text-[#F8F4F0] leading-relaxed">
                  {dispatchResult.message}
                </p>
                {getSafeExternalUrl(dispatchResult.mapsLink) && (
                  <a
                    href={getSafeExternalUrl(dispatchResult.mapsLink)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[11px] font-mono text-[#E59A3C] underline"
                  >
                    Open Locked GPS Map →
                  </a>
                )}
              </div>

              {/* Direct Emergency Quick-Dial Strip */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { code: '112', label: 'National' },
                  { code: '182', label: 'RPF Rail' },
                  { code: '139', label: 'Rail Help' },
                ].map((h) => (
                  <a
                    key={h.code}
                    href={`tel:${h.code}`}
                    className="p-2.5 rounded-[2px] bg-[#1E1013] border border-[#C81E32]/35 hover:border-[#E59A3C] text-center transition-colors"
                  >
                    <p className="text-[9.5px] uppercase tracking-[0.16em] text-[#C7B5B8]">
                      {h.label}
                    </p>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#F8F4F0] mt-0.5 inline-flex items-center gap-1">
                      <PhoneCall className="w-3 h-3 text-[#DC2626]" />
                      {h.code}
                    </p>
                  </a>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {isAuthenticated && !stoodDown && dispatchResult.alertId && (
                  <button
                    type="button"
                    onClick={handleStandDown}
                    disabled={standingDown}
                    className="flex-1 h-10 rounded-[2px] border border-[#E59A3C]/60 bg-[#E59A3C]/10 hover:bg-[#E59A3C]/20 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#E59A3C] transition-colors cursor-pointer"
                  >
                    {standingDown ? 'Resolving...' : 'Cancel / Stand Down Alert'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleResetModal();
                    handleClose();
                  }}
                  className="px-4 h-10 rounded-[2px] border border-[#C81E32]/40 text-[10.5px] uppercase tracking-[0.18em] text-[#F8F4F0] hover:bg-[#1E1013] transition-colors cursor-pointer ml-auto"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {phase === 'error' && (
            <div role="alert" className="space-y-4">
              <div className="p-4 rounded-[2px] bg-[#1E1013] border border-[#DC2626] flex items-start gap-2.5 text-xs text-[#F8F4F0]">
                <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { code: '112', label: 'National' },
                  { code: '182', label: 'RPF Rail' },
                  { code: '139', label: 'Rail Help' },
                ].map((h) => (
                  <a
                    key={h.code}
                    href={`tel:${h.code}`}
                    className="p-3 rounded-[2px] bg-[#C81E32] hover:bg-[#DC2626] text-center transition-colors"
                  >
                    <p className="text-[9.5px] uppercase tracking-[0.16em] text-[#F8F4F0]/85">
                      {h.label}
                    </p>
                    <p className="font-mono text-base font-bold tabular-nums text-[#F8F4F0] mt-0.5">
                      {h.code}
                    </p>
                  </a>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetModal}
                  className="px-4 h-10 rounded-[2px] border border-[#C81E32]/45 text-[10.5px] uppercase tracking-[0.18em] text-[#F8F4F0] hover:bg-[#1E1013] cursor-pointer"
                >
                  Retry Dispatch
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 h-10 rounded-[2px] border border-[#C7B5B8]/25 text-[10.5px] uppercase tracking-[0.18em] text-[#C7B5B8] hover:text-[#F8F4F0] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
