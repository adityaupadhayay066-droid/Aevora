import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Cloud,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  Heart,
  Loader2,
  MapPin,
  Share2,
  Sparkles,
  Sun,
  Train,
  Wind,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { resolveMediaUrl } from '../../services/api';

function resolveDestImage(url) {
  if (!url) return '/images/hero-starry-lake.jpg';
  if (url.startsWith('/images/')) return url;
  return resolveMediaUrl(url) || '/images/hero-starry-lake.jpg';
}

function describeWmoCode(code) {
  if (code === 0) return { label: 'Clear Sky', icon: Sun };
  if (code >= 1 && code <= 3) return { label: 'Partly Cloudy', icon: CloudSun };
  if (code === 45 || code === 48) return { label: 'Misty / Fog', icon: Cloud };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Rain / Showers', icon: CloudRain };
  if (code >= 71 && code <= 77) return { label: 'Snowfall', icon: Cloud };
  if (code >= 95) return { label: 'Thunderstorm', icon: CloudRain };
  return { label: 'Cloudy', icon: Cloud };
}

export default function AIStudioOverviewPage() {
  const { isAuthenticated } = useAuth();

  const [destinations, setDestinations] = useState([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [loadingDest, setLoadingDest] = useState(true);

  const [favorites, setFavorites] = useState([]);
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [selectedNode, setSelectedNode] = useState(null);
  const [upcomingJourney, setUpcomingJourney] = useState(null);
  const [weatherState, setWeatherState] = useState({ loading: false, data: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    setLoadingDest(true);
    aiStudioApi
      .getDestinations()
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.destinations)
          ? res.destinations
          : Array.isArray(res)
          ? res
          : [];
        setDestinations(list);
      })
      .catch(() => {
        if (!cancelled) setDestinations([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDest(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setFavorites([]);
      setGraphData({ nodes: [], links: [] });
      setUpcomingJourney(null);
      return undefined;
    }

    let cancelled = false;
    Promise.allSettled([
      aiStudioApi.getFavorites(),
      aiStudioApi.getGraphData(),
      aiStudioApi.getMyBookings({ page: 1, limit: 1 }),
      aiStudioApi.getTravelHistory(),
    ]).then(([favRes, graphRes, bookingsRes, historyRes]) => {
      if (cancelled) return;
      if (favRes.status === 'fulfilled') {
        const list = Array.isArray(favRes.value?.favorites)
          ? favRes.value.favorites
          : Array.isArray(favRes.value)
          ? favRes.value
          : [];
        setFavorites(list);
      }
      if (graphRes.status === 'fulfilled' && graphRes.value) {
        const nodes = Array.isArray(graphRes.value.nodes) ? graphRes.value.nodes : [];
        const links = Array.isArray(graphRes.value.links) ? graphRes.value.links : [];
        setGraphData({ nodes, links });
        if (nodes.length > 0) setSelectedNode(nodes[0]);
      }
      const latestBooking =
        bookingsRes.status === 'fulfilled' ? bookingsRes.value?.bookings?.[0] : null;
      const latestTrip =
        historyRes.status === 'fulfilled'
          ? (Array.isArray(historyRes.value) ? historyRes.value[0] : historyRes.value?.trips?.[0])
          : null;
      setUpcomingJourney(latestBooking || latestTrip || null);
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const featured = destinations[featuredIndex] || null;

  useEffect(() => {
    if (!featured?.name) {
      setWeatherState({ loading: false, data: null, error: '' });
      return undefined;
    }
    let cancelled = false;
    setWeatherState((prev) => ({ ...prev, loading: true, error: '' }));

    const fetchLiveWeather = async () => {
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            featured.name
          )}&count=1&language=en&format=json`
        );
        const geoJson = await geoRes.json();
        const place = geoJson?.results?.[0];
        if (!place) {
          if (!cancelled) {
            setWeatherState({ loading: false, data: null, error: 'Location coordinates unavailable.' });
          }
          return;
        }
        const forecastRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`
        );
        const forecastJson = await forecastRes.json();
        if (!cancelled && forecastJson?.current) {
          setWeatherState({
            loading: false,
            error: '',
            data: {
              city: place.name,
              temp: Math.round(forecastJson.current.temperature_2m),
              feelsLike: Math.round(forecastJson.current.apparent_temperature),
              humidity: Math.round(forecastJson.current.relative_humidity_2m),
              wind: Math.round(forecastJson.current.wind_speed_10m),
              code: forecastJson.current.weather_code,
              high:
                forecastJson.daily?.temperature_2m_max?.[0] != null
                  ? Math.round(forecastJson.daily.temperature_2m_max[0])
                  : null,
              low:
                forecastJson.daily?.temperature_2m_min?.[0] != null
                  ? Math.round(forecastJson.daily.temperature_2m_min[0])
                  : null,
            },
          });
        }
      } catch {
        if (!cancelled) {
          setWeatherState({ loading: false, data: null, error: 'Live weather unavailable right now.' });
        }
      }
    };

    fetchLiveWeather();
    return () => {
      cancelled = true;
    };
  }, [featured?.name]);
  const discoverCards = useMemo(() => {
    if (destinations.length <= 1) return destinations;
    return destinations.filter((_, idx) => idx !== featuredIndex).slice(0, 3);
  }, [destinations, featuredIndex]);

  const isFavorited = (dest) =>
    Boolean(
      dest &&
        favorites.some(
          (f) =>
            String(f.dest_name || f.destination || f.route_name || '').toLowerCase() ===
            String(dest.name || '').toLowerCase()
        )
    );

  const handleToggleFavorite = async (dest) => {
    if (!isAuthenticated || !dest) return;
    const existing = favorites.find(
      (f) =>
        String(f.dest_name || f.destination || f.route_name || '').toLowerCase() ===
        String(dest.name || '').toLowerCase()
    );
    try {
      if (existing?.id) {
        await aiStudioApi.deleteFavorite(existing.id);
        setFavorites((prev) => prev.filter((f) => f.id !== existing.id));
      } else {
        const res = await aiStudioApi.createFavorite({
          source_code: 'DEL',
          dest_code: String(dest.name || 'DEST').slice(0, 4).toUpperCase(),
          dest_name: dest.name,
          route_name: `Explore ${dest.name}`,
        });
        if (res?.favorite) {
          setFavorites((prev) => [res.favorite, ...prev]);
        }
      }
    } catch {
      // Ignore if rate-limited or offline
    }
  };

  // Layout compact SVG nodes in a circular ring for the Dashboard Graph card
  const miniGraphNodes = useMemo(() => {
    const list = graphData.nodes.slice(0, 10);
    return list.map((node, i) => {
      const angle = (i / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      const rx = i === 0 ? 160 : 160 + Math.cos(angle) * 105;
      const ry = i === 0 ? 95 : 95 + Math.sin(angle) * 65;
      return { ...node, x: rx, y: ry };
    });
  }, [graphData.nodes]);

  const miniNodeById = useMemo(() => {
    const map = new Map();
    miniGraphNodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [miniGraphNodes]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* ─── LEFT COLUMN (7/12): FEATURED AI EXPERIENCE + DISCOVER DESTINATIONS ─── */}
      <div className="lg:col-span-7 space-y-5">
        {/* Featured AI Experience Card */}
        <section className="relative h-[340px] sm:h-[380px] rounded-2xl overflow-hidden bg-[#0A1416] border border-white/20 shadow-xl">
          {loadingDest ? (
            <div className="w-full h-full animate-pulse bg-white/10" />
          ) : featured ? (
            <>
              <img
                src={resolveDestImage(featured.image_url)}
                alt={featured.name}
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#060E10] via-[#060E10]/40 to-black/25"
              />

              {/* Top Row: Location Pill + AI Indicator + Prev/Next */}
              <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#091416]/75 backdrop-blur-md border border-white/20 text-xs text-[#F5F2EA]">
                    <MapPin className="w-3.5 h-3.5 text-[#C7AD85]" />
                    <span>
                      {featured.state}, {featured.country}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C7AD85]/20 backdrop-blur-md border border-[#C7AD85]/50 text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                    <Sparkles className="w-3 h-3" />
                    <span>AI Recommended</span>
                  </span>
                </div>

                {destinations.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setFeaturedIndex((i) => (i - 1 + destinations.length) % destinations.length)
                      }
                      aria-label="Previous destination"
                      className="w-8 h-8 rounded-full bg-[#091416]/75 hover:bg-white/20 border border-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeaturedIndex((i) => (i + 1) % destinations.length)}
                      aria-label="Next destination"
                      className="w-8 h-8 rounded-full bg-white text-[#091416] hover:bg-[#C7AD85] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Bottom Overlay: Title, Description, Actions */}
              <div className="absolute bottom-5 inset-x-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-lg space-y-1.5">
                  <h2 className="font-atelier text-3xl sm:text-4xl text-white leading-tight">
                    {featured.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#D0D7D8] font-light line-clamp-2">
                    {featured.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(featured)}
                      aria-label="Toggle favorite destination"
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                        isFavorited(featured)
                          ? 'bg-[#C7AD85] border-[#C7AD85] text-[#091416]'
                          : 'bg-[#091416]/75 border-white/25 text-white hover:border-[#C7AD85]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFavorited(featured) ? 'fill-current' : ''}`} />
                    </button>
                  )}
                  <Link
                    to={`/destinations/${featured.slug || featured.id}`}
                    className="h-10 px-4 rounded-xl bg-white/95 hover:bg-[#C7AD85] text-[#091416] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Explore</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-[#A5A8AD]">
              No destinations available in database.
            </div>
          )}
        </section>

        {/* Left Bottom: Discover Destinations */}
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h3 className="font-atelier text-2xl text-white">Discover Destinations</h3>
              <p className="text-xs text-[#D0D7D8]">
                {destinations.length > 0
                  ? `${destinations.length} verified destinations synced from database`
                  : 'Curated destinations from Aveora backend'}
              </p>
            </div>
            <Link
              to="/ai-studio/discover"
              className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/20 text-xs text-[#F5F2EA] transition-colors"
            >
              Explore destinations
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {discoverCards.map((dest) => (
              <article
                key={dest.id}
                className="group rounded-2xl overflow-hidden bg-white/[0.08] backdrop-blur-md border border-white/15 hover:border-[#C7AD85]/55 flex flex-col justify-between transition-colors"
              >
                <Link to={`/destinations/${dest.slug || dest.id}`} className="block relative h-32 bg-[#071113]">
                  <img
                    src={resolveDestImage(dest.image_url)}
                    alt={dest.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#071113]/75 border border-white/15 text-[10px] text-[#F5F2EA]">
                    {dest.state || dest.country}
                  </span>
                </Link>

                <div className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/destinations/${dest.slug || dest.id}`}
                      className="font-atelier text-lg text-white group-hover:text-[#C7AD85] truncate transition-colors"
                    >
                      {dest.name}
                    </Link>
                    {isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(dest)}
                        aria-label={`Favorite ${dest.name}`}
                        className="text-[#C7AD85] cursor-pointer"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFavorited(dest) ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#D0D7D8] line-clamp-2">{dest.description}</p>
                  <div className="pt-1 flex items-center justify-between text-[10px] font-mono text-[#C7AD85]">
                    <span className="truncate">{dest.best_time_to_visit || 'Year-round'}</span>
                    <Link to={`/destinations/${dest.slug || dest.id}`} className="hover:underline shrink-0">
                      View &rarr;
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* ─── RIGHT COLUMN (5/12): INTELLIGENCE + JOURNEY + GRAPH MAP + ANALYTICS ─── */}
      <div className="lg:col-span-5 space-y-5">
        {/* Top Row: Two Compact Info Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Card A: Travel Intelligence */}
          <div className="p-4 rounded-2xl bg-[#F5F2EA]/92 text-[#0D191B] border border-white/40 shadow-lg space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
                <Compass className="w-3.5 h-3.5 text-[#8B6F3D]" />
                <span>Travel Intelligence</span>
              </span>
              <Link to="/ai-studio/trip-planner" className="text-[10px] font-mono text-[#8B6F3D] hover:underline">
                AI Plan &rarr;
              </Link>
            </div>
            <p className="font-atelier text-xl text-[#0D191B] leading-tight truncate">
              {featured?.name || 'Select Destination'}
            </p>
            <div className="text-xs text-[#2E3D40] space-y-1">
              <p>
                <span className="font-semibold">Season:</span>{' '}
                {featured?.best_time_to_visit || 'Available on destination'}
              </p>
              <p className="line-clamp-2">
                {featured?.safety_info || featured?.local_transport || 'Verified destination intelligence.'}
              </p>
            </div>
          </div>

          {/* Card B: Journey Overview */}
          <div className="p-4 rounded-2xl bg-[#F3E7E9]/92 text-[#1A1316] border border-white/40 shadow-lg space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
                <Train className="w-3.5 h-3.5 text-[#7A3E48]" />
                <span>Journey Overview</span>
              </span>
              <Link to="/book" className="text-[10px] font-mono text-[#7A3E48] hover:underline">
                Book &rarr;
              </Link>
            </div>
            {upcomingJourney ? (
              <>
                <p className="font-atelier text-xl text-[#1A1316] truncate">
                  {upcomingJourney.destination || upcomingJourney.destination_station_code || 'Active Trip'}
                </p>
                <div className="text-xs text-[#4A3237] space-y-1 font-mono">
                  <p className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {String(
                        upcomingJourney.journey_date ||
                          upcomingJourney.departure_date ||
                          upcomingJourney.booking_date ||
                          ''
                      ).slice(0, 10) || 'Scheduled'}
                    </span>
                  </p>
                  <p className="truncate">
                    {upcomingJourney.train_number
                      ? `Train #${upcomingJourney.train_number}`
                      : upcomingJourney.travel_mode || upcomingJourney.booking_status || 'Confirmed'}
                  </p>
                </div>
              </>
            ) : (
              <div className="text-xs text-[#4A3237] space-y-1.5">
                <p className="font-medium">No upcoming journeys yet</p>
                <p>Search routes and stays in Book Trip to see your itinerary here.</p>
              </div>
            )}
          </div>
        </div>

        {/* Middle: Interactive Destination Network Graph */}
        <section className="p-4 rounded-2xl bg-white/[0.10] backdrop-blur-md border border-white/20 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-white">
              <Share2 className="w-4 h-4 text-[#C7AD85]" />
              <span>Interactive Network Graph</span>
            </span>
            <Link
              to="/ai-studio/knowledge-graph"
              className="text-[11px] font-mono text-[#C7AD85] hover:underline"
            >
              Full Graph &rarr;
            </Link>
          </div>

          {!isAuthenticated ? (
            <div className="h-48 rounded-xl bg-[#091416]/60 border border-white/10 flex flex-col items-center justify-center text-center p-4 space-y-2">
              <p className="text-xs text-[#D0D7D8]">
                Sign in to explore your live city, station, and booking network.
              </p>
              <Link
                to="/login"
                className="px-4 py-1.5 rounded-full bg-[#C7AD85] text-[#091416] text-xs font-semibold"
              >
                Sign In
              </Link>
            </div>
          ) : miniGraphNodes.length === 0 ? (
            <div className="h-48 rounded-xl bg-[#091416]/60 border border-white/10 flex items-center justify-center text-xs text-[#A5A8AD]">
              No graph relationships recorded yet.
            </div>
          ) : (
            <div className="relative h-48 rounded-xl bg-[#091416]/55 border border-white/10 overflow-hidden">
              <svg viewBox="0 0 320 190" className="w-full h-full">
                {graphData.links.map((lk, idx) => {
                  const s = miniNodeById.get(lk.source?.id || lk.source);
                  const t = miniNodeById.get(lk.target?.id || lk.target);
                  if (!s || !t) return null;
                  return (
                    <line
                      key={idx}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      stroke="rgba(199,173,133,0.35)"
                      strokeWidth="1.2"
                    />
                  );
                })}
                {miniGraphNodes.map((node) => {
                  const isSelected = selectedNode?.id === node.id;
                  const fill =
                    node.group === 'user'
                      ? '#C7AD85'
                      : node.group === 'city'
                      ? '#7DD3FC'
                      : node.group === 'booking'
                      ? '#86EFAC'
                      : '#F5F2EA';
                  return (
                    <g
                      key={node.id}
                      onClick={() => setSelectedNode(node)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={isSelected ? 8 : 5.5}
                        fill={fill}
                        stroke="#091416"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </svg>

              {selectedNode && (
                <div className="absolute bottom-2.5 left-2.5 right-2.5 px-3 py-2 rounded-xl bg-[#F5F2EA]/95 text-[#091416] text-xs flex items-center justify-between gap-2 shadow-lg">
                  <div className="min-w-0">
                    <span className="text-[9px] font-mono uppercase tracking-wider text-[#8B6F3D] block">
                      {selectedNode.group}
                    </span>
                    <span className="font-medium truncate block">{selectedNode.label}</span>
                  </div>
                  <Link
                    to="/ai-studio/knowledge-graph"
                    className="text-[10px] font-mono text-[#091416] underline shrink-0"
                  >
                    Inspect
                  </Link>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Bottom: Live Weather & Temperature */}
        <section className="p-5 rounded-2xl bg-white/[0.10] backdrop-blur-md border border-white/20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-white">
              Live Weather {featured?.name ? `• ${featured.name}` : ''}
            </span>
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C7AD85]">
              Open-Meteo Live
            </span>
          </div>

          {weatherState.loading ? (
            <div className="py-4 flex items-center gap-2 text-xs text-[#D0D7D8]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C7AD85]" />
              <span>Fetching live temperature &amp; weather...</span>
            </div>
          ) : weatherState.data ? (
            (() => {
              const cond = describeWmoCode(weatherState.data.code);
              const CondIcon = cond.icon;
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#C7AD85]/18 border border-[#C7AD85]/40 flex items-center justify-center">
                        <CondIcon className="w-5 h-5 text-[#C7AD85]" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">{cond.label}</p>
                        <p className="text-[11px] font-mono text-[#D0D7D8]">
                          Feels like {weatherState.data.feelsLike}°C
                          {weatherState.data.high != null && weatherState.data.low != null
                            ? ` • H:${weatherState.data.high}° L:${weatherState.data.low}°`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-atelier text-4xl text-white tabular-nums">
                      {weatherState.data.temp}°C
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10 text-xs font-mono text-[#D0D7D8]">
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#091416]/55 border border-white/10">
                      <Droplets className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>Humidity: {weatherState.data.humidity}%</span>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#091416]/55 border border-white/10">
                      <Wind className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>Wind: {weatherState.data.wind} km/h</span>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <p className="text-xs text-[#D0D7D8]">
              {weatherState.error || 'Select a destination to view live weather.'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
