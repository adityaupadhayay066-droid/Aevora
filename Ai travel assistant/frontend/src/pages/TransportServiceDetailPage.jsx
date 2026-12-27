import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import Container from '../components/ui/Container';
import { transportApi } from '../services/api';
import { RouteTransitionLoader } from '../components/ui/Skeleton';

function formatDuration(mins) {
  const m = Number(mins) || 0;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

export default function TransportServiceDetailPage() {
  const { serviceId } = useParams();
  const [searchParams] = useSearchParams();
  const travelDate = searchParams.get('date') || new Date().toISOString().slice(0, 10);
  const passengers = Math.max(1, Number(searchParams.get('passengers')) || 1);

  const [service, setService] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    transportApi
      .getServiceById(serviceId)
      .then((res) => {
        if (active) setService(res?.service || null);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err?.response?.data?.message || 'Unable to load transport service details.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serviceId]);

  if (isLoading) return <RouteTransitionLoader />;

  if (errorMsg || !service) {
    return (
      <div className="min-h-[75vh] pt-28 pb-16 bg-[#05080D] text-white">
        <Container className="max-w-3xl mx-auto text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="font-atelier text-3xl">Service Unavailable</h1>
          <p className="text-xs text-[#9BA3B2]">{errorMsg || 'Transport service not found.'}</p>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#C7AD85] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Transport Search</span>
          </Link>
        </Container>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#05080D] text-white pt-28 pb-20">
      <Container className="max-w-5xl mx-auto space-y-6">
        <Link
          to="/book"
          className="inline-flex items-center gap-2 text-xs text-[#C7AD85] hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Transport Search</span>
        </Link>

        {/* Header */}
        <div className="p-6 sm:p-8 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded bg-[#060A10] border border-[#C7AD85]/35 text-[11px] font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              {service.operator?.operator_name} · {service.transport_type}
            </span>
            <span className="px-3 py-1 rounded bg-[#142019] border border-[#C7AD85]/30 text-[11px] font-mono text-[#C7AD85]">
              {service.availability_status}
            </span>
          </div>

          <h1 className="font-atelier text-3xl sm:text-4xl text-white">{service.service_name}</h1>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/[0.08]">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#858D99] block">Departure</span>
              <span className="text-lg font-mono font-semibold">{service.departure_time}</span>
              <p className="text-xs text-[#B8BEC7]">{service.departure_location}</p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#858D99] block">Duration &amp; Distance</span>
              <span className="text-lg font-mono font-semibold flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#C7AD85]" />
                {formatDuration(service.duration_minutes)}
              </span>
              <p className="text-xs text-[#B8BEC7]">{service.distance_km ? `${service.distance_km} km` : 'Intercity'}</p>
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#858D99] block">Arrival</span>
              <span className="text-lg font-mono font-semibold">{service.arrival_time}</span>
              <p className="text-xs text-[#B8BEC7]">{service.arrival_location}</p>
            </div>
          </div>
        </div>

        {/* Multi-Leg Connection Breakdown (Train+Bus / Flight+Road) */}
        {Array.isArray(service.legs) && service.legs.length > 0 && (
          <div className="p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
              Multi-Leg Journey &amp; Transfer Breakdown
            </h2>
            <div className="space-y-3">
              {service.legs.map((leg) => (
                <div
                  key={leg.legOrder}
                  className="p-4 rounded-lg bg-[#060A10] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#C7AD85]">
                      Leg 0{leg.legOrder} · {leg.mode}
                    </span>
                    <h3 className="text-sm font-medium text-white">{leg.serviceName}</h3>
                    <p className="text-xs text-[#9BA3B2]">
                      {leg.from} → {leg.to}
                    </p>
                  </div>
                  <div className="text-left sm:text-right font-mono text-xs">
                    <div className="text-white">
                      {leg.departureTime} → {leg.arrivalTime}
                    </div>
                    <div className="text-[#858D99]">{formatDuration(leg.durationMinutes)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Intermediate Stops & Fare Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
              Boarding, Intermediate Stops &amp; Dropping Points
            </h2>
            <div className="space-y-3">
              {(service.stops || []).map((stop) => (
                <div
                  key={stop.id || stop.stop_order}
                  className="flex items-center justify-between p-3 rounded bg-[#060A10] border border-white/[0.08] text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C7AD85]" />
                    <div>
                      <div className="text-white font-medium">{stop.stop_name}</div>
                      <div className="text-[#858D99]">{stop.stop_city}</div>
                    </div>
                  </div>
                  <div className="font-mono text-[#B8BEC7]">
                    {stop.arrival_time ? `Arr ${stop.arrival_time}` : 'Origin'}
                    {stop.departure_time ? ` · Dep ${stop.departure_time}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-4">
              <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                Fare Breakdown ({passengers} {passengers === 1 ? 'Passenger' : 'Passengers'})
              </h2>
              <div className="text-xs text-[#9BA3B2] flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Travel Date: {travelDate}</span>
              </div>

              {(service.fares || []).map((fare) => (
                <div key={fare.id} className="p-3.5 rounded bg-[#060A10] border border-white/[0.08] space-y-1.5 text-xs">
                  <div className="flex justify-between text-white font-medium">
                    <span>{fare.seat_class}</span>
                    <span className="font-mono">
                      ₹{Math.round(fare.total_price * passengers).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#858D99] font-mono text-[11px]">
                    <span>Base: ₹{Math.round(fare.base_price * passengers).toLocaleString('en-IN')}</span>
                    <span>Taxes: ₹{Math.round(fare.taxes * passengers).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-white/[0.08] text-xs text-[#9BA3B2] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
                <span>{service.cancellation_policy}</span>
              </div>

              {!service.is_bookable && service.operator?.website && (
                <a
                  href={service.operator.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2"
                >
                  <span>Proceed to Operator Website</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
