import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Compass,
  Sparkles,
  Plus,
  Calendar,
  Clock,
  Sun,
  Mountain,
  Lightbulb,
  ArrowUpRight,
  Loader2,
  Trash2,
  ArrowUp,
  ArrowDown,
  BookmarkCheck,
  Send,
  Globe2,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import {
  findDestinationGuide,
  computeTripDays,
  buildSuggestedItinerary,
} from '../../data/destinationGuidesCatalog';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { api, resolveMediaUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const ACTIVITY_CATEGORIES = [
  'All',
  'Nature',
  'Adventure',
  'Cultural Experiences',
  'Heritage & Culture',
  'Local Markets',
  'Food',
  'Photography',
  'Family-Friendly',
];

const QUICK_GUIDE_QUESTIONS = [
  'What is the best route & transport to get there?',
  'Where should I book hotels or hostels?',
  'What are the best places to visit here?',
  'What activities can I do?',
  'What should I explore on my first day?',
  'Where can I find authentic local food?',
];

function cleanPlaceLabel(raw) {
  return String(raw || '')
    .replace(/\([^)]*\)/g, '')
    .trim();
}

function estimateHoursFromText(durationStr) {
  const nums = String(durationStr || '').match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return 2;
  if (nums.length >= 2) return (Number(nums[0]) + Number(nums[1])) / 2;
  return Number(nums[0]);
}

function buildCuratedGuideReply(question, guide, originCity, destinationLabel, itinerary) {
  const q = question.toLowerCase();
  const destName = guide?.name || destinationLabel;

  if (q.includes('route') || q.includes('transport') || q.includes('get there') || q.includes('reach')) {
    return `Recommended access to ${destName} from ${originCity || 'major rail hubs'}:\n• Prefer electrified Express / Vande Bharat rail when a direct broad-gauge terminal serves the corridor, or regional air + curated feeder transfer for highland/island sanctuaries.\n• Open "3D Trajectory Globe, Transit Corridors & Reservations" below to compare fastest, lowest-fare, and direct schedules and book seats.\n${guide?.travelTips?.[0] ? `\nCorridor Tip: ${guide.travelTips[0]}` : ''}`;
  }

  if (q.includes('hotel') || q.includes('hostel') || q.includes('stay') || q.includes('dorm')) {
    return `You can reserve verified hotels, backpacker hostels/dormitories, capsule pods, and homestays in ${destName} directly inside the "Hotels, Hostels & Stays" section right below your corridor planner—or immediately after confirming your journey tickets.`;
  }

  if (!guide) {
    return `${destName} is outside Aveora's offline curated destination encyclopedia. Sign in with your Aveora account to query live AI Copilot recommendations tailored to ${destName}, or refine your Day-by-Day itinerary manually below.`;
  }

  if (q.includes('food') || q.includes('eat') || q.includes('dish')) {
    const foodActs = (guide.activities || []).filter((a) => a.category === 'Food');
    return `${guide.localFoodNotes}${
      foodActs.length
        ? `\n\nSuggested food experience: ${foodActs[0].title} — ${foodActs[0].detail}`
        : ''
    }`;
  }

  if (q.includes('first day') || q.includes('day 1')) {
    const day1 = itinerary?.[0];
    if (day1?.items?.length) {
      return `For your arrival day in ${destName} from ${originCity || 'your departure city'}, keep transfer fatigue light:\n${day1.items
        .map((it) => `• ${it.timeOfDay}: ${it.title} (${it.duration})`)
        .join('\n')}`;
    }
    return `Start Day 1 with hotel check-in, an easy afternoon walk around ${guide.highlights?.[0] || destName}, and a calm local dinner.`;
  }

  if (q.includes('remaining day') || q.includes('plan')) {
    const rest = (itinerary || []).slice(1);
    if (rest.length > 0) {
      return `For the rest of your ${itinerary.length}-day trip in ${destName}:\n${rest
        .map((d) => `• ${d.title}: ${d.items.map((x) => x.title).join(', ')}`)
        .join('\n')}`;
    }
  }

  if (q.includes('hidden') || q.includes('gem') || q.includes('secret')) {
    const lastAttr = guide.attractions?.[guide.attractions.length - 1];
    const tipsText = guide.travelTips?.[0] || '';
    return `${
      lastAttr
        ? `Beyond the busiest viewpoints, prioritize ${lastAttr.name} (${lastAttr.location}): ${lastAttr.whyWorthVisiting}`
        : `Look for early-morning paths away from peak bus hours.`
    }${tipsText ? `\n\nLocal Guide Tip: ${tipsText}` : ''}`;
  }

  if (q.includes('activit') || q.includes('things to do')) {
    const list = (guide.activities || []).slice(0, 4);
    if (list.length > 0) {
      return `Top curated activities in ${destName}:\n${list
        .map((a) => `• ${a.title} (${a.category}, ${a.duration}): ${a.detail}`)
        .join('\n')}`;
    }
  }

  const topPlaces = (guide.attractions || []).slice(0, 3);
  return `${guide.whyVisit}\n\nNotable places to visit:\n${topPlaces
    .map((p) => `• ${p.name} (${p.duration}) — ${p.description}`)
    .join('\n')}${
    guide.travelTips?.length ? `\n\nTip: ${guide.travelTips[0]}` : ''
  }`;
}

function buildGuideFromDbDestination(dbDest) {
  if (!dbDest) return null;
  const rawImg = dbDest.image_url;
  const resolvedImg =
    rawImg && rawImg.startsWith('/images/') ? rawImg : resolveMediaUrl(rawImg);
  const attractionsList = Array.isArray(dbDest.attractions) ? dbDest.attractions : [];
  const foodList = Array.isArray(dbDest.food_recommendations) ? dbDest.food_recommendations : [];

  return {
    id: `db-${dbDest.id}`,
    name: dbDest.name,
    region: dbDest.state || dbDest.country || 'India',
    location: [dbDest.name, dbDest.state, dbDest.country].filter(Boolean).join(', '),
    image: resolvedImg || '/images/hero-starry-lake.jpg',
    shortIntro: dbDest.description || `Explore ${dbDest.name}.`,
    whyVisit: dbDest.description || `${dbDest.name} offers memorable local culture, sights, and cuisine.`,
    bestSeason: dbDest.best_time_to_visit || 'Year-round',
    highlights: attractionsList.slice(0, 4),
    travelTips: [
      dbDest.local_transport ? `Local Transport: ${dbDest.local_transport}` : null,
      dbDest.safety_info ? `Safety Note: ${dbDest.safety_info}` : null,
    ].filter(Boolean),
    localFoodNotes: foodList.length
      ? `Recommended local dishes in ${dbDest.name}: ${foodList.join(', ')}.`
      : `Ask local hosts for regional specialties in ${dbDest.name}.`,
    attractions: attractionsList.map((name, idx) => ({
      id: `db-attr-${dbDest.id}-${idx}`,
      name,
      location: dbDest.name,
      duration: '1.5 - 2.5 hrs',
      image: resolvedImg || '/images/hero-starry-lake.jpg',
      description: `Featured landmark and local highlight in ${dbDest.name}.`,
      whyWorthVisiting: `One of the signature experiences in ${dbDest.name}.`,
    })),
    activities: [
      ...attractionsList.slice(0, 3).map((name, idx) => ({
        id: `db-act-${dbDest.id}-${idx}`,
        title: `Explore ${name}`,
        category: idx % 2 === 0 ? 'Cultural Experiences' : 'Nature',
        duration: '2 hrs',
        detail: `Guided or self-paced visit to ${name} in ${dbDest.name}.`,
        image: resolvedImg || '/images/hero-starry-lake.jpg',
      })),
      ...foodList.slice(0, 2).map((dish, idx) => ({
        id: `db-food-${dbDest.id}-${idx}`,
        title: `Taste ${dish}`,
        category: 'Food',
        duration: '1 hr',
        detail: `Sample authentic ${dish} at trusted local eateries in ${dbDest.name}.`,
        image: resolvedImg || '/images/hero-starry-lake.jpg',
      })),
    ],
  };
}

export default function DestinationGuidePanel({
  originQuery,
  destinationQuery,
  departureDate,
  returnDate,
  suggestedRoutes = [],
  onFocusCoordinate,
  onSwitchToGlobeSection,
}) {
  const { isAuthenticated } = useAuth();
  const cleanOrigin = cleanPlaceLabel(originQuery) || 'Your City';
  const cleanDest = cleanPlaceLabel(destinationQuery) || 'Your Destination';

  const catalogGuide = useMemo(() => findDestinationGuide(cleanDest), [cleanDest]);
  const [dbGuide, setDbGuide] = useState(null);

  useEffect(() => {
    if (catalogGuide || !destinationQuery || !destinationQuery.trim()) {
      setDbGuide(null);
      return undefined;
    }
    let cancelled = false;
    api
      .get('/destinations')
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data?.destinations)
          ? res.data.destinations
          : Array.isArray(res?.data)
          ? res.data
          : [];
        const needle = cleanDest.toLowerCase();
        const match = list.find(
          (d) =>
            String(d.name || '').toLowerCase() === needle ||
            String(d.name || '').toLowerCase().includes(needle) ||
            needle.includes(String(d.name || '').toLowerCase()) ||
            String(d.state || '').toLowerCase().includes(needle)
        );
        setDbGuide(match ? buildGuideFromDbDestination(match) : null);
      })
      .catch(() => {
        if (!cancelled) setDbGuide(null);
      });
    return () => {
      cancelled = true;
    };
  }, [catalogGuide, destinationQuery, cleanDest]);

  const guide = catalogGuide || dbGuide;
  const computedDays = useMemo(
    () => computeTripDays(departureDate, returnDate),
    [departureDate, returnDate]
  );

  const [tripDays, setTripDays] = useState(computedDays);
  const [activeCategory, setActiveCategory] = useState('All');
  const [itinerary, setItinerary] = useState(() =>
    buildSuggestedItinerary(guide, cleanOrigin, cleanDest, computedDays)
  );
  const [selectedDayToAdd, setSelectedDayToAdd] = useState(1);
  const [customTitle, setCustomTitle] = useState('');
  const [customTime, setCustomTime] = useState('Afternoon');
  const [saveFeedback, setSaveFeedback] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Assistant chat state
  const [guideMessages, setGuideMessages] = useState([]);
  const [questionInput, setQuestionInput] = useState('');
  const [isAskingGuide, setIsAskingGuide] = useState(false);

  // Reset planner & welcome assistant when destination or trip dates change
  useEffect(() => {
    setTripDays(computedDays);
    const initialPlan = buildSuggestedItinerary(guide, cleanOrigin, cleanDest, computedDays);
    setItinerary(initialPlan);
    setSelectedDayToAdd(1);
    setActiveCategory('All');
    setSaveFeedback(null);

    const topRouteHint =
      suggestedRoutes?.length > 0
        ? `\n\nTop suggested route: ${suggestedRoutes[0].name} (${suggestedRoutes[0].tagline || suggestedRoutes[0].badge}).`
        : '';

    const guideIntro = guide
      ? `Welcome to ${guide.name}. ${guide.shortIntro}\n\nTop places & activities are ready below${
          guide.attractions?.length
            ? ` (including ${guide.attractions
                .slice(0, 3)
                .map((a) => a.name)
                .join(', ')})`
            : ''
        }.${topRouteHint}`
      : `Ready to plan your journey to ${cleanDest}.${topRouteHint}\n\n${
          isAuthenticated
            ? 'Fetching live AI route, place, and activity suggestions...'
            : 'Sign in with your Aveora account for live AI Copilot route & activity suggestions, or build your schedule manually below.'
        }`;

    setGuideMessages([
      {
        id: 'welcome',
        role: 'guide',
        sourceLabel: guide ? 'Curated Guide' : 'Travel Guide',
        text: guideIntro,
      },
    ]);

    if (!isAuthenticated || !destinationQuery || !destinationQuery.trim()) {
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsAskingGuide(true);
      try {
        const prompt = `Suggest the best travel routes from ${cleanOrigin} to ${cleanDest}, top places/destinations to visit, and must-do activities for a ${computedDays}-day trip${
          departureDate ? ` starting ${departureDate}` : ''
        }. Keep it concise and structured.`;
        const res = await aiStudioApi.queryCopilot(prompt);
        const answerText = res?.reasoning || res?.summary || res?.answer;
        if (!cancelled && answerText) {
          setGuideMessages((prev) => [
            ...prev.filter((m) => m.id !== 'auto-ai-suggestion'),
            {
              id: 'auto-ai-suggestion',
              role: 'guide',
              sourceLabel: 'Live AI Route & Activity Suggestions',
              text: answerText,
            },
          ]);
        }
      } catch {
        // Keep curated guide response if AI Copilot is unavailable
      } finally {
        if (!cancelled) setIsAskingGuide(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [guide?.id, cleanOrigin, cleanDest, computedDays, destinationQuery, isAuthenticated, departureDate, suggestedRoutes]);

  const handleDaysCountChange = (nextDays) => {
    const bounded = Math.max(1, Math.min(10, nextDays));
    setTripDays(bounded);
    setItinerary(buildSuggestedItinerary(guide, cleanOrigin, cleanDest, bounded));
    if (selectedDayToAdd > bounded) setSelectedDayToAdd(bounded);
  };

  const handleAddActivityToDay = (title, duration = '2 hrs (est.)', type = 'Activity', targetDay = selectedDayToAdd) => {
    setItinerary((prev) =>
      prev.map((dayObj) => {
        if (dayObj.day !== targetDay) return dayObj;
        if (dayObj.items.some((i) => i.title.toLowerCase() === title.toLowerCase())) {
          return dayObj;
        }
        return {
          ...dayObj,
          items: [
            ...dayObj.items,
            {
              id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timeOfDay: customTime || 'Flexible',
              title,
              duration,
              type,
            },
          ],
        };
      })
    );
    setSaveFeedback(null);
  };

  const handleRemoveItem = (dayNum, itemId) => {
    setItinerary((prev) =>
      prev.map((d) =>
        d.day === dayNum
          ? { ...d, items: d.items.filter((i) => i.id !== itemId) }
          : d
      )
    );
    setSaveFeedback(null);
  };

  const handleMoveItem = (dayNum, index, direction) => {
    setItinerary((prev) =>
      prev.map((d) => {
        if (d.day !== dayNum) return d;
        const target = index + direction;
        if (target < 0 || target >= d.items.length) return d;
        const nextItems = [...d.items];
        const [moved] = nextItems.splice(index, 1);
        nextItems.splice(target, 0, moved);
        return { ...d, items: nextItems };
      })
    );
    setSaveFeedback(null);
  };

  const handleMoveItemToDay = (fromDay, item, toDay) => {
    if (fromDay === toDay) return;
    setItinerary((prev) =>
      prev.map((d) => {
        if (d.day === fromDay) {
          return { ...d, items: d.items.filter((i) => i.id !== item.id) };
        }
        if (d.day === toDay) {
          return { ...d, items: [...d.items, item] };
        }
        return d;
      })
    );
    setSaveFeedback(null);
  };

  const handleAddCustomActivity = (e) => {
    e.preventDefault();
    const cleaned = customTitle.trim();
    if (!cleaned) return;
    handleAddActivityToDay(cleaned, '1.5 – 2 hrs (est.)', 'Custom Plan', selectedDayToAdd);
    setCustomTitle('');
  };

  const handleSaveItinerary = async () => {
    setIsSaving(true);
    setSaveFeedback(null);

    const draftPayload = {
      id: `itinerary-${Date.now()}`,
      origin: cleanOrigin,
      destination: guide?.name || cleanDest,
      departureDate,
      returnDate,
      days: tripDays,
      itinerary,
      savedAt: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem('aveora_saved_itineraries') || '[]');
      localStorage.setItem(
        'aveora_saved_itineraries',
        JSON.stringify([draftPayload, ...existing].slice(0, 10))
      );
    } catch {
      // Ignore storage quota issues
    }

    if (isAuthenticated) {
      try {
        await aiStudioApi.saveTrip({
          source: cleanOrigin,
          destination: guide?.name || cleanDest,
          travel_date: departureDate || new Date().toISOString().slice(0, 10),
          budget: Math.max(4500, (Number(tripDays) || 3) * 4500),
          travel_mode: 'Multi-Modal',
          predicted_time: Number(tripDays) || 3,
        });
        setSaveFeedback({
          type: 'cloud',
          text: `Saved ${tripDays}-day ${guide?.name || cleanDest} itinerary to your Aveora account.`,
        });
        setIsSaving(false);
        return;
      } catch {
        // Fallback notice below
      }
    }

    setSaveFeedback({
      type: 'local',
      text: `Saved ${tripDays}-day itinerary to your browser. Sign in to sync across devices.`,
    });
    setIsSaving(false);
  };

  const handleAskQuestion = async (rawQuestion) => {
    const q = String(rawQuestion || questionInput).trim();
    if (!q || isAskingGuide) return;
    setQuestionInput('');

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: q };
    setGuideMessages((prev) => [...prev, userMsg]);
    setIsAskingGuide(true);

    if (isAuthenticated) {
      try {
        const prompt = `As a knowledgeable local travel guide for ${guide?.name || cleanDest} (trip from ${cleanOrigin}, ${departureDate || 'upcoming'} for ${tripDays} days): ${q}. Give specific, practical advice grounded in real landmarks and local culture without inventing opening hours or ticket prices.`;
        const res = await aiStudioApi.queryCopilot(prompt);
        const answerText = res?.reasoning || res?.summary || res?.answer;
        if (answerText) {
          setGuideMessages((prev) => [
            ...prev,
            {
              id: `g-${Date.now()}`,
              role: 'guide',
              sourceLabel: 'Live AI Travel Guide',
              text: answerText,
            },
          ]);
          setIsAskingGuide(false);
          return;
        }
      } catch {
        // Fall through cleanly to curated guide response
      }
    }

    const reply = buildCuratedGuideReply(q, guide, cleanOrigin, cleanDest, itinerary);
    setGuideMessages((prev) => [
      ...prev,
      {
        id: `g-${Date.now()}`,
        role: 'guide',
        sourceLabel: guide ? 'Verified Curated Guide' : 'Travel Guide',
        text: reply,
      },
    ]);
    setIsAskingGuide(false);
  };

  const filteredActivities = useMemo(() => {
    const list = guide?.activities || [];
    if (activeCategory === 'All') return list;
    return list.filter((a) => a.category === activeCategory);
  }, [guide, activeCategory]);

  const availableCategories = useMemo(() => {
    if (!guide?.activities?.length) return ['All'];
    const present = new Set(guide.activities.map((a) => a.category));
    return ACTIVITY_CATEGORIES.filter((c) => c === 'All' || present.has(c));
  }, [guide]);

  return (
    <div className="space-y-10">
      {/* ─── A. DESTINATION INTRODUCTION ───────────────────────────────────────── */}
      <section className="rounded-xl bg-[#0B111A] border border-white/[0.12] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[360px] bg-[#05080D]">
            <img
              src={
                guide?.image ||
                '/images/hero-starry-lake.jpg'
              }
              alt={guide?.name || cleanDest}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/35 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#0B111A]" />
            <div className="relative z-10 h-full flex flex-col justify-end p-6">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85]">
                <MapPin className="w-3.5 h-3.5" />
                {guide?.region || 'Destination'} &bull; {guide?.location || cleanDest}
              </span>
              <h2 className="font-atelier text-3xl sm:text-4xl text-white mt-1.5">
                {guide?.name || cleanDest}
              </h2>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85]">
                  <Compass className="w-3.5 h-3.5" />
                  Destination Overview &bull; {cleanOrigin} &rarr; {guide?.name || cleanDest}
                </span>

                {guide?.slug && (
                  <Link
                    to={guide.slug}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C7AD85] hover:underline"
                  >
                    <span>Open Destination Page</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              <p className="text-sm sm:text-base text-[#F5F3EF] leading-relaxed font-light">
                {guide?.shortIntro ||
                  `You are planning a ${tripDays}-day trip from ${cleanOrigin} to ${cleanDest}${
                    departureDate ? ` departing ${departureDate}` : ''
                  }.`}
              </p>

              {guide?.whyVisit && (
                <div className="p-4 rounded-md bg-[#060A10] border border-white/[0.08]">
                  <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] mb-1">
                    Why Visit {guide.name}
                  </span>
                  <p className="text-xs sm:text-sm text-[#B8BEC7] leading-relaxed">
                    {guide.whyVisit}
                  </p>
                </div>
              )}

              {/* Weather & Seasonal Baseline */}
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono text-[#B8BEC7]">
                {departureDate && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#060A10] border border-white/[0.1]">
                    <Calendar className="w-3.5 h-3.5 text-[#C7AD85]" />
                    {departureDate}
                    {returnDate ? ` → ${returnDate}` : ` (${tripDays}-day guide)`}
                  </span>
                )}
                {guide?.weather && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#060A10] border border-white/[0.1]">
                    <Sun className="w-3.5 h-3.5 text-[#C7AD85]" />
                    {guide.weather}
                  </span>
                )}
                {guide?.bestSeason && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#060A10] border border-white/[0.1]">
                    Best Season: {guide.bestSeason}
                  </span>
                )}
                {guide?.elevation && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#060A10] border border-white/[0.1]">
                    <Mountain className="w-3.5 h-3.5 text-[#C7AD85]" />
                    {guide.elevation}
                  </span>
                )}
              </div>
            </div>

            {guide?.highlights?.length > 0 && (
              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#858D99] mr-1">
                  Highlights:
                </span>
                {guide.highlights.map((h) => (
                  <span
                    key={h}
                    className="px-2.5 py-1 rounded bg-[#060A10] border border-white/[0.08] text-xs text-[#F5F3EF]"
                  >
                    {h}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─── B. TOURIST ATTRACTIONS ────────────────────────────────────────────── */}
      {guide?.attractions?.length > 0 && (
        <section aria-label="Tourist Attractions" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85] block mb-1">
                Explore Sights
              </span>
              <h2 className="font-atelier text-3xl text-white">
                Tourist Attractions in <span className="italic text-[#C7AD85]">{guide.name}</span>
              </h2>
            </div>
            <span className="text-xs font-mono text-[#858D99]">
              Durations shown are approximate guide estimates
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {guide.attractions.map((attr) => {
              const hasCoords = typeof attr.lat === 'number' && typeof attr.lng === 'number';
              const osmUrl = hasCoords
                ? `https://www.openstreetmap.org/?mlat=${attr.lat}&mlon=${attr.lng}#map=14/${attr.lat}/${attr.lng}`
                : null;
              return (
                <article
                  key={attr.id}
                  className="rounded-lg bg-[#0B111A] border border-white/[0.12] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-48 bg-[#05080D]">
                      <img
                        src={attr.image || guide.image}
                        alt={attr.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded bg-[#05080D]/85 border border-white/[0.14] text-[10px] font-mono text-[#C7AD85] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Approx. {attr.duration}
                      </span>
                    </div>

                    <div className="p-5 space-y-2.5">
                      <h3 className="font-atelier text-xl text-white leading-snug">
                        {attr.name}
                      </h3>
                      <p className="text-[11px] font-mono text-[#858D99] flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#C7AD85] shrink-0" />
                        <span>{attr.location}</span>
                      </p>
                      <p className="text-xs text-[#B8BEC7] leading-relaxed">
                        {attr.description}
                      </p>
                      <p className="text-xs text-[#F5F3EF]/90 leading-relaxed pt-1 border-t border-white/[0.06]">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#C7AD85] mr-1.5">
                          Why visit:
                        </span>
                        {attr.whyWorthVisiting}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#060A10]/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {hasCoords && onFocusCoordinate && (
                        <button
                          type="button"
                          onClick={() => {
                            onFocusCoordinate({
                              lat: attr.lat,
                              lng: attr.lng,
                              name: attr.name,
                              code: guide.name,
                            });
                            onSwitchToGlobeSection?.();
                          }}
                          className="px-2.5 py-1.5 rounded bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.12] text-[10.5px] font-mono text-[#C7AD85] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Globe2 className="w-3 h-3" />
                          <span>3D Map</span>
                        </button>
                      )}
                      {osmUrl && (
                        <a
                          href={osmUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded bg-[#0B111A] hover:border-white/30 border border-white/[0.12] text-[10.5px] font-mono text-[#B8BEC7] inline-flex items-center gap-1"
                        >
                          <span>Map</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleAddActivityToDay(
                          `Visit ${attr.name}`,
                          attr.duration,
                          'Sightseeing',
                          selectedDayToAdd
                        )
                      }
                      className="px-3 py-1.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add to Day {selectedDayToAdd}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ─── C. ACTIVITIES ─────────────────────────────────────────────────────── */}
      {guide?.activities?.length > 0 && (
        <section aria-label="Activities" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85] block mb-1">
                Real Destination Experiences
              </span>
              <h2 className="font-atelier text-3xl text-white">
                Activities <span className="italic text-[#C7AD85]">in {guide.name}</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[11px] font-sans border transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                      : 'bg-[#0B111A] border-white/[0.12] text-[#B8BEC7] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredActivities.map((act) => (
              <article
                key={act.id}
                className="rounded-lg bg-[#0B111A] border border-white/[0.12] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-[#05080D]">
                    <img
                      src={act.image || guide.image}
                      alt={act.title}
                      loading="lazy"
                      onError={(e) => {
                        if (guide.image && e.currentTarget.src !== guide.image) {
                          e.currentTarget.src = guide.image;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-[#05080D]/85 border border-[#C7AD85]/35 text-[10px] font-mono uppercase tracking-wider text-[#C7AD85]">
                      {act.category}
                    </span>
                    <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded bg-[#05080D]/85 border border-white/[0.14] text-[10px] font-mono text-[#C7AD85] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {act.duration}
                    </span>
                  </div>

                  <div className="p-5 space-y-2">
                    <h3 className="font-atelier text-xl text-white leading-snug">{act.title}</h3>
                    <p className="text-xs text-[#B8BEC7] leading-relaxed">{act.detail}</p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 border-t border-white/[0.06] flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddActivityToDay(
                        act.title,
                        act.duration,
                        act.category,
                        selectedDayToAdd
                      )
                    }
                    className="px-3.5 py-1.5 rounded-full bg-[#060A10] hover:bg-[#C7AD85] hover:text-[#05080D] border border-[#C7AD85]/40 text-[#C7AD85] text-[10.5px] font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add to Day {selectedDayToAdd}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ─── D & E. DAY-WISE TRIP PLANNER + PERSONAL AI TRAVEL GUIDE ASSISTANT ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* D. AI-Powered Day-Wise Trip Planner */}
        <div className="lg:col-span-7 p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85] block">
                Day-Wise Itinerary
              </span>
              <h2 className="font-atelier text-2xl sm:text-3xl text-white">
                Your {tripDays}-Day <span className="italic text-[#C7AD85]">Trip Plan</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#060A10] border border-white/[0.12] text-xs font-mono">
                <button
                  type="button"
                  onClick={() => handleDaysCountChange(tripDays - 1)}
                  className="px-1.5 text-[#B8BEC7] hover:text-white cursor-pointer"
                  aria-label="Fewer days"
                >
                  -
                </button>
                <span className="text-[#C7AD85]">{tripDays} Days</span>
                <button
                  type="button"
                  onClick={() => handleDaysCountChange(tripDays + 1)}
                  className="px-1.5 text-[#B8BEC7] hover:text-white cursor-pointer"
                  aria-label="More days"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveItinerary}
                disabled={isSaving}
                className="px-4 py-1.5 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Itinerary'}</span>
              </button>
            </div>
          </div>

          {saveFeedback && (
            <div className="px-3.5 py-2.5 rounded-md bg-[#0F1724] border border-[#C7AD85]/40 text-xs text-[#F5F3EF]">
              {saveFeedback.text}
            </div>
          )}

          {/* Add Custom Activity to Specific Day */}
          <form
            onSubmit={handleAddCustomActivity}
            className="grid grid-cols-1 sm:grid-cols-[110px_120px_minmax(0,1fr)_auto] gap-2 p-3 rounded-md bg-[#060A10] border border-white/[0.08]"
          >
            <select
              value={selectedDayToAdd}
              onChange={(e) => setSelectedDayToAdd(Number(e.target.value))}
              aria-label="Select target day"
              className="h-9 px-2.5 rounded bg-[#0B111A] border border-white/[0.14] text-xs text-white"
            >
              {itinerary.map((d) => (
                <option key={d.day} value={d.day}>
                  Day {d.day}
                </option>
              ))}
            </select>
            <select
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              aria-label="Select time slot"
              className="h-9 px-2.5 rounded bg-[#0B111A] border border-white/[0.14] text-xs text-white"
            >
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
            </select>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={`Add custom activity for Day ${selectedDayToAdd}...`}
              className="h-9 px-3 rounded bg-[#0B111A] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white placeholder:text-[#858D99]"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.16] text-xs font-mono text-[#C7AD85] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          {/* Day-by-Day Cards */}
          <div className="space-y-4">
            {itinerary.map((dayObj) => {
              const estTotalHours = dayObj.items.reduce(
                (sum, it) => sum + estimateHoursFromText(it.duration),
                0
              );
              return (
                <div
                  key={dayObj.day}
                  className="p-4 rounded-lg bg-[#060A10] border border-white/[0.1] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                    <h3 className="font-atelier text-lg text-white">{dayObj.title}</h3>
                    <span className="text-[10.5px] font-mono text-[#C7AD85]">
                      ~{estTotalHours.toFixed(1).replace(/\.0$/, '')} hrs planned
                    </span>
                  </div>

                  {dayObj.items.length === 0 ? (
                    <p className="text-xs text-[#858D99] py-2">
                      No activities scheduled for Day {dayObj.day}. Add attractions or activities above.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {dayObj.items.map((item, idx) => (
                        <li
                          key={item.id}
                          className="p-3 rounded bg-[#0B111A] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-[#858D99]">
                              <span className="text-[#C7AD85]">{item.timeOfDay}</span>
                              <span>&bull;</span>
                              <span>{item.duration}</span>
                              <span>&bull;</span>
                              <span>{item.type}</span>
                            </div>
                            <p className="text-xs sm:text-sm text-[#F5F3EF] mt-0.5">
                              {item.title}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveItem(dayObj.day, idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move activity up"
                              className="p-1 rounded hover:bg-white/[0.06] text-[#858D99] hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveItem(dayObj.day, idx, 1)}
                              disabled={idx === dayObj.items.length - 1}
                              aria-label="Move activity down"
                              className="p-1 rounded hover:bg-white/[0.06] text-[#858D99] hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            {itinerary.length > 1 && (
                              <select
                                value={dayObj.day}
                                onChange={(e) =>
                                  handleMoveItemToDay(dayObj.day, item, Number(e.target.value))
                                }
                                aria-label="Move to another day"
                                className="h-6 px-1.5 rounded bg-[#060A10] border border-white/[0.12] text-[10px] font-mono text-[#B8BEC7]"
                              >
                                {itinerary.map((opt) => (
                                  <option key={opt.day} value={opt.day}>
                                    D{opt.day}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(dayObj.day, item.id)}
                              aria-label={`Remove ${item.title}`}
                              className="p-1 rounded hover:bg-red-500/10 text-[#858D99] hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* E. Personal AI Travel Guide Assistant + Local Tips */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-6 rounded-xl bg-[#0B111A] border border-white/[0.12] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#C7AD85]/15 border border-[#C7AD85]/40 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-[#C7AD85]" />
                </div>
                <div>
                  <h3 className="font-atelier text-xl text-white leading-none">
                    Personal AI <span className="italic text-[#C7AD85]">Travel Guide</span>
                  </h3>
                  <p className="text-[10.5px] font-mono text-[#858D99] mt-1">
                    {isAuthenticated ? 'Live AI Copilot + Curated Guide' : 'Curated Local Guide Mode'}
                  </p>
                </div>
              </div>
              <Sparkles className="w-4 h-4 text-[#C7AD85]" />
            </div>

            {/* Conversation History */}
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {guideMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-lg text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'ml-6 bg-[#C7AD85]/15 border border-[#C7AD85]/35 text-white'
                      : 'mr-2 bg-[#060A10] border border-white/[0.1] text-[#F5F3EF]'
                  }`}
                >
                  {msg.sourceLabel && (
                    <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C7AD85] mb-1">
                      {msg.sourceLabel}
                    </span>
                  )}
                  {msg.text}
                </div>
              ))}
              {isAskingGuide && (
                <div className="p-3 rounded-lg bg-[#060A10] border border-white/[0.1] text-xs text-[#B8BEC7] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C7AD85]" />
                  <span>Asking your Aveora travel guide...</span>
                </div>
              )}
            </div>

            {/* Quick Local Guide Prompts */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_GUIDE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleAskQuestion(q)}
                  disabled={isAskingGuide}
                  className="px-2.5 py-1 rounded-full bg-[#060A10] hover:border-[#C7AD85]/55 border border-white/[0.12] text-[10.5px] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer text-left"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Question Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskQuestion(questionInput);
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder={`Ask your guide about ${guide?.name || cleanDest}...`}
                className="flex-1 h-10 px-3.5 rounded-md bg-[#060A10] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white placeholder:text-[#858D99]"
              />
              <button
                type="submit"
                disabled={isAskingGuide || !questionInput.trim()}
                aria-label="Send question to AI Travel Guide"
                className="h-10 px-4 rounded-md bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Local Guide Advice & Travel Tips */}
          {guide?.travelTips?.length > 0 && (
            <div className="p-5 rounded-xl bg-[#0B111A] border border-white/[0.12] space-y-2.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                Practical Guide Advisory
              </span>
              <ul className="space-y-2">
                {guide.travelTips.map((tip) => (
                  <li key={tip} className="text-xs text-[#B8BEC7] leading-relaxed">
                    &bull; {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
