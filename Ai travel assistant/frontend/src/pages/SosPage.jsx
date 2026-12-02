import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import Container from '../components/ui/Container';
import { useAuth } from '../context/AuthContext';
import { dashboardApi } from '../services/api/dashboardApi';
import { AtelierEmblem } from '../features/ai-studio/components/StudioPrimitives';

const EMERGENCY_TYPES = [
  'Medical Emergency',
  'Security / RPF Assistance',
  'Transit Disruption / Stranded',
  'Personal Safety',
];

export default function SosPage({ embedded = false }) {
  const { user, isAuthenticated } = useAuth();

  const [emergencyType, setEmergencyType] = useState(EMERGENCY_TYPES[0]);
  const [locationName, setLocationName] = useState('');
  const [coords, setCoords] = useState({ latitude: null, longitude: null });
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [medicalConditions, setMedicalConditions] = useState('');
  const [armedConfirm, setArmedConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [dispatchResult, setDispatchResult] = useState(null);

  const handleCaptureLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Enter your station or location manually.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocating(false);
      },
      () => {
        setError('Unable to read GPS coordinates. Please enter your station, train, or coach details below.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (!armedConfirm || submitting) return;

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        emergency_type: emergencyType,
        location_name: locationName.trim() || undefined,
        latitude: coords.latitude,
        longitude: coords.longitude,
        note: note.trim() || undefined,
        blood_group: bloodGroup.trim() || undefined,
        medical_conditions: medicalConditions.trim() || undefined,
      };
      const res = await dashboardApi.triggerSOS(payload);
      setDispatchResult(res);
      setArmedConfirm(false);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Unable to reach Aveora SOS dispatch service. Call 139 / 112 directly if in immediate danger.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="space-y-6 font-atelier-sans">
      <header className="space-y-2 pb-5 border-b border-[#8B2635]/40">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#E4B8B8]" />
          <span className="text-[10px] uppercase tracking-[0.24em] text-[#E4B8B8]">
            Emergency Dispatch • Helplines 182 / 139 / 112
          </span>
        </div>
        <h1 className="font-atelier font-light text-3xl sm:text-4xl text-[#F1F3ED] tracking-[-0.02em]">
          Emergency SOS Console
        </h1>
        <p className="text-xs sm:text-sm text-[#A6B1A7] max-w-2xl leading-relaxed">
          Dispatches an authenticated or guest passenger emergency alert directly to{' '}
          <span className="font-mono text-[#C4A77D]">POST /api/security/sos</span> with optional
          GPS coordinates, train/coach notes, and medical context.
        </p>
      </header>

      {/* Immediate Official Helplines Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { code: '139', label: 'Indian Railways Helpline' },
          { code: '182', label: 'Railway Protection Force (RPF)' },
          { code: '112', label: 'National Emergency Response' },
        ].map((line) => (
          <a
            key={line.code}
            href={`tel:${line.code}`}
            className="p-4 rounded-[2px] bg-[#191012] border border-[#8B2635]/45 hover:border-[#C4A77D]/60 flex items-center justify-between transition-colors"
          >
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#E4B8B8]">
                {line.label}
              </p>
              <p className="font-mono text-xl text-[#F1F3ED] tabular-nums mt-0.5">{line.code}</p>
            </div>
            <PhoneCall className="w-4 h-4 text-[#C4A77D]" />
          </a>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-[2px] bg-[#1B1212] border border-[#8B2635] text-xs text-[#E4B8B8] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {dispatchResult && (
        <div
          role="status"
          className="p-6 rounded-[2px] bg-[#142219] border border-[#315B40] space-y-2"
        >
          <div className="flex items-center gap-2 text-[#91B39A]">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-[10.5px] uppercase tracking-[0.22em] font-semibold">
              SOS Dispatch Recorded • Alert #{dispatchResult.alertId}
            </span>
          </div>
          <p className="text-sm text-[#F1F3ED]">{dispatchResult.message}</p>
          {dispatchResult.mapsLink && (
            <a
              href={dispatchResult.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-mono text-[#C4A77D] underline pt-1"
            >
              View Locked GPS Coordinates →
            </a>
          )}
        </div>
      )}

      <form
        onSubmit={handleDispatch}
        className="p-6 sm:p-8 rounded-[2px] bg-[#0E1511]/90 border border-[#8B2635]/50 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#C4A77D]/14">
          <div className="flex items-center gap-2">
            <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span className="text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
              {isAuthenticated
                ? `Passenger: ${user?.name || user?.email}`
                : 'Guest Emergency Dispatch Mode'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCaptureLocation}
            disabled={locating}
            className="atelier-btn-brass px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>
              {locating
                ? 'Acquiring GPS...'
                : coords.latitude
                ? `${coords.latitude}, ${coords.longitude}`
                : 'Attach GPS Coordinates'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="sos-type"
              className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
            >
              Emergency Category
            </label>
            <select
              id="sos-type"
              value={emergencyType}
              onChange={(e) => setEmergencyType(e.target.value)}
              className="atelier-input w-full h-11 px-3 text-sm"
            >
              {EMERGENCY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sos-location"
              className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
            >
              Station, Train # or Location
            </label>
            <input
              id="sos-location"
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g. Train 12005 • Coach B2, Ambala"
              className="atelier-input w-full h-11 px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="sos-blood"
              className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
            >
              Blood Group (Optional)
            </label>
            <input
              id="sos-blood"
              type="text"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              placeholder="e.g. O+"
              className="atelier-input w-full h-11 px-3.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="sos-medical"
              className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
            >
              Medical Notes / Allergies (Optional)
            </label>
            <input
              id="sos-medical"
              type="text"
              value={medicalConditions}
              onChange={(e) => setMedicalConditions(e.target.value)}
              placeholder="Optional medical context"
              className="atelier-input w-full h-11 px-3.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="sos-note"
            className="block text-[10px] uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
          >
            Situation Details / Coach & Berth
          </label>
          <textarea
            id="sos-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Describe immediate assistance required..."
            className="atelier-input w-full p-3.5 text-sm"
          />
        </div>

        {/* Deliberate Two-Step Confirmation Guard */}
        <div className="p-4 rounded-[2px] bg-[#191012] border border-[#8B2635]/50 flex items-start gap-3">
          <input
            id="sos-confirm-arm"
            type="checkbox"
            checked={armedConfirm}
            onChange={(e) => setArmedConfirm(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#8B2635] cursor-pointer"
          />
          <label
            htmlFor="sos-confirm-arm"
            className="text-xs text-[#E4B8B8] leading-relaxed cursor-pointer select-none"
          >
            I confirm this is a genuine emergency request and authorize Aveora to log this SOS
            dispatch and alert security responders.
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={!armedConfirm || submitting}
            className="px-6 h-12 rounded-[2px] bg-[#8B2635] hover:bg-[#a12c3e] disabled:opacity-40 disabled:cursor-not-allowed text-[#F1F3ED] text-[11px] font-semibold uppercase tracking-[0.22em] transition-colors cursor-pointer"
          >
            {submitting ? 'Dispatching SOS Alert...' : 'Confirm & Dispatch SOS'}
          </button>

          {!embedded && (
            <Link
              to="/"
              className="atelier-btn-ghost px-5 h-12 flex items-center justify-center"
            >
              Return Home
            </Link>
          )}
        </div>
      </form>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen pt-24 sm:pt-28 pb-16 bg-[#0B100D] atelier-grain text-[#F1F3ED]">
      <Container className="max-w-4xl mx-auto">{content}</Container>
    </div>
  );
}
