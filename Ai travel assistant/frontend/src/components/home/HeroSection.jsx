import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin, Clock, Search, SunMedium, Compass,
  Instagram, User as UserIcon,
} from 'lucide-react';
import TravelHeroScene from '../../scenes/TravelHeroScene';
import JourneySearch from './JourneySearch';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

/**
 * Destination corridors.
 * - India first (Shimla, Manali/Rohtang, Leh, Darjeeling, Jaipur, Agra, Munnar), then 2 international.
 * - `duration` is an approximate one-way journey for the stated waypoints.
 * - `typicalTemp` is only a fallback shown (labelled "typical") when live weather is unavailable.
 * - `stationCode` is sent to /user/weather — make sure your backend recognises these codes.
 */
const heroDestinations = [
  {
    id: 'shimla',
    title1: 'SHIMLA',
    title2: 'RIDGE',
    location: 'Shimla',
    subLocation: 'Himachal Pradesh, India',
    stationCode: 'SML',
    waypoint1: 'Kalka',
    waypoint1Sub: '656m • Railway Gateway',
    waypoint2: 'Shimla',
    waypoint2Sub: '2,205m • Hill Capital',
    typicalTemp: '18°',
    duration: '5h 30min',
    bgImage: 'https://images.unsplash.com/photo-1597074866923-dc0589150358?auto=format&fit=crop&w=2560&q=90',
    mission: 'Plan the UNESCO Kalka–Shimla toy train with Shatabdi connections from New Delhi and verified Himachal bus links.',
    vision: 'Live timetable checks, seat-availability alerts and weather-aware onward transfers up to the Ridge.',
  },
  {
    id: 'rohtang',
    title1: 'ROHTANG',
    title2: 'PASS',
    location: 'Manali',
    subLocation: 'Himachal Pradesh, India',
    stationCode: 'KUU',
    waypoint1: 'Manali',
    waypoint1Sub: '2,050m • Beas Valley',
    waypoint2: 'Rohtang Pass',
    waypoint2Sub: '3,978m • Pir Panjal Crest',
    typicalTemp: '8°',
    duration: '2h 30min',
    bgImage: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=90',
    mission: 'Route Delhi–Chandigarh–Kullu–Manali journeys with pass permit status and Atal Tunnel alternatives.',
    vision: 'Landslide, snow and closure alerts so you pick the right day and the right road.',
  },
  {
    id: 'leh',
    title1: 'LEH',
    title2: 'LADAKH',
    location: 'Leh',
    subLocation: 'Ladakh, India',
    stationCode: 'IXL',
    waypoint1: 'Leh',
    waypoint1Sub: '3,524m • Kushok Bakula Airport',
    waypoint2: 'Khardung La',
    waypoint2Sub: '5,359m • High Mountain Pass',
    typicalTemp: '6°',
    duration: '2h 30min',
    bgImage: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=2560&q=90',
    mission: 'Combine direct flights into Leh with Manali–Leh and Srinagar–Leh highway planning.',
    vision: 'Acclimatisation-aware itineraries and live pass status for the high Himalaya.',
  },
  {
    id: 'darjeeling',
    title1: 'DARJEELING',
    title2: 'HIMALAYA',
    location: 'Darjeeling',
    subLocation: 'West Bengal, India',
    stationCode: 'DJ',
    waypoint1: 'New Jalpaiguri',
    waypoint1Sub: 'NJP • Railhead',
    waypoint2: 'Darjeeling',
    waypoint2Sub: '2,042m • Tea Country',
    typicalTemp: '14°',
    duration: '7h 30min',
    bgImage: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=2560&q=90',
    mission: 'Connect Kolkata and Guwahati trains to NJP, then the UNESCO Darjeeling Himalayan Railway or shared jeeps.',
    vision: 'Fog and landslide-aware routing with sunrise Tiger Hill timing built in.',
  },
  {
    id: 'jaipur',
    title1: 'JAIPUR',
    title2: 'PINK CITY',
    location: 'Jaipur',
    subLocation: 'Rajasthan, India',
    stationCode: 'JP',
    waypoint1: 'New Delhi',
    waypoint1Sub: 'NDLS • 216m',
    waypoint2: 'Jaipur Jn',
    waypoint2Sub: '431m • Pink City',
    typicalTemp: '26°',
    duration: '4h 30min',
    bgImage: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=2560&q=90',
    mission: 'Compare Delhi–Jaipur Shatabdi and Vande Bharat-class trains, buses and flights in one view.',
    vision: 'Heritage-circuit planning for Amber Fort, Hawa Mahal and the Golden Triangle.',
  },
  {
    id: 'agra',
    title1: 'AGRA',
    title2: 'TAJ MAHAL',
    location: 'Agra',
    subLocation: 'Uttar Pradesh, India',
    stationCode: 'AGC',
    waypoint1: 'Hazrat Nizamuddin',
    waypoint1Sub: 'NZM • Gatimaan Express',
    waypoint2: 'Agra Cantt',
    waypoint2Sub: 'AGC • ~6 km to Taj Mahal',
    typicalTemp: '25°',
    duration: '1h 40min',
    bgImage: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=2560&q=90',
    mission: 'Plan same-day Taj Mahal trips on the fast Delhi–Agra corridor with first/last train timings.',
    vision: 'Sunrise slots, Friday-closure reminders and smooth Agra Fort and Fatehpur Sikri add-ons.',
  },
  {
    id: 'munnar',
    title1: 'MUNNAR',
    title2: 'TEA HILLS',
    location: 'Munnar',
    subLocation: 'Kerala, India',
    stationCode: 'COK',
    waypoint1: 'Kochi',
    waypoint1Sub: 'COK • Sea level',
    waypoint2: 'Munnar',
    waypoint2Sub: '1,532m • Western Ghats',
    typicalTemp: '19°',
    duration: '4h 00min',
    bgImage: 'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=2560&q=90',
    mission: 'Link Kochi airport and Aluva rail with KSRTC buses and cabs into the Western Ghats.',
    vision: 'Monsoon-aware road advisories with Alleppey backwater extensions.',
  },
  {
    id: 'zermatt',
    title1: 'ZERMATT',
    title2: 'PEAKS',
    location: 'Gornergrat',
    subLocation: 'Valais, Swiss Alps',
    stationCode: 'ZMT',
    waypoint1: 'Zermatt',
    waypoint1Sub: '1,608m • Gornergrat Bahn',
    waypoint2: 'Gornergrat',
    waypoint2Sub: '3,089m • Summit Station',
    typicalTemp: '8°',
    duration: '33min',
    bgImage: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=2560&q=90',
    mission: 'Coordinate Swiss rail, Täsch shuttle and the Gornergrat cogwheel from Zurich or Geneva.',
    vision: 'Weather-aware mountain transfers around seasonal passes and closures.',
  },
  {
    id: 'banff',
    title1: 'BANFF',
    title2: 'ROCKIES',
    location: 'Lake Louise',
    subLocation: 'Alberta, Canadian Rockies',
    stationCode: 'YBA',
    waypoint1: 'Banff Townsite',
    waypoint1Sub: '1,383m • Bow Valley',
    waypoint2: 'Sentinel Pass',
    waypoint2Sub: '2,611m • Larch Valley',
    typicalTemp: '9°',
    duration: '45min',
    bgImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2560&q=90',
    mission: 'Join Calgary airport transfers, Roam transit and trailhead shuttles into one plan.',
    vision: 'Live park-corridor status, parking alerts and trail conditions.',
  },
];

// Fallback if a remote background fails to load
const FALLBACK_BG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d4a3a"/><stop offset="1" stop-color="#0B100D"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/></svg>'
  );

const SPLINE_PATH = 'M 12 30 Q 80 -12, 145 44 T 225 80';
const AUTOPLAY_MS = 9000;

/** Preloads the image; swaps to a fallback if it errors (so the scene is never blank). */
function useSafeImage(src) {
  const [resolved, setResolved] = useState(src);
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => !cancelled && setResolved(src);
    img.onerror = () => !cancelled && setResolved(FALLBACK_BG);
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);
  return resolved;
}

const formatTemp = (raw) => {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number') return `${Math.round(raw)}°`;
  const str = String(raw).trim();
  return str.endsWith('°') ? str : `${str}°`;
};

export default function HeroSection({ onSearchSelect }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [weatherData, setWeatherData] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(true);

  const { user, isAuthenticated } = useAuth();
  const currentDest = heroDestinations[activeIdx];
  const bgImage = useSafeImage(currentDest.bgImage);

  // Live weather — clears stale data immediately when destination changes
  useEffect(() => {
    let isMounted = true;
    setWeatherData(null);
    setLoadingWeather(true);

    api
      .get(`/user/weather?stationCode=${currentDest.stationCode}`)
      .then((res) => {
        if (isMounted && res?.data) setWeatherData(res.data);
      })
      .catch(() => {
        if (isMounted) setWeatherData(null);
      })
      .finally(() => {
        if (isMounted) setLoadingWeather(false);
      });

    return () => {
      isMounted = false;
    };
  }, [currentDest.stationCode]);

  // Gentle autoplay — pauses while the search drawer is open
  useEffect(() => {
    if (isSearchOpen) return undefined;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return undefined;

    const t = setTimeout(
      () => setActiveIdx((i) => (i + 1) % heroDestinations.length),
      AUTOPLAY_MS
    );
    return () => clearTimeout(t);
  }, [activeIdx, isSearchOpen]);

  const scrollToSection = useCallback((id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const toggleSearch = () => setIsSearchOpen((v) => !v);

  const liveTemp = formatTemp(weatherData?.temp ?? weatherData?.temperature);
  const displayTemp = liveTemp || currentDest.typicalTemp;
  const tempIsLive = Boolean(liveTemp);

  return (
    <section className="relative min-h-screen w-full flex flex-col justify-center items-center overflow-hidden bg-transparent py-6 sm:py-10 select-none">
      {/* 1. Cinematic scene */}
      <TravelHeroScene bgImage={bgImage} />

      {/* 2. Glass viewport frame */}
      <div className="relative z-10 w-full max-w-[1360px] px-3 sm:px-6 my-auto">
        {/* min-h (not fixed h) so the search drawer can expand without clipping */}
        <div className="luminous-viewport-frame w-full min-h-[580px] lg:min-h-[640px] p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-4 relative overflow-hidden transition-all duration-700">

          {/* TOP NAV */}
          <div className="flex items-center justify-between w-full relative z-20 pb-4 border-b border-white/15">
            <Link
              to="/"
              className="border border-white/85 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-[3px] transition-all hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className="font-display font-bold text-xs sm:text-sm tracking-[0.25em] text-white uppercase">
                TRAVEL<span className="text-[#C4A77D]">IQ</span>
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-7 lg:gap-10 text-white/90" aria-label="Primary">
              <Link to="/about" className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors">
                ABOUT US
              </Link>
              <Link to="/explore" className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors">
                TOURS
              </Link>
              <Link to="/destinations" className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors">
                LOCATIONS
              </Link>
              <button
                type="button"
                onClick={() => scrollToSection('footer-section')}
                className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors cursor-pointer"
              >
                CONTACT US
              </button>
            </nav>

            <div className="flex items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={toggleSearch}
                className="text-white/80 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
                aria-label="Toggle search drawer"
                aria-expanded={isSearchOpen}
                title="Search routes"
              >
                <Search className="w-[18px] h-[18px] text-white" />
              </button>

              {isAuthenticated ? (
                <Link
                  to="/profile"
                  className="w-8 h-8 rounded-full border border-white/70 overflow-hidden flex items-center justify-center bg-[#17221A] text-white font-medium text-xs hover:border-[#C4A77D] transition-colors"
                  title={user?.name || 'User Profile'}
                >
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name || 'User'} className="w-full h-full object-cover" />
                  ) : (
                    <span>{(user?.name || 'U').charAt(0).toUpperCase()}</span>
                  )}
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="w-8 h-8 rounded-full border border-white/60 overflow-hidden flex items-center justify-center bg-white/10 text-white/90 hover:text-white hover:border-white transition-colors"
                  title="Sign In"
                >
                  <UserIcon className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>

          {/* MAIN HERO CONTENT */}
          <div className="relative z-20 flex flex-col lg:flex-row items-start lg:items-center justify-between w-full my-auto gap-6 pt-2">
            {/* key re-mounts the block so the change animates (needs tailwindcss-animate) */}
            <div key={currentDest.id} className="max-w-xl text-left animate-in fade-in duration-700">
              <h1 className="font-display font-extrabold text-5xl sm:text-7xl lg:text-[5.5rem] tracking-tight text-white uppercase leading-[0.90] drop-shadow-[0_4px_28px_rgba(0,0,0,0.7)] break-words">
                {currentDest.title1}
                <br />
                {currentDest.title2}
              </h1>

              <div className="flex flex-wrap items-center gap-2 mt-4 text-xs sm:text-sm text-white/90 font-medium tracking-wide drop-shadow">
                <MapPin className="w-4 h-4 text-white" />
                <span>{currentDest.location}</span>
                {currentDest.subLocation && (
                  <>
                    <span className="text-white/40">•</span>
                    <span className="text-white/80">{currentDest.subLocation}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={toggleSearch}
                  aria-expanded={isSearchOpen}
                  className="px-5 py-2.5 rounded-full bg-[#315B40]/90 hover:bg-[#3b6d4d] border border-white/20 text-xs sm:text-sm font-semibold text-white tracking-wider uppercase transition-all shadow-[0_8px_20px_rgba(0,0,0,0.4)] flex items-center gap-2 cursor-pointer backdrop-blur-md"
                >
                  <Search className="w-3.5 h-3.5 text-[#C4A77D]" />
                  <span>{isSearchOpen ? 'Close Search' : 'Plan Your Journey'}</span>
                </button>
              </div>
            </div>

            {/* Route spline with waypoints */}
            <div
              key={`route-${currentDest.id}`}
              className="hidden lg:block absolute left-[52%] top-[42%] -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none animate-in fade-in duration-700"
              aria-hidden="true"
            >
              <div className="absolute -left-16 -top-10 flex flex-col items-center">
                <span className="text-[11px] font-mono font-semibold text-white tracking-wider drop-shadow-md whitespace-nowrap">
                  {currentDest.waypoint1}
                </span>
                <span className="text-[9px] font-mono text-white/70 whitespace-nowrap">
                  {currentDest.waypoint1Sub}
                </span>
                <div className="w-2.5 h-2.5 rounded-full bg-white border border-white/80 mt-1 shadow-[0_0_10px_#FFF]" />
              </div>

              <svg width="240" height="110" viewBox="0 0 240 110" fill="none" className="overflow-visible">
                <path
                  d={SPLINE_PATH}
                  stroke="rgba(255, 255, 255, 0.85)"
                  strokeWidth="1.8"
                  strokeDasharray="4 4"
                  className="drop-shadow-[0_0_10px_rgba(255,255,255,0.9)]"
                />
                <circle r="3.5" fill="#FFFFFF" className="motion-safe:animate-pulse">
                  <animateMotion path={SPLINE_PATH} dur="4.5s" repeatCount="indefinite" />
                </circle>
              </svg>

              <div className="absolute right-0 top-20 translate-x-1/2 flex flex-col items-center">
                <div className="w-2.5 h-2.5 rounded-full bg-white border border-white/80 mb-1 shadow-[0_0_10px_#FFF]" />
                <span className="text-[11px] font-mono font-semibold text-white tracking-wider drop-shadow-md whitespace-nowrap">
                  {currentDest.waypoint2}
                </span>
                <span className="text-[9px] font-mono text-white/70 whitespace-nowrap">
                  {currentDest.waypoint2Sub}
                </span>
              </div>
            </div>

            {/* Weather + duration */}
            <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between w-full lg:w-auto gap-5 text-right drop-shadow-md">
              <div className="flex flex-col items-start lg:items-end">
                <div className="flex items-center gap-2.5 text-white">
                  <SunMedium className="w-7 h-7 text-white" />
                  <span
                    className={`text-3xl font-display font-bold tracking-tight transition-opacity ${loadingWeather ? 'opacity-50' : 'opacity-100'
                      }`}
                  >
                    {displayTemp}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-white/60 mt-0.5">
                  {loadingWeather ? 'Fetching weather…' : tempIsLive ? 'Live' : 'Typical'}
                </span>
              </div>

              <div className="flex items-center gap-2 text-white/95 text-xs sm:text-sm font-mono mt-1" title="Approximate journey time">
                <Clock className="w-4 h-4 text-white/80" />
                <span>~{currentDest.duration}</span>
              </div>
            </div>
          </div>

          {/* SEARCH DRAWER */}
          {isSearchOpen && (
            <div className="relative z-30 animate-in fade-in slide-in-from-top-4 duration-300 select-text">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#0E1611]/95 backdrop-blur-2xl border border-white/20 shadow-2xl">
                <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#91B39A]">
                    <Compass className="w-4 h-4 text-[#C4A77D]" />
                    <span>Plan a journey to {currentDest.location}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(false)}
                    className="text-xs text-white/70 hover:text-white cursor-pointer px-2 py-1 rounded-md bg-white/5 hover:bg-white/10"
                  >
                    Close
                  </button>
                </div>
                {/* defaultDestination / onSelect are optional — wire them up in JourneySearch if supported */}
                <JourneySearch
                  defaultDestination={currentDest.location}
                  onSelect={onSearchSelect}
                />
              </div>
            </div>
          )}

          {/* BOTTOM ROW */}
          <div className="relative z-20 flex flex-col sm:flex-row items-start sm:items-end justify-between w-full pt-4 border-t border-white/15 gap-6">
            {/* Stepper — wraps so 9 destinations still fit on mobile */}
            <div
              className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs sm:text-sm font-mono font-semibold text-white"
              role="tablist"
              aria-label="Destinations"
            >
              {heroDestinations.map((dest, i) => {
                const isActive = activeIdx === i;
                const label = String(i + 1).padStart(2, '0');
                return (
                  <React.Fragment key={dest.id}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveIdx(i)}
                      className={`transition-all duration-300 cursor-pointer ${isActive
                          ? 'text-white scale-110 font-bold drop-shadow-[0_0_8px_#FFF]'
                          : 'text-white/45 hover:text-white/80'
                        }`}
                      aria-label={`Show ${dest.location}, ${dest.subLocation}`}
                      title={dest.location}
                    >
                      {label}
                    </button>
                    {isActive && (
                      <div className="w-8 sm:w-12 h-[2px] bg-white rounded-full shadow-[0_0_8px_#FFF]" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div key={`mv-${currentDest.id}`} className="hidden md:grid grid-cols-2 gap-8 max-w-xl text-left animate-in fade-in duration-700">
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90 mb-1.5 font-sans">
                  Mission
                </h4>
                <p className="text-xs leading-relaxed text-white/75">{currentDest.mission}</p>
              </div>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90 mb-1.5 font-sans">
                  Vision
                </h4>
                <p className="text-xs leading-relaxed text-white/75">{currentDest.vision}</p>
              </div>
            </div>
          </div>

          {/* Social strip */}
          <div className="hidden xl:flex flex-col items-center gap-5 text-white/75 absolute right-4 lg:right-5 top-1/2 -translate-y-1/2 z-20">
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:scale-125 transition-all text-xs font-bold font-serif"
              title="Facebook"
              aria-label="Facebook"
            >
              f
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:scale-125 transition-all"
              title="Instagram"
              aria-label="Instagram"
            >
              <Instagram className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:scale-125 transition-all text-xs font-bold"
              title="Twitter / X"
              aria-label="Twitter / X"
            >
              𝕏
            </a>
          </div>
        </div>
      </div>

      {/* 3. Mist transition */}
      <div
        className="absolute bottom-0 inset-x-0 h-32 pointer-events-none z-20"
        style={{
          background:
            'linear-gradient(to top, #0B100D 10%, rgba(11, 16, 13, 0.85) 45%, rgba(11, 16, 13, 0.2) 80%, transparent 100%)',
        }}
      />
    </section>
  );
}