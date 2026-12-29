import React, { useState } from 'react';
import { Bus, Car, Clock, Plane, Train } from 'lucide-react';
import { resolveTransportVisual } from '../../../utils/transportVisuals';

function ModeIcon({ mode, className = 'w-4 h-4' }) {
  if (mode === 'flight') return <Plane className={className} />;
  if (mode === 'train') return <Train className={className} />;
  if (mode === 'cab') return <Car className={className} />;
  return <Bus className={className} />;
}

function formatDuration(mins) {
  const m = Number(mins) || 0;
  if (!m) return '—';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function TransportOverview({ service }) {
  const [imgFailed, setImgFailed] = useState(false);
  const visual = resolveTransportVisual(service);
  const operatorLogo = service?.operator?.logo_url || null;
  const isVerified = service?.is_bookable && service?.availability_status === 'Live Verified';
  const hasDistance = service?.distance_km !== null && service?.distance_km !== undefined;

  return (
    <section className="rounded-lg bg-[#0B111A] border border-white/[0.08] overflow-hidden">
      {/* Integrated Vehicle / Aircraft Visual Strip */}
      <div className="relative h-44 sm:h-48 w-full bg-[#070B11] overflow-hidden">
        {!imgFailed ? (
          <img
            src={visual.imageUrl}
            alt={visual.imageAlt}
            loading="eager"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center motion-safe:transition-transform motion-safe:duration-700 hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0F1722] to-[#070B11]">
            <ModeIcon mode={visual.mode} className="w-10 h-10 text-[#C7AD85]/70" />
            <span className="text-xs text-[#9BA3B2]">{visual.categoryLabel}</span>
          </div>
        )}

        {/* Restrained Dark Scrim into Surface */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/35 to-transparent" />

        {/* Status Badge (top-right, data-driven) */}
        {service?.availability_status && (
          <div className="absolute top-3.5 right-3.5">
            <span
              className={`px-2.5 py-1 rounded text-[11px] font-medium border backdrop-blur-sm ${
                isVerified
                  ? 'bg-[#0D1A13]/85 text-[#91B39A] border-[#91B39A]/35'
                  : 'bg-[#0B111A]/85 text-[#C7AD85] border-[#C7AD85]/35'
              }`}
            >
              {service.availability_status}
            </span>
          </div>
        )}

        {/* Operator Brand Lockup (bottom-left over gradient) */}
        <div className="absolute bottom-3.5 left-5 right-5 flex items-center gap-3">
          {operatorLogo ? (
            <img
              src={operatorLogo}
              alt={service.operator?.operator_name || 'Operator logo'}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="w-10 h-10 rounded-md object-contain bg-white/95 p-1 shrink-0"
            />
          ) : (
            <div
              className="w-10 h-10 rounded-md border border-white/[0.15] bg-[#0B111A]/90 flex items-center justify-center shrink-0 text-xs font-semibold tracking-wider"
              style={{ color: visual.brand.color }}
              aria-hidden="true"
            >
              {visual.brand.initials}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#D1D5DB]">
              <ModeIcon mode={visual.mode} className="w-3.5 h-3.5 text-[#C7AD85] shrink-0" />
              <span className="truncate font-medium">
                {service.operator?.operator_name || visual.brand.label}
              </span>
            </div>
            <div className="text-[11px] text-[#9BA3B2]">{visual.categoryLabel}</div>
          </div>
        </div>
      </div>

      {/* Service Title & Prominent Departure -> Arrival Connector */}
      <div className="p-5 sm:p-6 space-y-5">
        <h1 className="font-atelier font-normal text-2xl sm:text-[26px] text-white leading-snug">
          {service.service_name}
        </h1>

        <div className="pt-4 border-t border-white/[0.08] grid grid-cols-12 gap-3 items-center">
          {/* Departure */}
          <div className="col-span-5 min-w-0 space-y-0.5">
            <div className="text-[11px] text-[#8E96A3]">Departure</div>
            <div className="text-xl sm:text-2xl font-mono font-semibold text-white tabular-nums">
              {service.departure_time || '—'}
            </div>
            <p className="text-xs text-[#D1D5DB] leading-relaxed break-words">
              {service.departure_location}
            </p>
          </div>

          {/* Route Connector */}
          <div className="col-span-2 flex flex-col items-center text-center">
            <span className="text-[11px] font-mono text-[#C7AD85] flex items-center gap-1 whitespace-nowrap">
              <Clock className="w-3 h-3 shrink-0" />
              {formatDuration(service.duration_minutes)}
            </span>
            <div className="w-full flex items-center gap-1 my-1.5" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C7AD85] shrink-0" />
              <span className="flex-1 h-px bg-white/[0.2]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#91B39A] shrink-0" />
            </div>
            {hasDistance && (
              <span className="text-[10.5px] text-[#8E96A3] whitespace-nowrap">
                {service.distance_km} km
              </span>
            )}
          </div>

          {/* Arrival */}
          <div className="col-span-5 min-w-0 text-right space-y-0.5">
            <div className="text-[11px] text-[#8E96A3]">Arrival</div>
            <div className="text-xl sm:text-2xl font-mono font-semibold text-white tabular-nums">
              {service.arrival_time || '—'}
            </div>
            <p className="text-xs text-[#D1D5DB] leading-relaxed break-words">
              {service.arrival_location}
            </p>
          </div>
        </div>

        {/* Metadata row (seats / data source if present) */}
        {(service.available_seats !== null && service.available_seats !== undefined) ||
        service.is_sample ? (
          <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8E96A3]">
            {service.available_seats !== null && service.available_seats !== undefined ? (
              <span className="text-[#91B39A] font-medium">
                {service.available_seats} {service.available_seats === 1 ? 'seat' : 'seats'} currently available
              </span>
            ) : (
              <span />
            )}
            {service.is_sample && (
              <span>Reference schedule &mdash; verify live dispatch with operator</span>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
