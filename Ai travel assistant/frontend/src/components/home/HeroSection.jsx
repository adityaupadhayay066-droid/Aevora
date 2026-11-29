import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin, Clock, Search, SunMedium, Compass,
  Instagram, User as UserIcon, X
} from 'lucide-react';
import TravelHeroScene from '../../scenes/TravelHeroScene';
import JourneySearch from './JourneySearch';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

/**
 * Geographically authentic, verified corridors matching reference design
 */
const heroDestinations = [
  {
    index: '01',
    title1: 'SHAM',
    title2: 'SHIMLA',
    location: 'Shimla',
    subLocation: 'Himachal Pradesh, India',
    stationCode: 'YOS',
    waypoint1: 'New Delhi',
    waypoint1Sub: '2,872m • Alpine Ridge',
    waypoint2: 'Shimla',
    waypoint2Sub: 'Sentinel Dome • 2,470m',
    temperature: '27°',
    duration: '3d 16h 32min',
    bgImage: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2560&q=90',
    mission: 'Intelligent multimodal routing harmonizing passenger rail, air corridors, and alpine highway transit with verified timetables and seamless connections.',
    vision: 'Dynamic real-time travel intelligence with adaptive layover forecasting, automated rerouting, and integrated mountain transit coordinates.',
  },
  {
    index: '02',
    title1: 'ZERMATT',
    title2: 'PEAKS',
    location: 'Gornergrat Crest',
    subLocation: 'Valais, Swiss Alps',
    stationCode: 'ZMT',
    waypoint1: 'Täsch Terminal',
    waypoint1Sub: '1,449m • Matterhorn Gotthard',
    waypoint2: 'Gornergrat Crest',
    waypoint2Sub: '3,089m • Summit Station',
    temperature: '14°',
    duration: '1d 08h 45min',
    bgImage: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=2560&q=90',
    mission: 'Precision Glacier Express rail coordination connecting international airports directly with high-altitude alpine cogwheels and funiculars.',
    vision: 'Zero-friction transit awareness dynamically scheduling mountain transfers around alpine weather shifts and seasonal passes.',
  },
  {
    index: '03',
    title1: 'BANFF',
    title2: 'ROCKIES',
    location: 'Lake Louise',
    subLocation: 'Alberta, Canadian Rockies',
    stationCode: 'BNF',
    waypoint1: 'Bow Valley',
    waypoint1Sub: '1,384m • Trans-Canada Hub',
    waypoint2: 'Sentinel Pass',
    waypoint2Sub: '2,611m • Larch Valley Crest',
    temperature: '19°',
    duration: '2d 12h 10min',
    bgImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2560&q=90',
    mission: 'Trans-continental route optimization weaving passenger rail, mountain shuttle networks, and pristine national park trailheads.',
    vision: 'Comprehensive expedition planning with unified transit passes, automated schedule sync, and live park corridor status.',
  },
  {
    index: '04',
    title1: 'ROHTANG',
    title2: 'HIMALAYAS',
    location: 'Solang Pass',
    subLocation: 'Himachal Pradesh, India',
    stationCode: 'KLK',
    waypoint1: 'Solang Gateway',
    waypoint1Sub: '2,050m • Valley Entrance',
    waypoint2: 'Rohtang Crest',
    waypoint2Sub: '3,978m • Pir Panjal Pass',
    temperature: '11°',
    duration: '1d 18h 20min',
    bgImage: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2560&q=90',
    mission: 'Synchronized high-altitude UNESCO mountain railway timetables paired with verified regional coach networks and highway passes.',
    vision: 'Intelligent weather-adaptive routing navigating monsoon corridors and high mountain passes with verified ground transfers.',
  },
];

export default function HeroSection({ onSearchSelect }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [weatherData, setWeatherData] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(true);

  const { user, isAuthenticated } = useAuth();
  const currentDest = heroDestinations[activeIdx];

  // Fetch real weather telemetry from backend API if available
  useEffect(() => {
    let isMounted = true;
    setLoadingWeather(true);

    api.get(`/user/weather?stationCode=${currentDest.stationCode}`)
      .then((res) => {
        if (isMounted && res.data) {
          setWeatherData(res.data);
        }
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

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative min-h-screen w-full flex flex-col justify-center items-center overflow-hidden bg-transparent py-6 sm:py-10 select-none">
      {/* 1. Cinematic 3D Aerial Mountain Valley Scene (Granite Peaks, Mist, Birds, Sunlight) */}
      <TravelHeroScene bgImage={currentDest.bgImage} />

      {/* 2. MASTER FLOATING TRANSLUCENT GLASS VIEWPORT FRAME (Exact Yosemite Reference Aesthetic) */}
      <div className="relative z-10 w-full max-w-[1360px] px-3 sm:px-6 my-auto">
        <div className="luminous-viewport-frame w-full min-h-[580px] lg:h-[84vh] max-h-[820px] p-6 sm:p-8 lg:p-10 flex flex-col justify-between relative overflow-hidden transition-all duration-700">

          {/* TOP NAVIGATION ROW INSIDE CARD (Matches Reference Screenshot) */}
          <div className="flex items-center justify-between w-full relative z-20 pb-4 border-b border-white/15">
            {/* Left: Boxed Frame Brand Logo */}
            <Link
              to="/"
              className="border border-white/85 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-[3px] transition-all hover:bg-white/10 group cursor-pointer"
            >
              <span className="font-display font-bold text-xs sm:text-sm tracking-[0.25em] text-white uppercase">
                TRAVEL<span className="text-[#C4A77D]">IQ</span>
              </span>
            </Link>

            {/* Center: Spaced Navigation Links */}
            <nav className="hidden md:flex items-center gap-7 lg:gap-10 text-white/90">
              <Link
                to="/about"
                className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors"
              >
                ABOUT US
              </Link>
              <Link
                to="/explore"
                className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors"
              >
                TOURS
              </Link>
              <Link
                to="/destinations"
                className="text-[11px] lg:text-xs font-semibold tracking-[0.22em] uppercase hover:text-white transition-colors"
              >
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

            {/* Right: Search Icon & User Avatar */}
            <div className="flex items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => setIsSearchOpen(!isSearchOpen)}
                className="text-white/80 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
                aria-label="Toggle search drawer"
                title="Search routes"
              >
                <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-white" />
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

          {/* MAIN HERO CONTENT ROW */}
          <div className="relative z-20 flex flex-col lg:flex-row items-start lg:items-center justify-between w-full my-auto gap-6 pt-2">
            {/* Left: Giant Bold Destination Title & Location Pin */}
            <div className="max-w-xl text-left">
              <h1 className="font-display font-extrabold text-5xl sm:text-7xl lg:text-[5.5rem] tracking-tight text-white uppercase leading-[0.90] drop-shadow-[0_4px_28px_rgba(0,0,0,0.7)]">
                {currentDest.title1}
                <br />
                {currentDest.title2}
              </h1>

              {/* Subtitle Pin with Authentic Location */}
              <div className="flex items-center gap-2 mt-4 text-xs sm:text-sm text-white/90 font-medium tracking-wide drop-shadow">
                <MapPin className="w-4 h-4 text-white" />
                <span>{currentDest.location}</span>
                {currentDest.subLocation && (
                  <>
                    <span className="text-white/40">•</span>
                    <span className="text-white/80">{currentDest.subLocation}</span>
                  </>
                )}
              </div>

              {/* Action Trigger Button */}
              <div className="flex items-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(!isSearchOpen)}
                  className="px-5 py-2.5 rounded-full bg-[#315B40]/90 hover:bg-[#3b6d4d] border border-white/20 text-xs sm:text-sm font-semibold text-white tracking-wider uppercase transition-all shadow-[0_8px_20px_rgba(0,0,0,0.4)] flex items-center gap-2 cursor-pointer backdrop-blur-md"
                >
                  <Search className="w-3.5 h-3.5 text-[#C4A77D]" />
                  <span>{isSearchOpen ? 'Close Search' : 'Plan Your Journey'}</span>
                </button>
              </div>
            </div>

            {/* Center-Slope Mountain Waypoint Route Spline (Exact Reference Style) */}
            <div className="hidden lg:block absolute left-[52%] top-[42%] -translate-x-1/2 -translate-y-1/2 pointer-events-none select-none">
              {/* Waypoint 1: Bettmerhorn Ridge */}
              <div className="absolute -left-16 -top-10 flex flex-col items-center">
                <span className="text-[11px] font-mono font-semibold text-white tracking-wider drop-shadow-md whitespace-nowrap">
                  {currentDest.waypoint1}
                </span>
                <span className="text-[9px] font-mono text-white/70 whitespace-nowrap">
                  {currentDest.waypoint1Sub}
                </span>
                <div className="w-2.5 h-2.5 rounded-full bg-white border border-white/80 mt-1 shadow-[0_0_10px_#FFF]" />
              </div>

              {/* Smooth Curved Spline Trailing Across Mountain Face */}
              <svg width="240" height="110" viewBox="0 0 240 110" fill="none" className="overflow-visible">
                <path
                  d="M 12 30 Q 80 -12, 145 44 T 225 80"
                  stroke="rgba(255, 255, 255, 0.85)"
                  strokeWidth="1.8"
                  strokeDasharray="4 4"
                  className="drop-shadow-[0_0_10px_rgba(255,255,255,0.9)]"
                />
                {/* Moving Transit Pulse Beacon */}
                <circle r="3.5" fill="#FFFFFF" className="animate-pulse">
                  <animateMotion
                    path="M 12 30 Q 80 -12, 145 44 T 225 80"
                    dur="4.5s"
                    repeatCount="indefinite"
                  />
                </circle>
              </svg>

              {/* Waypoint 2: Yosemite Valley Sentinel Dome */}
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

            {/* Right: Weather & Duration Telemetry (Matches Reference Design) */}
            <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between w-full lg:w-auto gap-5 text-right drop-shadow-md">
              {/* Weather Telemetry */}
              <div className="flex items-center gap-2.5 text-white">
                <SunMedium className="w-7 h-7 text-white" />
                <span className="text-3xl font-display font-bold tracking-tight">
                  {weatherData?.temp || currentDest.temperature}
                </span>
              </div>

              {/* Transit Duration */}
              <div className="flex items-center gap-2 text-white/95 text-xs sm:text-sm font-mono mt-1">
                <Clock className="w-4 h-4 text-white/80" />
                <span>{currentDest.duration}</span>
              </div>
            </div>
          </div>

          {/* EXPANDABLE MULTIMODAL SEARCH DRAWER */}
          {isSearchOpen && (
            <div className="relative z-30 my-4 animate-in fade-in slide-in-from-top-4 duration-300">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#0E1611]/95 backdrop-blur-2xl border border-white/20 shadow-2xl">
                <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#91B39A]">
                    <Compass className="w-4 h-4 text-[#C4A77D]" />
                    <span>Synchronized Journey Planning • TravelIQ</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(false)}
                    className="text-xs text-white/70 hover:text-white cursor-pointer px-2 py-1 rounded-md bg-white/5 hover:bg-white/10"
                  >
                    Close
                  </button>
                </div>
                <JourneySearch />
              </div>
            </div>
          )}

          {/* BOTTOM ROW (01 —— 02 03 04 Stepper + Mission & Vision Columns) */}
          <div className="relative z-20 flex flex-col sm:flex-row items-start sm:items-end justify-between w-full pt-4 border-t border-white/15 gap-6">
            {/* Left: 01 —— 02  03  04 Interactive Carousel Stepper */}
            <div className="flex items-center gap-3.5 text-xs sm:text-sm font-mono font-semibold text-white select-none">
              {heroDestinations.map((dest, i) => {
                const isActive = activeIdx === i;
                return (
                  <React.Fragment key={dest.index}>
                    <button
                      type="button"
                      onClick={() => setActiveIdx(i)}
                      className={`transition-all duration-300 cursor-pointer ${isActive
                        ? 'text-white scale-110 font-bold drop-shadow-[0_0_8px_#FFF]'
                        : 'text-white/45 hover:text-white/80'
                        }`}
                      aria-label={`Switch to destination ${dest.index}`}
                    >
                      {dest.index}
                    </button>
                    {isActive && (
                      <div className="w-12 sm:w-16 h-[2px] bg-white rounded-full transition-all duration-500 shadow-[0_0_8px_#FFF]" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Right: Mission & Vision Editorial Columns (Matches Reference Design) */}
            <div className="hidden md:grid grid-cols-2 gap-8 max-w-xl text-left">
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90 mb-1.5 font-sans">
                  Mission
                </h4>
                <p className="text-xs leading-relaxed text-white/75">
                  {currentDest.mission}
                </p>
              </div>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/90 mb-1.5 font-sans">
                  Vision
                </h4>
                <p className="text-xs leading-relaxed text-white/75">
                  {currentDest.vision}
                </p>
              </div>
            </div>
          </div>

          {/* Far Right Vertical Social Media Strip (Exact Reference Detail) */}
          <div className="hidden xl:flex flex-col items-center gap-5 text-white/75 absolute right-4 lg:right-5 top-1/2 -translate-y-1/2 z-20">
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:scale-125 transition-all text-xs font-bold font-serif"
              title="Facebook"
            >
              f
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:scale-125 transition-all"
              title="Instagram"
            >
              <Instagram className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:scale-125 transition-all text-xs font-bold"
              title="Twitter / X"
            >
              𝕏
            </a>
          </div>
        </div>
      </div>

      {/* 3. SOFT ATMOSPHERIC MIST TRANSITION TO SECTIONS BELOW */}
      <div
        className="absolute bottom-0 inset-x-0 h-32 pointer-events-none z-20"
        style={{
          background: 'linear-gradient(to top, #0B100D 10%, rgba(11, 16, 13, 0.85) 45%, rgba(11, 16, 13, 0.2) 80%, transparent 100%)'
        }}
      />
    </section>
  );
}
