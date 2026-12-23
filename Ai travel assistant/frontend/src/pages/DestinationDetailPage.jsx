import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Compass,
  Lightbulb,
  Loader2,
  MapPin,
  Mountain,
  Navigation,
  Sparkles,
  Sun,
  Train,
} from 'lucide-react';
import Container from '../components/ui/Container';
import DestinationBookingStudio from '../components/destination/DestinationBookingStudio';
import { dashboardApi } from '../services/api/dashboardApi';
import { mapDbDestination } from '../data/mapDbDestination';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useSavedDestinations } from '../hooks/useSavedDestinations';

export default function DestinationDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const initialFrom = (searchParams.get('from') || '').trim();
  const initialDate = (searchParams.get('date') || '').trim();
  const { isSaved: checkSaved, toggleSave } = useSavedDestinations();
  const reducedMotion = usePrefersReducedMotion();

  const [destination, setDestination] = useState(null);
  const [relatedDestinations, setRelatedDestinations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // null | 'not_found' | 'network'
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  const isSaved = destination ? checkSaved(destination) : false;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    const loadDestination = async () => {
      setIsLoading(true);
      setErrorState(null);
      setErrorMessage('');
      setDestination(null);

      try {
        const res = await dashboardApi.getDestinationById(id);
        if (cancelled) return;
        const mapped = mapDbDestination(res?.destination);
        if (!mapped) {
          setErrorState('not_found');
          setErrorMessage('Destination record could not be parsed.');
          return;
        }
        setDestination(mapped);

        try {
          const relRes = await dashboardApi.getDestinations({ limit: 5 });
          if (cancelled) return;
          const rel = (Array.isArray(relRes?.destinations) ? relRes.destinations : [])
            .map(mapDbDestination)
            .filter((d) => d && d.id !== mapped.id)
            .slice(0, 3);
          setRelatedDestinations(rel);
        } catch {
          if (!cancelled) setRelatedDestinations([]);
        }
      } catch (err) {
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 404) {
          setErrorState('not_found');
          setErrorMessage('This destination could not be located in the MySQL database.');
        } else {
          setErrorState('network');
          setErrorMessage(
            err?.response?.data?.message ||
              'Unable to load destination details from the MySQL backend.'
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    if (id) {
      loadDestination();
    } else {
      setIsLoading(false);
      setErrorState('not_found');
    }

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken]);

  if (isLoading) {
    return (
      <div className="min-h-[80vh] pt-32 pb-20 flex items-center justify-center bg-[#080E0B] text-[#F3F1E9]">
        <Container>
          <div className="max-w-lg mx-auto text-center space-y-3">
            <Loader2 className="w-10 h-10 text-[#C8AD80] mx-auto animate-spin" />
            <p className="text-sm text-[#A4ADA4]">Loading destination details from MySQL...</p>
          </div>
        </Container>
      </div>
    );
  }

  if (errorState || !destination) {
    return (
      <div className="min-h-[80vh] pt-32 pb-20 flex items-center justify-center bg-[#080E0B] text-[#F3F1E9]">
        <Container>
          <div className="max-w-lg mx-auto text-center">
            {errorState === 'network' ? (
              <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-4" />
            ) : (
              <Compass className="w-10 h-10 text-[#C8AD80] mx-auto mb-4 opacity-85" />
            )}
            <h1 className="font-atelier text-3xl text-[#F3F1E9] mb-2">
              {errorState === 'network' ? 'Backend Connection Error' : 'Destination Not Found'}
            </h1>
            <p className="text-sm text-[#A4ADA4] mb-7">
              {errorMessage || 'This sanctuary could not be located in the MySQL database.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {errorState === 'network' && (
                <button
                  type="button"
                  onClick={() => setReloadToken((t) => t + 1)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.3)] text-[#F3F1E9] text-xs font-semibold uppercase tracking-[0.2em] cursor-pointer"
                >
                  Retry
                </button>
              )}
              <Link
                to="/destinations"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-[4px] bg-[#C8AD80] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.2em]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Destinations</span>
              </Link>
            </div>
          </div>
        </Container>
      </div>
    );
  }

  const routeStops = [
    {
      name: destination.gatewayStation
        ? `${destination.gatewayStation.station_name} (${destination.gatewayStation.station_code})`
        : destination.startingStation || 'Regional Gateway',
      elevation: destination.gatewayStation?.station_code || 'Hub',
      role: 'Verified Railhead / Hub',
    },
    {
      name: destination.name,
      elevation: destination.state || destination.country || 'Sanctuary',
      role: 'Destination',
    },
  ];

  const experiences = destination.experiences || [];
  const tips = destination.travelTips || [];

  return (
    <div className="min-h-screen bg-[#080E0B] text-[#F3F1E9] pb-20 selection:bg-[#C8AD80]/30 selection:text-white">
      {/* 1. Cinematic Cover Photograph Hero (full-bleed behind floating navbar) */}
      <section className="relative min-h-[76vh] lg:min-h-[82vh] flex items-end pt-32 sm:pt-36 pb-16 sm:pb-20 overflow-hidden border-b border-[rgba(200,173,128,0.18)]">
        <div
          className={`absolute inset-0 bg-cover bg-center ${
            reducedMotion ? '' : 'scale-105 transition-transform duration-1000'
          }`}
          style={{ backgroundImage: `url('${destination.image}')` }}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-[#080E0B] via-[#080E0B]/55 to-[#05080D]/45" />

        <Container className="relative z-10 w-full">
          <div className="mb-6">
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 text-xs text-[#C7D0C7] hover:text-[#F3F1E9] bg-[#101A14]/80 px-3.5 py-2 rounded-[4px] border border-[rgba(200,173,128,0.22)] backdrop-blur-md transition-colors group"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
              <span>All Destinations</span>
            </Link>
          </div>

          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[#142019]/90 border border-[rgba(200,173,128,0.25)] text-xs text-[#F3F1E9]">
                <MapPin className="w-3.5 h-3.5 text-[#C8AD80]" />
                <span>
                  {destination.region}, {destination.country}
                </span>
              </span>
              <span className="text-[11px] font-sans uppercase tracking-[0.22em] text-[#C8AD80]">
                {destination.editorialTag}
              </span>
            </div>

            <motion.h1
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="font-atelier italic font-normal text-5xl sm:text-7xl lg:text-[84px] text-[#F3F1E9] tracking-tight leading-[1.03] mb-4"
            >
              {destination.name}
            </motion.h1>

            <p className="text-sm sm:text-lg text-[#B8C2B8] font-light max-w-2xl leading-relaxed mb-7">
              {destination.description}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('destination-booking-studio')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="h-11 px-6 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Book Journey &amp; Stay</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('ai-route-advisor')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="h-11 px-5 rounded-[4px] bg-[#142019]/90 hover:bg-[#1a2b21] border border-[rgba(200,173,128,0.3)] text-[#F3F1E9] text-xs uppercase tracking-[0.18em] inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Train className="w-3.5 h-3.5 text-[#C8AD80]" />
                <span>AI Route Advice</span>
              </button>

              <Link
                to={`/book?to=${encodeURIComponent(destination.name)}`}
                className="h-11 px-5 rounded-[4px] bg-[#101A14]/85 hover:border-[#C8AD80]/60 border border-[rgba(200,173,128,0.22)] text-[#F3F1E9] text-xs uppercase tracking-[0.18em] inline-flex items-center gap-2 transition-colors"
              >
                <Navigation className="w-3.5 h-3.5 text-[#C8AD80]" />
                <span>3D Planner</span>
              </Link>

              <button
                type="button"
                onClick={async () => {
                  try {
                    await toggleSave(destination);
                  } catch {
                    // Ignore bookmark failure
                  }
                }}
                className={`h-11 px-4 rounded-[4px] border text-xs uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-[#C8AD80] text-[#080E0B] border-[#C8AD80] font-medium'
                    : 'bg-[#101A14]/80 text-[#F3F1E9] border-[rgba(200,173,128,0.22)] hover:border-[#C8AD80]/60'
                }`}
              >
                {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5 text-[#C8AD80]" />}
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Key Metrics Strip */}
      <section className="relative z-20 -mt-8">
        <Container>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 p-5 sm:p-6 rounded-[6px] bg-[#101A14]/95 backdrop-blur-md border border-[rgba(200,173,128,0.22)] shadow-2xl">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.18)] flex items-center justify-center shrink-0">
                <Mountain className="w-4 h-4 text-[#C8AD80]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-[0.18em] text-[#809587]">
                  {destination.hasExactElevation ? 'Elevation' : 'Region'}
                </span>
                <span className="text-xs sm:text-sm font-medium text-[#F3F1E9] block truncate">
                  {destination.elevation}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.18)] flex items-center justify-center shrink-0">
                <Sun className="w-4 h-4 text-[#C8AD80]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-[0.18em] text-[#809587]">Climate</span>
                <span className="text-xs sm:text-sm font-medium text-[#F3F1E9] block truncate">
                  {destination.weather || 'Temperate'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.18)] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4 text-[#C8AD80]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-[0.18em] text-[#809587]">Best Time to Visit</span>
                <span className="text-xs sm:text-sm font-medium text-[#F3F1E9] block truncate">
                  {destination.bestSeason}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.18)] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-[#C8AD80]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-[0.18em] text-[#809587]">
                  {destination.estimatedBudget && destination.duration.startsWith('Est.')
                    ? 'Est. Budget'
                    : 'Estimated Duration'}
                </span>
                <span className="text-xs sm:text-sm font-medium text-[#F3F1E9] block truncate" title={destination.duration}>
                  {destination.duration}
                </span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 3. About, Experiences, Transit Corridor, Attractions & Travel Tips */}
      <section className="py-16 relative">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              {/* About the Destination */}
              <div className="rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-6 sm:p-8 space-y-3">
                <span className="text-[10px] font-sans uppercase tracking-[0.24em] text-[#C8AD80] block">
                  About {destination.name}
                </span>
                <h2 className="font-atelier text-3xl text-[#F3F1E9] font-normal">
                  Sanctuary Overview
                </h2>
                <p className="text-sm text-[#A4ADA4] font-light leading-relaxed">
                  {destination.about || destination.description}
                </p>
              </div>

              {/* Transit Corridor Schematic */}
              <div className="rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-6 sm:p-8">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Train className="w-4 h-4 text-[#C8AD80]" />
                    <h3 className="text-base font-medium text-[#F3F1E9]">Transit Corridor</h3>
                  </div>
                  <span className="text-[10.5px] font-mono text-[#809587]">
                    {destination.startingStation}
                  </span>
                </div>

                <div className="p-4 rounded-[4px] bg-[#080E0B] border border-[rgba(200,173,128,0.16)] mb-6">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#C8AD80] block mb-1">
                    Primary Gateway
                  </span>
                  <p className="text-xs sm:text-sm text-[#F3F1E9] font-light">
                    {destination.transitGateway}
                  </p>
                </div>

                <div className="relative py-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    {routeStops.map((stop, idx) => (
                      <div key={idx} className="p-3.5 rounded-[4px] bg-[#142019] border border-[rgba(200,173,128,0.16)]">
                        <span className="text-[10px] font-mono text-[#C8AD80] block mb-1">
                          0{idx + 1} • {stop.elevation}
                        </span>
                        <h4 className="text-sm font-medium text-[#F3F1E9]">{stop.name}</h4>
                        <span className="text-[11px] text-[#A4ADA4]">{stop.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Practical Travel Tips */}
              <div className="rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-6 sm:p-8">
                <div className="flex items-center gap-2 mb-4">
                  <Lightbulb className="w-4 h-4 text-[#C8AD80]" />
                  <h3 className="text-base font-medium text-[#F3F1E9]">Essential Travel Tips</h3>
                </div>
                <ul className="space-y-3">
                  {tips.map((tip, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-xs sm:text-sm text-[#A4ADA4] font-light leading-relaxed"
                    >
                      <span className="font-mono text-[11px] text-[#C8AD80] mt-0.5">0{i + 1}</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right Column: Top Attractions & Recommended Experiences */}
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-[6px] bg-[#142019] border border-[rgba(200,173,128,0.2)] p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#C8AD80]" />
                  <h3 className="text-base font-medium text-[#F3F1E9]">Top Attractions</h3>
                </div>
                <div className="space-y-3">
                  {destination.highlights?.length > 0 ? (
                    destination.highlights.map((highlight, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 p-3 rounded-[4px] bg-[#101A14] border border-[rgba(200,173,128,0.14)]"
                      >
                        <Check className="w-4 h-4 text-[#C8AD80] shrink-0 mt-0.5" />
                        <span className="text-xs sm:text-sm text-[#F3F1E9] font-light">
                          {highlight}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#809587]">
                      No attractions recorded for this destination in the database yet.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-[6px] bg-[#101A14] border border-[rgba(200,173,128,0.18)] p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C8AD80]" />
                  <h3 className="text-base font-medium text-[#F3F1E9]">
                    Culinary &amp; Local Highlights
                  </h3>
                </div>
                <div className="space-y-3">
                  {experiences.length > 0 ? (
                    experiences.map((exp, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-[4px] bg-[#142019]/70 border border-white/[0.08] text-xs sm:text-sm text-[#A4ADA4] font-light"
                      >
                        {exp}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#809587]">
                      No culinary recommendations recorded in the database for this destination yet.
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-[rgba(200,173,128,0.16)] flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById('destination-booking-studio')
                        ?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="w-full py-3 rounded-[4px] bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Book Journey &amp; Stays</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                  <Link
                    to={`/book?to=${encodeURIComponent(destination.name)}`}
                    className="w-full py-2.5 rounded-[4px] bg-[#142019] hover:border-[#C8AD80] border border-[rgba(200,173,128,0.22)] text-[#F3F1E9] text-[11px] font-mono uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Book & Plan Journey</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 3.5 Interactive AI Route Advisor, Destination Booking & Post-Booking Hotel / Hostel Stays */}
      <DestinationBookingStudio
        key={`${destination.id}-${initialFrom}-${initialDate}`}
        destination={destination}
        initialFrom={initialFrom}
        initialDate={initialDate}
      />

      {/* 4. Related Indian Sanctuaries */}
      {relatedDestinations.length > 0 && (
        <section className="py-14 border-t border-[rgba(200,173,128,0.16)]">
          <Container>
            <div className="flex items-baseline justify-between mb-7">
              <div>
                <span className="text-[10px] font-sans uppercase tracking-[0.24em] text-[#C8AD80]">
                  Continue Exploring
                </span>
                <h3 className="font-atelier text-3xl text-[#F3F1E9] mt-1">
                  More Indian Sanctuaries
                </h3>
              </div>

              <Link
                to="/destinations"
                className="text-xs font-medium text-[#C8AD80] hover:text-[#F3F1E9] flex items-center gap-1 transition-colors"
              >
                <span>View All</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedDestinations.map((rel) => (
                <Link
                  key={rel.id}
                  to={rel.slug}
                  className="group rounded-xl overflow-hidden bg-[#101A14] border border-[rgba(200,173,128,0.18)] hover:border-[#C8AD80]/55 flex flex-col justify-between transition-colors"
                >
                  <div className="relative h-40 bg-[#080E0B] overflow-hidden">
                    <img
                      src={rel.image}
                      alt={rel.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#080E0B]/80 backdrop-blur-sm border border-white/10 text-[10px] font-sans uppercase tracking-[0.16em] text-[#C8AD80]">
                      {rel.region}
                    </span>
                  </div>
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-atelier text-xl text-[#F3F1E9] group-hover:text-[#C8AD80] transition-colors truncate">
                        {rel.name}
                      </h4>
                      <p className="text-xs text-[#A4ADA4] truncate">{rel.elevation}</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#C8AD80] shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}
    </div>
  );
}
