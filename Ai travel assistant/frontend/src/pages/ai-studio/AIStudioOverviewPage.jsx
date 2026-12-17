import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Cloud,
  CloudRain,
  CloudSun,
  Compass,
  Crosshair,
  Droplets,
  Heart,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  Send,
  Share2,
  Sparkles,
  Sun,
  Train,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { resolveMediaUrl } from '../../services/api';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

const STARTER_AI_QUESTIONS = [
  'Best 3-day itinerary for Jaipur',
  'Fastest rail route from Delhi to Varanasi',
  'Hidden gems in Himachal Pradesh',
];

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

function getLocalTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function AIStudioOverviewPage() {
  const { isAuthenticated } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  const [destinations, setDestinations] = useState([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [loadingDest, setLoadingDest] = useState(true);

  const [favorites, setFavorites] = useState([]);

  // Journey Overview (separated into upcoming vs completed)
  const [upcomingJourney, setUpcomingJourney] = useState(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [loadingJourneys, setLoadingJourneys] = useState(false);

  // Interactive Network Graph
  const [graphState, setGraphState] = useState({ loading: false, error: '', nodes: [], links: [] });
  const [selectedNode, setSelectedNode] = useState(null);
  const [graphZoom, setGraphZoom] = useState(1);
  const [graphPan, setGraphPan] = useState({ x: 0, y: 0 });
  const panStartRef = useRef(null);

  // Ask Aveora AI Copilot Entry Point
  const [aiQuery, setAiQuery] = useState('');
  const [aiReply, setAiReply] = useState(null); // { text, source, error }
  const [aiLoading, setAiLoading] = useState(false);

  // Live Weather (Local & Destination)
  const [destSearchInput, setDestSearchInput] = useState('');
  const [searchedDestName, setSearchedDestName] = useState('');
  const [destWeather, setDestWeather] = useState({ loading: false, data: null, error: '' });
  const [localWeather, setLocalWeather] = useState({ loading: false, data: null, error: '' });

  // Fetch destinations from backend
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

  // Fetch user-specific favorites, journeys, and knowledge graph
  useEffect(() => {
    if (!isAuthenticated) {
      setFavorites([]);
      setGraphState({ loading: false, error: '', nodes: [], links: [] });
      setSelectedNode(null);
      setUpcomingJourney(null);
      setCompletedCount(0);
      return undefined;
    }

    let cancelled = false;
    setLoadingJourneys(true);
    setGraphState((prev) => ({ ...prev, loading: true, error: '' }));

    Promise.allSettled([
      aiStudioApi.getFavorites(),
      aiStudioApi.getGraphData(),
      aiStudioApi.getMyBookings({ page: 1, limit: 25 }),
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
        setGraphState({ loading: false, error: '', nodes, links });
        if (nodes.length > 0) setSelectedNode(nodes[0]);
      } else {
        setGraphState({
          loading: false,
          error: graphRes.reason?.response?.data?.message || 'Unable to load network graph.',
          nodes: [],
          links: [],
        });
      }

      // Separate upcoming journeys (>= today, non-cancelled) from completed/past journeys
      const today = getLocalTodayISO();
      const rawBookings = Array.isArray(bookingsRes.value?.bookings)
        ? bookingsRes.value.bookings
        : [];
      const rawTrips =
        historyRes.status === 'fulfilled'
          ? Array.isArray(historyRes.value)
            ? historyRes.value
            : historyRes.value?.trips || []
          : [];

      const normalizedAll = [
        ...rawBookings
          .filter((b) => String(b.booking_status || '').toLowerCase() !== 'cancelled')
          .map((b) => ({
            id: `bk-${b.id}`,
            title: b.destination_station_code
              ? `${b.source_station_code || 'Origin'} → ${b.destination_station_code}`
              : 'Rail Journey',
            date: b.journey_date ? String(b.journey_date).slice(0, 10) : null,
            transport: b.train_number ? `Train #${b.train_number}` : b.transport_type || 'Train',
            status: b.booking_status || 'Confirmed',
          })),
        ...rawTrips.map((t) => ({
          id: `tr-${t.id}`,
          title: t.destination ? `${t.source || 'Origin'} → ${t.destination}` : 'Planned Trip',
          date: t.departure_date ? String(t.departure_date).slice(0, 10) : null,
          transport: t.travel_mode || 'Multi-Modal',
          status: 'Planned',
        })),
      ];

      const upcoming = normalizedAll
        .filter((item) => item.date && item.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date));
      const completed = normalizedAll.filter((item) => item.date && item.date < today);

      setUpcomingJourney(upcoming[0] || null);
      setCompletedCount(completed.length);
      setLoadingJourneys(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const featured = destinations[featuredIndex] || null;
  const discoverCards = useMemo(() => {
    if (destinations.length <= 1) return destinations;
    return destinations.filter((_, idx) => idx !== featuredIndex).slice(0, 3);
  }, [destinations, featuredIndex]);

  const activeWeatherDest = searchedDestName || featured?.name || '';

  const fetchWeatherByCoords = async (lat, lon, labelFallback = 'Live Location') => {
    const forecastRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`
    );
    const forecastJson = await forecastRes.json();
    if (!forecastJson?.current) {
      throw new Error('Weather data unavailable.');
    }
    return {
      city: labelFallback,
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
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
  };

  useEffect(() => {
    if (!activeWeatherDest) {
      setDestWeather({ loading: false, data: null, error: '' });
      return undefined;
    }
    let cancelled = false;
    setDestWeather((prev) => ({ ...prev, loading: true, error: '' }));

    (async () => {
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            activeWeatherDest
          )}&count=1&language=en&format=json`
        );
        const geoJson = await geoRes.json();
        const place = geoJson?.results?.[0];
        if (!place) {
          if (!cancelled) {
            setDestWeather({
              loading: false,
              data: null,
              error: `No location found for "${activeWeatherDest}".`,
            });
          }
          return;
        }
        const data = await fetchWeatherByCoords(place.latitude, place.longitude, place.name);
        if (!cancelled) setDestWeather({ loading: false, data, error: '' });
      } catch {
        if (!cancelled) {
          setDestWeather({ loading: false, data: null, error: 'Destination weather unavailable.' });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeWeatherDest]);

  const handleRequestLocalWeather = () => {
    if (!navigator.geolocation) {
      setLocalWeather({ loading: false, data: null, error: 'Geolocation unsupported in browser.' });
      return;
    }
    setLocalWeather({ loading: true, data: null, error: '' });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          let cityLabel = 'Your Location';
          try {
            const revRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`
            );
            const revJson = await revRes.json();
            cityLabel =
              revJson?.address?.city ||
              revJson?.address?.town ||
              revJson?.address?.state_district ||
              revJson?.address?.state ||
              'Your Location';
          } catch {
            // Keep default label
          }
          const data = await fetchWeatherByCoords(lat, lon, cityLabel);
          setLocalWeather({ loading: false, data, error: '' });
        } catch {
          setLocalWeather({ loading: false, data: null, error: 'Could not load local weather.' });
        }
      },
      () => {
        setLocalWeather({
          loading: false,
          data: null,
          error: 'Location permission denied.',
        });
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((res) => {
          if (res.state === 'granted') handleRequestLocalWeather();
        })
        .catch(() => {});
    }
  }, []);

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
      // Ignore transient errors
    }
  };

  const handleAskAveoraAi = async (rawPrompt) => {
    const text = String(rawPrompt ?? aiQuery).trim();
    if (!text || aiLoading) return;
    setAiQuery(text);
    setAiLoading(true);
    setAiReply(null);

    if (isAuthenticated) {
      try {
        const copilotRes = await aiStudioApi.queryCopilot(text);
        const answer = copilotRes?.reasoning || copilotRes?.summary || copilotRes?.answer;
        if (answer) {
          setAiReply({ text: answer, source: 'AI Copilot (/api/ai/copilot/query)' });
          setAiLoading(false);
          return;
        }
      } catch {
        // Fall through cleanly to chatbot endpoint
      }
    }

    try {
      const chatRes = await aiStudioApi.sendChatMessage(text);
      const replyText = chatRes?.response || chatRes?.reply || chatRes?.message;
      if (replyText) {
        setAiReply({ text: replyText, source: 'Aveora Assistant (/api/chatbot/message)' });
      } else {
        setAiReply({ error: 'No response returned from AI assistant.' });
      }
    } catch (err) {
      setAiReply({
        error: err?.response?.data?.message || 'Unable to reach Aveora AI right now.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  // Layout graph nodes cleanly in SVG space
  const positionedNodes = useMemo(() => {
    const list = graphState.nodes.slice(0, 14);
    return list.map((node, i) => {
      if (i === 0) return { ...node, x: 180, y: 105 };
      const angle = ((i - 1) / Math.max(1, list.length - 1)) * Math.PI * 2 - Math.PI / 2;
      const radiusX = i % 2 === 0 ? 128 : 92;
      const radiusY = i % 2 === 0 ? 74 : 52;
      return {
        ...node,
        x: 180 + Math.cos(angle) * radiusX,
        y: 105 + Math.sin(angle) * radiusY,
      };
    });
  }, [graphState.nodes]);

  const positionedNodeMap = useMemo(() => {
    const map = new Map();
    positionedNodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [positionedNodes]);

  const selectedNodeConnections = useMemo(() => {
    if (!selectedNode) return [];
    return graphState.links
      .filter((lk) => {
        const sId = lk.source?.id || lk.source;
        const tId = lk.target?.id || lk.target;
        return sId === selectedNode.id || tId === selectedNode.id;
      })
      .slice(0, 4)
      .map((lk) => {
        const sId = lk.source?.id || lk.source;
        const tId = lk.target?.id || lk.target;
        const otherId = sId === selectedNode.id ? tId : sId;
        const otherNode = graphState.nodes.find((n) => n.id === otherId);
        return `${lk.label || 'linked'}: ${otherNode?.label || otherId}`;
      });
  }, [selectedNode, graphState.links, graphState.nodes]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* ─── LEFT COLUMN (7/12) ─── */}
      <div className="lg:col-span-7 space-y-5">
        {/* 1. Featured AI Experience Card (compact height, contrast scrim, smooth transition) */}
        <section className="relative h-[290px] sm:h-[325px] rounded-2xl overflow-hidden bg-[#0A1416] border border-white/20 shadow-xl">
          {loadingDest ? (
            <div className="w-full h-full animate-pulse bg-white/10" />
          ) : featured ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={featured.id}
                initial={reducedMotion ? false : { opacity: 0.4 }}
                animate={{ opacity: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0.4 }}
                transition={{ duration: 0.3 }}
                className="relative w-full h-full"
              >
                <img
                  src={resolveDestImage(featured.image_url)}
                  alt={featured.name}
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#050C0E] via-[#050C0E]/50 to-black/25"
                />

                {/* Top Row: Location Pill + Optional AI Recommended + Prev/Next */}
                <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#071113]/80 border border-white/20 text-xs text-[#F5F2EA]">
                      <MapPin className="w-3.5 h-3.5 text-[#C7AD85]" />
                      <span>
                        {featured.state}, {featured.country}
                      </span>
                    </span>
                    {Number(featured.popularity || 0) >= 90 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C7AD85]/20 border border-[#C7AD85]/50 text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#C7AD85]">
                        <Sparkles className="w-3 h-3" />
                        <span>AI Recommended</span>
                      </span>
                    )}
                  </div>

                  {destinations.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFeaturedIndex(
                            (i) => (i - 1 + destinations.length) % destinations.length
                          )
                        }
                        aria-label="Previous destination"
                        title="Previous destination"
                        className="w-8 h-8 rounded-full bg-[#071113]/80 hover:bg-white/20 border border-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeaturedIndex((i) => (i + 1) % destinations.length)}
                        aria-label="Next destination"
                        title="Next destination"
                        className="w-8 h-8 rounded-full bg-white text-[#091416] hover:bg-[#C7AD85] flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Bottom Overlay: Title, Description, Actions */}
                <div className="absolute bottom-4 inset-x-4 sm:bottom-5 sm:inset-x-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="max-w-lg space-y-1">
                    <h2 className="font-atelier text-3xl sm:text-4xl text-white leading-tight drop-shadow">
                      {featured.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#E2E8E9] font-light line-clamp-2">
                      {featured.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAuthenticated && (
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(featured)}
                        aria-label="Toggle favorite destination"
                        title="Save to favorites"
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                          isFavorited(featured)
                            ? 'bg-[#C7AD85] border-[#C7AD85] text-[#091416]'
                            : 'bg-[#071113]/80 border-white/25 text-white hover:border-[#C7AD85]'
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
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm text-[#A5A8AD]">
              No destinations available in database.
            </div>
          )}
        </section>

        {/* 2. Ask Aveora AI Copilot Entry Point */}
        <section className="p-4 sm:p-5 rounded-2xl bg-white/[0.09] backdrop-blur-md border border-[#C7AD85]/28 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-atelier text-xl sm:text-2xl text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C7AD85]" />
              <span>Ask Aveora AI</span>
            </h3>
            <Link
              to="/ai-studio/assistant"
              className="text-[11px] font-mono text-[#C7AD85] hover:underline inline-flex items-center gap-1"
            >
              <span>Open AI Copilot</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskAveoraAi();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="Where would you like to travel next?"
              aria-label="Ask Aveora AI"
              className="flex-1 h-10 px-3.5 rounded-xl bg-[#091416]/70 border border-white/18 focus:border-[#C7AD85] focus:outline-none text-xs sm:text-sm text-white placeholder:text-[#A5A8AD]"
            />
            <button
              type="submit"
              disabled={aiLoading || !aiQuery.trim()}
              aria-label="Send to Aveora AI"
              title="Ask Aveora AI"
              className="h-10 px-4 rounded-xl bg-[#C7AD85] hover:bg-[#d6be96] text-[#091416] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {STARTER_AI_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAskAveoraAi(q)}
                className="px-2.5 py-1 rounded-full bg-[#091416]/60 hover:border-[#C7AD85]/60 border border-white/12 text-[10.5px] text-[#D0D7D8] hover:text-white cursor-pointer transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          {aiReply && (
            <div className="p-3.5 rounded-xl bg-[#091416]/75 border border-white/15 text-xs space-y-1">
              {aiReply.error ? (
                <p className="text-[#FCA5A5]">{aiReply.error}</p>
              ) : (
                <>
                  <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#C7AD85] block">
                    {aiReply.source}
                  </span>
                  <p className="text-[#F5F2EA] leading-relaxed whitespace-pre-line">{aiReply.text}</p>
                </>
              )}
            </div>
          )}
        </section>

        {/* 3. Discover Destinations */}
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h3 className="font-atelier text-2xl text-white">Discover Destinations</h3>
              <p className="text-xs text-[#D0D7D8]">
                {destinations.length > 0
                  ? `${destinations.length} destinations available from database`
                  : 'Loading destinations from backend'}
              </p>
            </div>
            <Link
              to="/ai-studio/discover"
              className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/20 text-xs text-[#F5F2EA] transition-colors"
            >
              Explore destinations
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-stretch">
            {discoverCards.map((dest) => (
              <article
                key={dest.id}
                className="group h-full rounded-2xl overflow-hidden bg-white/[0.08] backdrop-blur-md border border-white/15 hover:border-[#C7AD85]/55 flex flex-col justify-between transition-colors"
              >
                <div>
                  <Link
                    to={`/destinations/${dest.slug || dest.id}`}
                    className="block relative h-32 bg-[#071113] overflow-hidden"
                  >
                    <img
                      src={resolveDestImage(dest.image_url)}
                      alt={dest.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#071113]/80 border border-white/15 text-[10px] text-[#F5F2EA]">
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
                          title="Save to favorites"
                          className="text-[#C7AD85] cursor-pointer shrink-0"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFavorited(dest) ? 'fill-current' : ''}`} />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#D0D7D8] line-clamp-2">{dest.description}</p>
                  </div>
                </div>

                <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-[#C7AD85]">
                  <span className="truncate">{dest.best_time_to_visit || 'Year-round'}</span>
                  <Link to={`/destinations/${dest.slug || dest.id}`} className="hover:underline shrink-0">
                    View &rarr;
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* ─── RIGHT COLUMN (5/12) ─── */}
      <div className="lg:col-span-5 space-y-5">
        {/* 1. Top Row: Travel Intelligence + Journey Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Card A: Travel Intelligence */}
          <div className="p-4 rounded-2xl bg-[#F5F2EA]/92 text-[#0D191B] border border-white/40 shadow-lg space-y-2">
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

          {/* Card B: Journey Overview (Upcoming only, past separated) */}
          <div className="p-4 rounded-2xl bg-[#F3E7E9]/92 text-[#1A1316] border border-white/40 shadow-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]">
                <Train className="w-3.5 h-3.5 text-[#7A3E48]" />
                <span>Journey Overview</span>
              </span>
              <Link to="/book" className="text-[10px] font-mono text-[#7A3E48] hover:underline">
                Book Trip &rarr;
              </Link>
            </div>

            {loadingJourneys ? (
              <p className="text-xs text-[#4A3237]">Checking journeys...</p>
            ) : upcomingJourney ? (
              <>
                <p className="font-atelier text-xl text-[#1A1316] truncate">
                  {upcomingJourney.title}
                </p>
                <div className="text-xs text-[#4A3237] space-y-1 font-mono">
                  <p className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{upcomingJourney.date}</span>
                  </p>
                  <p className="truncate">
                    {upcomingJourney.transport} &bull; {upcomingJourney.status}
                  </p>
                </div>
              </>
            ) : (
              <div className="text-xs text-[#4A3237] space-y-1.5">
                <p className="font-medium">No upcoming journeys</p>
                <p>
                  {completedCount > 0
                    ? `${completedCount} completed trip(s) in `
                    : 'Plan your next rail or stay booking in '}
                  {completedCount > 0 ? (
                    <Link to="/ai-studio/history" className="underline text-[#7A3E48]">
                      My Workspace
                    </Link>
                  ) : (
                    <Link to="/book" className="underline text-[#7A3E48]">
                      Book Trip
                    </Link>
                  )}
                  .
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 2. Interactive Destination Network Graph (Zoom, Pan, Legend, Relationships) */}
        <section className="p-4 rounded-2xl bg-white/[0.10] backdrop-blur-md border border-white/20 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-white">
              <Share2 className="w-4 h-4 text-[#C7AD85]" />
              <span>Interactive Network Graph</span>
            </span>

            <div className="flex items-center gap-1.5">
              {positionedNodes.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setGraphZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                    title="Zoom in"
                    aria-label="Zoom in graph"
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setGraphZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                    title="Zoom out"
                    aria-label="Zoom out graph"
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGraphZoom(1);
                      setGraphPan({ x: 0, y: 0 });
                    }}
                    title="Reset graph view"
                    aria-label="Reset graph view"
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <Link
                to="/ai-studio/knowledge-graph"
                className="ml-1 text-[11px] font-mono text-[#C7AD85] hover:underline"
              >
                Full Graph &rarr;
              </Link>
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="h-56 rounded-xl bg-[#091416]/60 border border-white/10 flex flex-col items-center justify-center text-center p-4 space-y-2">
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
          ) : graphState.loading ? (
            <div className="h-56 rounded-xl bg-[#091416]/60 border border-white/10 flex items-center justify-center gap-2 text-xs text-[#D0D7D8]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C7AD85]" />
              <span>Loading network graph...</span>
            </div>
          ) : graphState.error ? (
            <div className="h-56 rounded-xl bg-[#140B0D]/70 border border-[#C81E32]/40 flex items-center justify-center p-4 text-xs text-[#FCA5A5]">
              {graphState.error}
            </div>
          ) : positionedNodes.length === 0 ? (
            <div className="h-56 rounded-xl bg-[#091416]/60 border border-white/10 flex items-center justify-center text-xs text-[#A5A8AD]">
              No graph relationships recorded yet.
            </div>
          ) : (
            <>
              {/* Graph Legend */}
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-[#D0D7D8]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#7DD3FC]" /> City
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#F5F2EA]" /> Station / Route
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#86EFAC]" /> Booking
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#C7AD85]" /> Traveler
                </span>
              </div>

              <div
                onPointerDown={(e) => {
                  panStartRef.current = { x: e.clientX - graphPan.x, y: e.clientY - graphPan.y };
                }}
                onPointerMove={(e) => {
                  if (!panStartRef.current) return;
                  setGraphPan({
                    x: e.clientX - panStartRef.current.x,
                    y: e.clientY - panStartRef.current.y,
                  });
                }}
                onPointerUp={() => {
                  panStartRef.current = null;
                }}
                onPointerLeave={() => {
                  panStartRef.current = null;
                }}
                className="relative h-56 rounded-xl bg-[#091416]/60 border border-white/10 overflow-hidden cursor-grab active:cursor-grabbing select-none"
              >
                <svg viewBox="0 0 360 210" className="w-full h-full">
                  <g
                    transform={`translate(${180 + graphPan.x}, ${105 + graphPan.y}) scale(${graphZoom}) translate(-180, -105)`}
                  >
                    {graphState.links.map((lk, idx) => {
                      const s = positionedNodeMap.get(lk.source?.id || lk.source);
                      const t = positionedNodeMap.get(lk.target?.id || lk.target);
                      if (!s || !t) return null;
                      return (
                        <line
                          key={idx}
                          x1={s.x}
                          y1={s.y}
                          x2={t.x}
                          y2={t.y}
                          stroke="rgba(199,173,133,0.4)"
                          strokeWidth="1.2"
                        />
                      );
                    })}
                    {positionedNodes.map((node) => {
                      const isSelected = selectedNode?.id === node.id;
                      const fill =
                        node.group === 'user'
                          ? '#C7AD85'
                          : node.group === 'city'
                          ? '#7DD3FC'
                          : node.group === 'booking'
                          ? '#86EFAC'
                          : '#F5F2EA';
                      const shortLabel = String(node.label || '').slice(0, 14);
                      return (
                        <g
                          key={node.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedNode(node);
                          }}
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
                          <text
                            x={node.x}
                            y={node.y + 15}
                            textAnchor="middle"
                            fill="#D0D7D8"
                            fontSize="7.5"
                          >
                            {shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>

              {selectedNode && (
                <div className="p-3 rounded-xl bg-[#091416]/75 border border-white/15 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-white truncate">{selectedNode.label}</span>
                    <span className="text-[9.5px] font-mono uppercase px-2 py-0.5 rounded bg-white/10 text-[#C7AD85]">
                      {selectedNode.group}
                    </span>
                  </div>
                  {selectedNodeConnections.length > 0 && (
                    <p className="text-[10.5px] font-mono text-[#A5A8AD] truncate">
                      {selectedNodeConnections.join(' • ')}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* 3. Live Weather & Temperature (Local + Searched/Featured Destination) */}
        <section className="p-5 rounded-2xl bg-white/[0.10] backdrop-blur-md border border-white/20 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-white">Weather &amp; Temperature</span>
            <button
              type="button"
              onClick={handleRequestLocalWeather}
              disabled={localWeather.loading}
              title="Use browser GPS for local weather"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[10px] font-mono text-[#C7AD85] cursor-pointer disabled:opacity-50"
            >
              <Crosshair className="w-3 h-3" />
              <span>{localWeather.loading ? 'Locating...' : 'My Live Location'}</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchedDestName(destSearchInput.trim());
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={destSearchInput}
                onChange={(e) => {
                  setDestSearchInput(e.target.value);
                  if (!e.target.value.trim()) setSearchedDestName('');
                }}
                placeholder="Search destination weather (e.g. Manali, Goa)..."
                aria-label="Search destination weather"
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#091416]/65 border border-white/15 focus:border-[#C7AD85] focus:outline-none text-xs text-white placeholder:text-[#A5A8AD]"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-3.5 rounded-xl bg-[#C7AD85] hover:bg-[#d6be96] text-[#091416] text-[11px] font-semibold cursor-pointer"
            >
              Check
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Local Weather */}
            <div className="p-3.5 rounded-xl bg-[#091416]/60 border border-white/12 space-y-2">
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono uppercase text-[#A5A8AD]">
                <span>Local Weather</span>
                {localWeather.data?.updatedAt && <span>{localWeather.data.updatedAt}</span>}
              </div>
              {localWeather.loading ? (
                <div className="py-2 flex items-center gap-2 text-xs text-[#D0D7D8]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C7AD85]" />
                  <span>Detecting...</span>
                </div>
              ) : localWeather.data ? (
                (() => {
                  const cond = describeWmoCode(localWeather.data.code);
                  const CondIcon = cond.icon;
                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-white truncate">
                          {localWeather.data.city}
                        </span>
                        <span className="font-atelier text-2xl text-[#C7AD85] tabular-nums">
                          {localWeather.data.temp}°C
                        </span>
                      </div>
                      <p className="text-[11px] text-[#D0D7D8] inline-flex items-center gap-1.5">
                        <CondIcon className="w-3.5 h-3.5 text-[#C7AD85]" />
                        <span>{cond.label}</span>
                      </p>
                      <div className="flex items-center gap-3 text-[10px] font-mono text-[#A5A8AD]">
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="w-3 h-3 text-[#C7AD85]" />
                          {localWeather.data.humidity}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Wind className="w-3 h-3 text-[#C7AD85]" />
                          {localWeather.data.wind} km/h
                        </span>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <p className="text-[11px] text-[#A5A8AD]">
                  {localWeather.error || 'Click "My Live Location" to check local weather.'}
                </p>
              )}
            </div>

            {/* Destination Weather */}
            <div className="p-3.5 rounded-xl bg-[#091416]/60 border border-[#C7AD85]/25 space-y-2">
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono uppercase text-[#C7AD85]">
                <span>{searchedDestName ? 'Searched' : 'Destination'}</span>
                {destWeather.data?.updatedAt && <span>{destWeather.data.updatedAt}</span>}
              </div>
              {destWeather.loading ? (
                <div className="py-2 flex items-center gap-2 text-xs text-[#D0D7D8]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C7AD85]" />
                  <span>Loading...</span>
                </div>
              ) : destWeather.data ? (
                (() => {
                  const cond = describeWmoCode(destWeather.data.code);
                  const CondIcon = cond.icon;
                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-white truncate">
                          {destWeather.data.city}
                        </span>
                        <span className="font-atelier text-2xl text-white tabular-nums">
                          {destWeather.data.temp}°C
                        </span>
                      </div>
                      <p className="text-[11px] text-[#D0D7D8] inline-flex items-center gap-1.5">
                        <CondIcon className="w-3.5 h-3.5 text-[#C7AD85]" />
                        <span>
                          {cond.label}
                          {destWeather.data.high != null && destWeather.data.low != null
                            ? ` (${destWeather.data.high}°/${destWeather.data.low}°)`
                            : ''}
                        </span>
                      </p>
                      <div className="flex items-center gap-3 text-[10px] font-mono text-[#A5A8AD]">
                        <span className="inline-flex items-center gap-1">
                          <Droplets className="w-3 h-3 text-[#C7AD85]" />
                          {destWeather.data.humidity}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Wind className="w-3 h-3 text-[#C7AD85]" />
                          {destWeather.data.wind} km/h
                        </span>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <p className="text-[11px] text-[#A5A8AD]">
                  {destWeather.error || 'Weather data unavailable.'}
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
