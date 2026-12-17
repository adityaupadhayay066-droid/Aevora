import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  ArrowRightLeft,
  AlertCircle,
  ArrowRight,
  Compass,
  X,
} from 'lucide-react';
import StationAutocompleteInput from '../search/StationAutocompleteInput';

function getLocalDateISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function JourneySearch({ initialSource = '', initialDestination = '' }) {
  const navigate = useNavigate();
  const todayISO = useMemo(() => getLocalDateISO(0), []);

  const [source, setSource] = useState(initialSource || '');
  const [destination, setDestination] = useState(initialDestination || '');
  const [departureDate, setDepartureDate] = useState(() => getLocalDateISO(1));
  const [returnDate, setReturnDate] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialSource) setSource(initialSource);
  }, [initialSource]);

  useEffect(() => {
    if (initialDestination) setDestination(initialDestination);
  }, [initialDestination]);

  const handleSwap = () => {
    setSource(destination);
    setDestination(source);
    setFieldErrors({});
    setErrorMsg('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errors = {};
    const cleanSource = source.trim();
    const cleanDest = destination.trim();

    if (!cleanSource) {
      errors.source = 'Please enter a departure city.';
    }
    if (!cleanDest) {
      errors.destination = 'Please enter a destination.';
    }
    if (cleanSource && cleanDest && cleanSource.toLowerCase() === cleanDest.toLowerCase()) {
      errors.destination = 'Departure city and destination cannot be the same.';
    }
    if (!departureDate || !/^\d{4}-\d{2}-\d{2}$/.test(departureDate)) {
      errors.departureDate = 'Please select a departure date.';
    } else if (departureDate < todayISO) {
      errors.departureDate = 'Departure date cannot be in the past.';
    }
    if (returnDate && returnDate < departureDate) {
      errors.returnDate = 'Return date must be on or after the departure date.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMsg(Object.values(errors)[0]);
      return;
    }

    setErrorMsg('');
    const params = new URLSearchParams({
      from: cleanSource,
      to: cleanDest,
      date: departureDate,
      ...(returnDate ? { returnDate } : {}),
    });

    navigate(`/destinations?${params.toString()}`);
  };

  const labelCls =
    'block h-4 leading-4 text-[10px] font-sans font-medium uppercase tracking-[0.18em] text-[#9BA3B2] mb-1.5 truncate';

  return (
    <div className="w-full">
      <div className="rounded-lg p-5 sm:p-7 bg-[#080B11] border border-[#292E3A] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-[#292E3A]">
          <span className="inline-flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#CDB58F]">
            <Compass className="w-3.5 h-3.5" />
            AI Destination &amp; Journey Search
          </span>
          <span className="text-[10.5px] font-mono text-[#9BA3B2] hidden sm:inline">
            Attractions &bull; Day-by-Day Guide &bull; Activities
          </span>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 xl:grid-cols-[minmax(0,1.2fr)_40px_minmax(0,1.2fr)_175px_185px_165px] gap-3 items-end">
            <div className="md:col-span-5 xl:col-span-1 min-w-0">
              <StationAutocompleteInput
                id="home-from"
                label="From"
                value={source}
                onChange={(val) => {
                  setSource(val);
                  if (fieldErrors.source) setFieldErrors((p) => ({ ...p, source: undefined }));
                  setErrorMsg('');
                }}
                placeholder="e.g. Delhi, Mumbai, Bengaluru..."
                iconColor="#CDB58F"
                includeDestinations
                hasError={Boolean(fieldErrors.source)}
                required
                editorial
              />
            </div>

            <div className="md:col-span-2 xl:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={handleSwap}
                aria-label="Swap departure and destination"
                title="Swap locations"
                className="w-10 h-12 rounded-md bg-[#10141E] hover:border-[#CDB58F] border border-[#292E3A] flex items-center justify-center text-[#9BA3B2] hover:text-[#F5F3EF] transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4 rotate-90 md:rotate-0" />
              </button>
            </div>

            <div className="md:col-span-5 xl:col-span-1 min-w-0">
              <StationAutocompleteInput
                id="home-to"
                label="To"
                value={destination}
                onChange={(val) => {
                  setDestination(val);
                  if (fieldErrors.destination) {
                    setFieldErrors((p) => ({ ...p, destination: undefined }));
                  }
                  setErrorMsg('');
                }}
                placeholder="e.g. Manali, Ladakh, Goa, Udaipur..."
                iconColor="#CDB58F"
                includeDestinations
                hasError={Boolean(fieldErrors.destination)}
                required
                editorial
              />
            </div>

            {/* Departure Date */}
            <div className="md:col-span-4 xl:col-span-1 min-w-0">
              <label htmlFor="home-dep-date" className={labelCls}>
                Departure Date
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#CDB58F] pointer-events-none" />
                <input
                  id="home-dep-date"
                  type="date"
                  min={todayISO}
                  value={departureDate}
                  onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDepartureDate(next);
                    if (/^\d{4}-\d{2}-\d{2}$/.test(next) && returnDate && returnDate < next) {
                      setReturnDate(next);
                    }
                    setFieldErrors((p) => ({ ...p, departureDate: undefined }));
                    setErrorMsg('');
                  }}
                  aria-invalid={Boolean(fieldErrors.departureDate)}
                  className={`aveora-date-input w-full h-12 pl-10 pr-2.5 rounded-md bg-[#10141E] border ${
                    fieldErrors.departureDate
                      ? 'border-red-500/80'
                      : 'border-[#292E3A] focus:border-[#CDB58F]'
                  } focus:outline-none text-sm text-[#F5F3EF] [color-scheme:dark] transition-colors`}
                  required
                />
              </div>
            </div>

            {/* Return Date (Optional) */}
            <div className="md:col-span-4 xl:col-span-1 min-w-0">
              <label htmlFor="home-ret-date" className={labelCls}>
                Return Date (Optional)
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B2] pointer-events-none" />
                <input
                  id="home-ret-date"
                  type="date"
                  min={departureDate || todayISO}
                  value={returnDate}
                  onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
                  onChange={(e) => {
                    setReturnDate(e.target.value);
                    setFieldErrors((p) => ({ ...p, returnDate: undefined }));
                    setErrorMsg('');
                  }}
                  aria-invalid={Boolean(fieldErrors.returnDate)}
                  className={`aveora-date-input w-full h-12 pl-10 ${returnDate ? 'pr-8' : 'pr-2.5'} rounded-md bg-[#10141E] border ${
                    fieldErrors.returnDate
                      ? 'border-red-500/80'
                      : 'border-[#292E3A] focus:border-[#CDB58F]'
                  } focus:outline-none text-sm text-[#F5F3EF] [color-scheme:dark] transition-colors`}
                />
                {returnDate && (
                  <button
                    type="button"
                    onClick={() => setReturnDate('')}
                    aria-label="Clear return date"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9BA3B2] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Explore CTA */}
            <div className="md:col-span-4 xl:col-span-1">
              <button
                type="submit"
                className="w-full h-12 px-5 rounded-md bg-[#CDB58F] hover:bg-[#D8C3A0] text-[#080B11] font-sans text-[11px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>Explore</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 rounded-md bg-[#1D0B0E] border border-red-500/40 text-red-200 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
