import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Compass,
  Sparkles,
  Plus,
  Check,
  Calendar,
  Clock,
  Sun,
  Mountain,
  Lightbulb,
  ArrowUpRight,
  Utensils,
  Loader2,
  Trash2,
} from 'lucide-react';
import { destinationsCollection } from '../../data/destinationsData';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useAuth } from '../../context/AuthContext';

/**
 * Supplemental gateway guide info for major transit hubs in StationDirectory
 * so every searchable city/hub gives accurate tourist places & guide context.
 */
const HUB_GUIDE_SUPPLEMENT = {
  shimla: {
    id: 'shimla',
    name: 'Shimla',
    region: 'Himachal Pradesh',
    location: 'Shimla Ridge & Kalka-Shimla Heritage Line',
    elevation: '2,276m • Lower Himalaya',
    weather: '12°C Crisp Pine Air',
    bestSeason: 'March – June & October – February',
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1600&q=85',
    about:
      'A historic Himalayan ridge sanctuary reached by UNESCO narrow-gauge mountain rail, blending cedar forest walks, colonial promenades, and panoramic Dhauladhar views.',
    highlights: [
      'The Ridge & Christ Church Heritage Promenade',
      'Jakhoo Hilltop Sanctuary & Cedar Trail',
      'Kalka–Shimla UNESCO Heritage Toy Train Corridor',
    ],
    experiences: [
      'Sunset stroll along Mall Road & Scandal Point overlooking pine valleys',
      'Early morning trek through deodar forests up to Jakhoo Temple',
      'Day excursion to Mashobra & Chadwick Falls woodland trail',
    ],
    travelTips: [
      'Vehicles are restricted around Mall Road & The Ridge—plan comfortable walking footwear.',
      'Mornings and evenings stay chilly year-round; carry a light fleece or wool layer.',
    ],
  },
  bhubaneswar: {
    id: 'bhubaneswar',
    name: 'Bhubaneswar',
    region: 'Odisha',
    location: 'Temple City & Eastern Cultural Corridor',
    elevation: '45m • Coastal Plains',
    weather: '28°C Tropical Breeze',
    bestSeason: 'October – March',
    image:
      'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1600&q=80',
    about:
      'Ancient Kalinga sandstone architecture meets serene monastic caves and coastal sanctuaries along Odisha’s golden triangle toward Puri and Konark.',
    highlights: [
      'Lingaraj & Mukteswara Sandstone Temple Precincts',
      'Udayagiri & Khandagiri Ancient Jain Rock Caves',
      'Dhauli Shanti Stupa Peace Hilltop',
    ],
    experiences: [
      'Sunrise heritage walk across Old Town Bindu Sagar Lake & Mukteswara',
      'Afternoon climb through 2nd-century BCE rock-cut caves at Udayagiri',
      'Evening traditional Odia thali & Raghurajpur craft heritage exploration',
    ],
    travelTips: [
      'Visit Old Town temples between 6:00 AM and 9:30 AM for peaceful sandstone lighting.',
      'Combine Konark Sun Temple and Puri coastline smoothly via morning highway charter.',
    ],
  },
  goa: {
    id: 'goa',
    name: 'Goa',
    region: 'Goa Coast',
    location: 'Panjim Latin Quarter & Konkan Coastline',
    elevation: '7m • Arabian Sea Coast',
    weather: '29°C Coastal Breeze',
    bestSeason: 'November – March',
    image:
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1600&q=85',
    about:
      'Portuguese pastel quarters in Fontainhas meet laterite coastal forts, spice plantations, and tranquil southern crescents along the Arabian Sea.',
    highlights: [
      'Fontainhas Latin Quarter Heritage Lanes, Panjim',
      'Chapora & Aguada Seafront Laterite Bastions',
      'Palolem & Agonda Quiet Southern Coves',
    ],
    experiences: [
      'Morning architectural heritage walk through Panjim and Mandovi promenade',
      'Backwater mangrove kayak excursion through Chorao Island',
      'Golden-hour coastal viewpoint picnic along South Goa headlands',
    ],
    travelTips: [
      'Base in Fontainhas or Assagao for calm cafés, or Palolem/Patnem for quiet beaches.',
      'Rent an EV or pre-booked shuttle between Thivim/Madgaon stations and coastal stays.',
    ],
  },
  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    region: 'Maharashtra',
    location: 'South Mumbai Art Deco & Harbor Precinct',
    elevation: '14m • Arabian Sea Harbor',
    weather: '28°C Maritime Air',
    bestSeason: 'November – February',
    image:
      'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=1600&q=85',
    about:
      'Victorian Gothic landmarks, Art Deco seafronts along Marine Drive, harbor ferries from Gateway of India, and vibrant neighborhood dining await.',
    highlights: [
      'CSMT UNESCO Gothic Terminus & Kala Ghoda Art Precinct',
      'Marine Drive Seafront Promenade & Chowpatty Sunset',
      'Elephanta Island Caves by Harbor Ferry',
    ],
    experiences: [
      'Guided morning heritage walk through Kala Ghoda galleries & Horniman Circle',
      'Harbor catamaran crossing from Gateway Wharf across Bombay harbor',
      'Evening Bandra Bandstand seafront cafés and twilight coastal stroll',
    ],
    travelTips: [
      'Plan South Mumbai walks before 11 AM or after 5 PM to avoid midday heat.',
      'Factor harbor ferry schedules ahead of weekend Elephanta crossings.',
    ],
  },
  delhi: {
    id: 'delhi',
    name: 'New Delhi',
    region: 'Delhi NCR',
    location: 'Lutyens Boulevards & Mughal Heritage Quarter',
    elevation: '216m • Yamuna Basin',
    weather: '22°C Pleasant Sun',
    bestSeason: 'October – March',
    image:
      'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1600&q=85',
    about:
      'Centuries of Sultanate tombs, sandstone citadels, tree-lined gardens at Lodhi Colony, and storied Old Delhi culinary lanes.',
    highlights: [
      'Humayun’s Tomb & Sunder Nursery Mughal Gardens',
      'Lodhi Gardens & Khan Market Art Precinct',
      'Qutub Minar & Mehrauli Archaeological Park',
    ],
    experiences: [
      'Dawn walk through Sunder Nursery botanical pavilions and Humayun’s Tomb',
      'Late afternoon heritage & street-food rickshaw trail in Chandni Chowk',
      'Sunset picnic amid 15th-century stone domes inside Lodhi Gardens',
    ],
    travelTips: [
      'Use Airport Express / Delhi Metro for fast traffic-free transfers across monuments.',
      'Book monument entry QR passes online in advance on weekends.',
    ],
  },
};

function cleanQueryName(raw) {
  return String(raw || '')
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase();
}

function resolveDestinationGuide(destinationQuery, activeRoute) {
  const cleanedInput = cleanQueryName(destinationQuery);
  const routeCity = cleanQueryName(activeRoute?.destination?.city);
  const candidates = [cleanedInput, routeCity].filter(Boolean);

  for (const cand of candidates) {
    const curatedMatch = destinationsCollection.find((d) => {
      const nameLower = d.name.toLowerCase();
      const regionLower = (d.region || '').toLowerCase();
      const aliasMatch = (d.aliases || []).some((a) => cand.includes(a.toLowerCase()));
      return (
        cand.includes(nameLower) ||
        nameLower.includes(cand) ||
        (regionLower && (cand.includes(regionLower) || regionLower.includes(cand))) ||
        aliasMatch
      );
    });
    if (curatedMatch) return { guide: curatedMatch, isCuratedPage: true };

    for (const [key, entry] of Object.entries(HUB_GUIDE_SUPPLEMENT)) {
      if (cand.includes(key) || entry.name.toLowerCase().includes(cand)) {
        return { guide: entry, isCuratedPage: false };
      }
    }
  }

  return null;
}

/**
 * Interactive Destination Guide & Activity Planner
 * Shows where the user is travelling, suggests tourist places & activities,
 * lets them build a personal day/activity checklist, and invokes Aveora AI Guide.
 */
export default function DestinationGuidePanel({
  originQuery,
  destinationQuery,
  departureDate,
  passengers = 1,
  activeRoute,
}) {
  const { isAuthenticated } = useAuth();
  const targetLabel =
    cleanQueryName(destinationQuery)
      ? destinationQuery.replace(/\([^)]*\)/g, '').trim()
      : activeRoute?.destination?.city || 'Your Destination';

  const resolved = useMemo(
    () => resolveDestinationGuide(destinationQuery, activeRoute),
    [destinationQuery, activeRoute]
  );

  const guide = resolved?.guide;
  const [tripDays, setTripDays] = useState(3);
  const [selectedActivities, setSelectedActivities] = useState([]);
  const [customActivityInput, setCustomActivityInput] = useState('');
  const [customActivities, setCustomActivities] = useState([]);

  const [aiGuideLoading, setAiGuideLoading] = useState(false);
  const [aiGuideError, setAiGuideError] = useState('');
  const [aiGuideResult, setAiGuideResult] = useState(null);
  const [aiFoodResult, setAiFoodResult] = useState(null);

  // Reset activity checklist when destination changes
  useEffect(() => {
    if (guide) {
      setSelectedActivities([
        ...(guide.highlights || []).slice(0, 2),
        ...(guide.experiences || []).slice(0, 2),
      ]);
    } else {
      setSelectedActivities([]);
    }
    setCustomActivities([]);
    setAiGuideResult(null);
    setAiFoodResult(null);
    setAiGuideError('');
  }, [guide?.id, targetLabel]);

  const toggleActivity = (item) => {
    setSelectedActivities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleAddCustomActivity = (e) => {
    e.preventDefault();
    const text = customActivityInput.trim();
    if (!text) return;
    if (!customActivities.includes(text)) {
      setCustomActivities((prev) => [...prev, text]);
      setSelectedActivities((prev) => [...prev, text]);
    }
    setCustomActivityInput('');
  };

  const handleAskAiGuide = async () => {
    if (!targetLabel) return;
    setAiGuideLoading(true);
    setAiGuideError('');

    const originText = originQuery?.trim() || activeRoute?.origin?.city || 'New Delhi';
    const prompt = `Act as an expert local travel guide for a ${tripDays}-day trip from ${originText} to ${targetLabel} starting ${departureDate || 'upcoming'} for ${passengers} traveller(s). Suggest top tourist attractions, must-do daily activities, local food spots, and practical travel tips.`;

    try {
      const [copilotRes, foodRes] = await Promise.allSettled([
        aiStudioApi.queryCopilot(prompt),
        aiStudioApi.recommendFood({
          destination: targetLabel,
          budget: 'Moderate',
          travelers: passengers,
          is_student: false,
        }),
      ]);

      if (copilotRes.status === 'fulfilled') {
        setAiGuideResult(copilotRes.value);
      } else {
        setAiGuideError(
          copilotRes.reason?.response?.data?.message ||
            'Sign in to unlock custom AI Copilot live itinerary generation.'
        );
      }

      if (foodRes.status === 'fulfilled') {
        setAiFoodResult(foodRes.value);
      }
    } catch (err) {
      setAiGuideError(err?.message || 'Unable to reach AI Guide service right now.');
    } finally {
      setAiGuideLoading(false);
    }
  };

  const displayHighlights = guide?.highlights || [];
  const displayExperiences = guide?.experiences || [];
  const displayTips = guide?.travelTips || [];

  return (
    <section
      aria-label="Destination Guide and Activity Planner"
      className="rounded-xl bg-[#0B111A] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden"
    >
      {/* Top Destination Overview Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {guide?.image && (
          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[290px] bg-[#05080D]">
            <img
              src={guide.image}
              alt={guide.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/35 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#0B111A]" />
            <div className="relative z-10 h-full flex flex-col justify-end p-5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]">
                <MapPin className="w-3 h-3" />
                {guide.region} &bull; {guide.location}
              </span>
              <h2 className="font-atelier text-3xl text-white mt-1">
                {guide.name}
              </h2>
            </div>
          </div>
        )}

        <div
          className={`${
            guide?.image ? 'lg:col-span-7' : 'lg:col-span-12'
          } p-5 sm:p-6 flex flex-col justify-between gap-4`}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#C7AD85]">
                <Compass className="w-3.5 h-3.5" />
                Your Destination Guide &amp; Activity Planner
              </span>

              {resolved?.isCuratedPage && guide?.slug && (
                <Link
                  to={guide.slug}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C7AD85] hover:underline"
                >
                  <span>Full Destination Dossier</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            <div>
              <h3 className="font-atelier text-2xl sm:text-3xl text-white">
                {guide
                  ? `Exploring ${guide.name}`
                  : `Guide for ${targetLabel}`}
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#B8BEC7] font-light leading-relaxed">
                {guide?.about ||
                  guide?.description ||
                  `Entered journey to ${targetLabel}${
                    departureDate ? ` departing ${departureDate}` : ''
                  }. Use the interactive AI Guide below to plan attractions, daily activities, and dining spots.`}
              </p>
            </div>

            {/* Key Destination Telemetry Chips */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-[#B8BEC7]">
              {departureDate && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#060A10] border border-white/[0.1]">
                  <Calendar className="w-3 h-3 text-[#C7AD85]" />
                  {departureDate}
                </span>
              )}
              {guide?.bestSeason && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#060A10] border border-white/[0.1]">
                  <Sun className="w-3 h-3 text-[#C7AD85]" />
                  Best: {guide.bestSeason}
                </span>
              )}
              {guide?.elevation && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#060A10] border border-white/[0.1]">
                  <Mountain className="w-3 h-3 text-[#C7AD85]" />
                  {guide.elevation}
                </span>
              )}
            </div>
          </div>

          {/* Trip Duration + Ask AI Guide Action */}
          <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#858D99]">
                Stay Plan:
              </span>
              {[2, 3, 4, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setTripDays(d)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono border cursor-pointer transition-colors ${
                    tripDays === d
                      ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                      : 'bg-[#060A10] border-white/[0.12] text-[#B8BEC7] hover:text-white'
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAskAiGuide}
              disabled={aiGuideLoading}
              className="px-4 py-2 rounded-full bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[10.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {aiGuideLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {aiGuideLoading
                  ? 'Consulting AI Guide...'
                  : isAuthenticated
                  ? `Generate ${tripDays}-Day AI Guide`
                  : 'Ask AI Travel Guide'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Tourist Places + Activity Checklist + Local Guide Advice */}
      <div className="p-5 sm:p-6 border-t border-white/[0.08] bg-[#060A10]/60 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tourist Places & Suggested Activities */}
        <div className="lg:col-span-7 space-y-4">
          {displayHighlights.length > 0 && (
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] mb-2">
                Tourist Places &amp; Key Landmarks
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {displayHighlights.map((place) => {
                  const picked = selectedActivities.includes(place);
                  return (
                    <button
                      key={place}
                      type="button"
                      onClick={() => toggleActivity(place)}
                      className={`text-left p-3 rounded-md border flex items-start justify-between gap-2.5 transition-colors cursor-pointer ${
                        picked
                          ? 'bg-[#0F1724] border-[#C7AD85]/60 text-white'
                          : 'bg-[#0B111A] border-white/[0.1] text-[#B8BEC7] hover:border-white/[0.25]'
                      }`}
                    >
                      <span className="text-xs leading-snug">{place}</span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          picked
                            ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D]'
                            : 'border-white/[0.2] text-[#858D99]'
                        }`}
                      >
                        {picked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {displayExperiences.length > 0 && (
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] mb-2">
                Recommended Activities &amp; Guided Experiences
              </span>
              <div className="space-y-2">
                {displayExperiences.map((exp) => {
                  const picked = selectedActivities.includes(exp);
                  return (
                    <button
                      key={exp}
                      type="button"
                      onClick={() => toggleActivity(exp)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-md border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        picked
                          ? 'bg-[#0F1724] border-[#C7AD85]/55 text-white'
                          : 'bg-[#0B111A] border-white/[0.1] text-[#B8BEC7] hover:border-white/[0.25]'
                      }`}
                    >
                      <span className="text-xs leading-snug">{exp}</span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          picked
                            ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D]'
                            : 'border-white/[0.2] text-[#858D99]'
                        }`}
                      >
                        {picked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add Custom Activity to Plan */}
          <form onSubmit={handleAddCustomActivity} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={customActivityInput}
              onChange={(e) => setCustomActivityInput(e.target.value)}
              placeholder={`Add a custom place or activity in ${targetLabel}...`}
              className="flex-1 h-9 px-3 rounded-md bg-[#0B111A] border border-white/[0.14] focus:border-[#C7AD85] focus:outline-none text-xs text-white placeholder:text-[#858D99]"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-md bg-[#0B111A] hover:border-[#C7AD85]/60 border border-white/[0.14] text-xs font-mono text-[#C7AD85] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Right Column: Your Planned Itinerary List + Local Guide Tips */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-md bg-[#0B111A] border border-white/[0.1] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Your Planned Activities ({selectedActivities.length})
              </span>
              <span className="text-[10px] font-mono text-[#858D99]">
                {tripDays}-Day Outline
              </span>
            </div>

            {selectedActivities.length === 0 ? (
              <p className="text-xs text-[#858D99] py-2">
                Click any landmark or experience on the left to add it to your activity schedule.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {selectedActivities.map((item, idx) => (
                  <li
                    key={item}
                    className="flex items-start justify-between gap-2 px-2.5 py-2 rounded bg-[#060A10] border border-white/[0.06] text-xs text-[#F5F3EF]"
                  >
                    <span>
                      <span className="font-mono text-[#C7AD85] mr-1.5">
                        Day {(idx % tripDays) + 1}:
                      </span>
                      {item}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleActivity(item)}
                      aria-label={`Remove ${item}`}
                      className="text-[#858D99] hover:text-red-300 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {displayTips.length > 0 && (
            <div className="p-4 rounded-md bg-[#0B111A] border border-white/[0.1] space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                Local Guide Notes
              </span>
              <ul className="space-y-1.5">
                {displayTips.map((tip) => (
                  <li key={tip} className="text-xs text-[#B8BEC7] leading-relaxed">
                    &bull; {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Live AI Copilot & Dining Recommendations Output */}
          {aiGuideError && (
            <div className="p-3 rounded-md bg-[#1D0B0E] border border-red-500/35 text-xs text-red-200 flex items-center justify-between gap-2">
              <span>{aiGuideError}</span>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className="text-[#C7AD85] font-mono uppercase tracking-wider shrink-0 hover:underline"
                >
                  Sign In
                </Link>
              )}
            </div>
          )}

          {aiGuideResult && (
            <div className="p-4 rounded-md bg-[#0F1724] border border-[#C7AD85]/45 space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
                Aveora AI Guide Response
              </span>
              <p className="text-xs text-[#F5F3EF] leading-relaxed whitespace-pre-line">
                {aiGuideResult.reasoning ||
                  aiGuideResult.summary ||
                  aiGuideResult.answer ||
                  JSON.stringify(aiGuideResult)}
              </p>
              {aiFoodResult?.recommendations?.length > 0 && (
                <div className="pt-2 border-t border-white/[0.08] space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#C7AD85] flex items-center gap-1">
                    <Utensils className="w-3 h-3" /> Dining Suggestions
                  </span>
                  {aiFoodResult.recommendations.slice(0, 3).map((food, idx) => (
                    <p key={idx} className="text-xs text-[#B8BEC7]">
                      &bull; {food.name || food.dish || food}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
