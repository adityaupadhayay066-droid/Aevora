import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

export { AtelierEmblem };

/**
 * Corner horology coordinate tick marks for telemetry cards.
 */
export function AdminCardTicks() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t border-l border-[#C4A77D]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t border-r border-[#C4A77D]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l border-[#C4A77D]/45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r border-[#C4A77D]/45"
      />
    </>
  );
}

/**
 * GSAP Rule-Line Reveal + staggered card entrance for Admin Command views.
 */
export function useAdminChoreography(scopeRef, deps = []) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !scopeRef?.current) return undefined;
    const ctx = gsap.context(() => {
      const rules = scopeRef.current.querySelectorAll('[data-admin-rule]');
      const blocks = scopeRef.current.querySelectorAll('[data-admin-reveal]');

      if (rules.length > 0) {
        gsap.fromTo(
          rules,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 0.85,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform',
          }
        );
      }

      if (blocks.length > 0) {
        gsap.fromTo(
          blocks,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          }
        );
      }
    }, scopeRef);
    return () => ctx.revert();
  }, [reducedMotion, ...deps]);
}

/**
 * GSAP Tabular Counter Roll-Up from 0 to verified backend numeric values.
 */
export function AnimatedCounter({ value, suffix = '', prefix = '', decimals = 0 }) {
  const spanRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  const numericTarget = Number(value);
  const isValidNumber = Number.isFinite(numericTarget);

  useEffect(() => {
    if (!spanRef.current || !isValidNumber) return undefined;
    if (reducedMotion) {
      spanRef.current.textContent = `${prefix}${numericTarget.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;
      return undefined;
    }

    const counter = { val: 0 };
    const tween = gsap.to(counter, {
      val: numericTarget,
      duration: 1.05,
      ease: 'power2.out',
      onUpdate: () => {
        if (!spanRef.current) return;
        const formatted = counter.val.toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        });
        spanRef.current.textContent = `${prefix}${formatted}${suffix}`;
      },
    });
    return () => tween.kill();
  }, [numericTarget, isValidNumber, prefix, suffix, decimals, reducedMotion]);

  if (!isValidNumber) {
    return <span className="tabular-nums">—</span>;
  }

  return (
    <span ref={spanRef} className="tabular-nums">
      {prefix}
      {numericTarget.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

/**
 * Custom SVG Service Heartbeat / Latency Waveform with GSAP traveling pulse.
 */
export function ServiceHeartbeatWaveform({ status = 'operational', className = 'w-full h-9' }) {
  const traceRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  const strokeColor =
    status === 'operational'
      ? '#4E8B63'
      : status === 'warning'
      ? '#E59A3C'
      : '#C81E32';

  useEffect(() => {
    if (reducedMotion || !traceRef.current) return undefined;
    const len =
      typeof traceRef.current.getTotalLength === 'function'
        ? traceRef.current.getTotalLength()
        : 220;

    gsap.set(traceRef.current, { strokeDasharray: `${len * 0.45} ${len * 0.55}` });
    const tween = gsap.fromTo(
      traceRef.current,
      { strokeDashoffset: len },
      {
        strokeDashoffset: 0,
        duration: status === 'operational' ? 2.4 : 1.5,
        repeat: -1,
        ease: 'none',
      }
    );
    return () => tween.kill();
  }, [status, reducedMotion]);

  const pathData =
    status === 'offline'
      ? 'M 0 18 L 180 18'
      : 'M 0 18 L 36 18 L 44 10 L 52 26 L 60 6 L 68 29 L 76 18 L 112 18 L 120 12 L 128 24 L 136 18 L 180 18';

  return (
    <svg
      viewBox="0 0 180 36"
      fill="none"
      className={className}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={pathData} stroke={strokeColor} strokeOpacity="0.2" strokeWidth="1" />
      <path
        ref={traceRef}
        d={pathData}
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Custom SVG Radial Telemetry Gauge animated via GSAP strokeDashoffset.
 */
export function RadialTelemetryGauge({
  value = 0, // 0-100
  label,
  sublabel,
  tone = 'gold', // 'gold' | 'emerald' | 'amber' | 'crimson'
}) {
  const arcRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const targetOffset = circumference * (1 - clamped / 100);

  const strokeColor =
    tone === 'emerald'
      ? '#4E8B63'
      : tone === 'amber'
      ? '#E59A3C'
      : tone === 'crimson'
      ? '#C81E32'
      : '#C4A77D';

  useEffect(() => {
    if (!arcRef.current) return undefined;
    if (reducedMotion) {
      gsap.set(arcRef.current, { strokeDashoffset: targetOffset });
      return undefined;
    }
    const tween = gsap.fromTo(
      arcRef.current,
      { strokeDashoffset: circumference },
      { strokeDashoffset: targetOffset, duration: 1.0, ease: 'power3.out' }
    );
    return () => tween.kill();
  }, [circumference, targetOffset, reducedMotion]);

  return (
    <div className="flex items-center gap-4 p-4 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/16 relative">
      <AdminCardTicks />
      <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 84 84" className="w-20 h-20 -rotate-90" aria-hidden="true">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke="rgba(196, 167, 125, 0.14)"
            strokeWidth="3"
          />
          <circle
            ref={arcRef}
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={targetOffset}
          />
        </svg>
        <span className="absolute font-mono text-sm font-semibold tabular-nums text-[#F1F3ED]">
          {Math.round(clamped)}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.2em] text-[#8A968C]">{label}</p>
        {sublabel && (
          <p className="text-xs font-mono text-[#F1F3ED] mt-1 truncate tabular-nums">
            {sublabel}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Executive Suite Header with Cormorant Garamond title & animated champagne hairline.
 */
export function AdminSectionHeader({ code, category, title, subtitle, actions }) {
  return (
    <header className="pb-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5">
        <div className="space-y-2" data-admin-reveal>
          <div className="flex items-center gap-2.5">
            <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C4A77D] tabular-nums">
              {code ? `${code} // ` : ''}
              {category || 'Executive Command'}
            </span>
          </div>
          <h1 className="font-atelier font-normal text-3xl sm:text-[40px] leading-[1.08] tracking-[-0.02em] text-[#F1F3ED]">
            {title}
          </h1>
          {subtitle && (
            <p className="font-atelier-sans text-xs sm:text-[13px] text-[#8A968C] max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0" data-admin-reveal>
            {actions}
          </div>
        )}
      </div>
      <div
        data-admin-rule
        className="h-px w-full bg-gradient-to-r from-[#C4A77D]/50 via-[#C4A77D]/18 to-transparent"
      />
    </header>
  );
}
