import React, { useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarRange, Utensils, ShieldCheck, Leaf, Bookmark, CheckCircle2, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

const INTEREST_OPTIONS = ['Heritage', 'Alpine & Scenic', 'Culinary', 'Eco-Rail', 'Culture & Museums'];

/**
 * 03 / Itinerary Atelier (/ai-studio/trip-planner)
 * Backed by POST /api/ai/copilot/query, POST /api/ai/recommend-food, and POST /api/travel/save-trip.
 */
export default function TripPlannerPage() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { saveResult, appendSessionHistory } = useStudioStorage();
  const pageRef = useRef(null);

  useAtelierReveal(pageRef, []);

  const [origin, setOrigin] = useState('New Delhi');
  const [destination, setDestination] = useState(searchParams.get('q') || 'Shimla');
  const [startDate, setStartDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [days, setDays] = useState(3);
  const [budget, setBudget] = useState(12000);
  const [travelers, setTravelers] = useState(2);
  const [interests, setInterests] = useState(['Heritage', 'Alpine & Scenic']);
  const [refinement, setRefinement] = useState('');

  const [planResult, setPlanResult] = useState(null);
  const [geminiResult, setGeminiResult] = useState(null);
  const [foodResult, setFoodResult] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [saveTripMessage, setSaveTripMessage] = useState('');
  const [bookmarked, setBookmarked] = useState(false);

  const toggleInterest = (item) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleGeneratePlan = async (e, extraNote = '') => {
    if (e) e.preventDefault();
    if (!destination.trim()) return;

    setIsGenerating(true);
    setErrorMsg('');
    setSaveTripMessage('');
    setBookmarked(false);

    const promptText = `Plan a ${days}-day trip from ${origin} to ${destination} starting ${startDate} for ${travelers} traveler(s) with budget ₹${budget}. Interests: ${interests.join(', ')}.${
      extraNote ? ` Refinement: ${extraNote}` : ''
    }`;

    try {
      const [geminiRes, foodRes] = await Promise.allSettled([
        aiStudioApi.generateGeminiItinerary({
          destination: destination.trim(),
          origin: origin.trim(),
          startDate,
          durationDays: Number(days) || 3,
          budget: Number(budget) || 12000,
          travelers: Number(travelers) || 2,
          preferences: extraNote ? [...interests, extraNote] : interests,
        }),
        aiStudioApi.recommendFood({
          destination,
          budget: budget < 6000 ? 'Low' : budget > 18000 ? 'High' : 'Moderate',
          travelers: Number(travelers) || 1,
          travel_mode: 'Train',
          duration: Number(days) * 8,
          is_student: budget < 6000,
        }),
      ]);

      if (geminiRes.status === 'fulfilled' && geminiRes.value?.itinerary) {
        const it = geminiRes.value.itinerary;
        setGeminiResult(geminiRes.value);
        setPlanResult({
          reasoning: `${it.days.length}-day itinerary for ${it.destination}. Best season: ${it.bestSeason}. ${it.weatherConsiderations}`,
          sources: [`Gemini (${geminiRes.value.model || 'gemini'})`],
          cost_breakdown: {
            ticket_fare: 0,
            catering_meals: 0,
            predicted_total: it.estimatedTotalActivityCostInr || Number(budget),
          },
        });
        appendSessionHistory({
          module: 'trip-planner',
          prompt: promptText,
          response: `${it.days.length}-day Gemini itinerary for ${it.destination}`,
        });
      } else {
        setErrorMsg(
          geminiRes.reason?.response?.data?.message ||
            'Failed to generate Gemini itinerary. Please check your connection and try again.'
        );
      }

      if (foodRes.status === 'fulfilled') {
        setFoodResult(foodRes.value);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Error generating trip plan.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleConfirmSaveTrip = async () => {
    setConfirmSaveOpen(false);
    try {
      const res = await aiStudioApi.saveTrip({
        source: origin,
        destination,
        travel_date: startDate,
        budget: Number(budget),
        travel_mode: 'Multi-Modal',
        predicted_price: planResult?.cost_breakdown?.predicted_total || Number(budget),
        predicted_time: Number(days) || 3,
      });
      setSaveTripMessage(res?.message || 'Trip dossier persisted to your account.');
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to save trip to /api/travel/save-trip.');
    }
  };

  return (
    <div ref={pageRef} className="space-y-8">
      <StudioSectionHeader
        indexLabel="03 / Itinerary Atelier"
        title={
          <>
            Itinerary <span className="italic text-[#C7AD85]">Composition</span>
          </>
        }
        subtitle="Bespoke journey composition utilizing POST /api/ai/copilot/query and POST /api/ai/recommend-food."
      />

      <EstimateDisclaimer text="Important: AI-composed itineraries, estimated allocations, and suggested corridors are planning drafts—not confirmed ticket or hotel reservations." />

      {!isAuthenticated ? (
        <CapabilityGate
          mode="auth"
          endpoint="POST /api/ai/copilot/query"
          description="Sign in with your Aveora account to compose personalized AI Copilot itineraries and archive trips."
        />
      ) : (
        <>
          <StudioErrorBanner message={errorMsg} />

          {/* Architectural Form Strip */}
          <form
            onSubmit={(e) => handleGeneratePlan(e)}
            data-atelier-row
            className="p-6 rounded-lg bg-[#0B111A] border atelier-hairline space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <div>
                <label className="atelier-kicker block mb-1.5">Origin City</label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  required
                  className="atelier-input w-full h-10 px-3 text-xs"
                />
              </div>
              <div>
                <label className="atelier-kicker block mb-1.5">Destination</label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  required
                  className="atelier-input w-full h-10 px-3 text-xs"
                />
              </div>
              <div>
                <label className="atelier-kicker block mb-1.5">Departure Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="atelier-kicker block mb-1.5">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value) || 1)}
                  className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="atelier-kicker block mb-1.5">Budget Cap (₹)</label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value) || 1000)}
                  className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="atelier-kicker block mb-1.5">Travelers</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={travelers}
                  onChange={(e) => setTravelers(Math.max(1, Number(e.target.value) || 1))}
                  className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="pt-3 border-t atelier-hairline flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="atelier-kicker mr-2">Sensibilities</span>
                {INTEREST_OPTIONS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`px-3 py-1 rounded-lg text-[10px] uppercase tracking-[0.16em] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0F1724] border-[#C7AD85] text-[#F5F3EF]'
                          : 'bg-transparent border-[#C7AD85]/18 text-[#858D99] hover:text-[#F5F3EF]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={isGenerating}
                className="atelier-btn-ivory px-6 py-2.5 disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer"
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>{isGenerating ? 'Composing...' : 'Compose'}</span>
              </button>
            </div>
          </form>

          {isGenerating && <StudioLoadingSkeleton rows={3} />}

          {planResult && !isGenerating && (
            <div className="space-y-6">
              {/* Reasoning Dossier */}
              <div className="p-6 rounded-lg bg-[#0B111A] border border-[#C7AD85]/25 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <span className="atelier-kicker text-[#C7AD85]">Copilot Synthesis</span>
                    <p className="font-atelier text-xl sm:text-2xl font-light text-[#F5F3EF] leading-relaxed">
                      {planResult.reasoning}
                    </p>
                    {Array.isArray(planResult.sources) && planResult.sources.length > 0 && (
                      <div className="flex flex-wrap gap-3 pt-1">
                        {planResult.sources.map((src) => (
                          <span
                            key={src}
                            className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#B8BEC7]"
                          >
                            Source: {src}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        saveResult({
                          module: 'Itinerary Atelier',
                          title: `${origin} → ${destination} (${days}d)`,
                          content: planResult.reasoning,
                        });
                        setBookmarked(true);
                      }}
                      className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{bookmarked ? 'Archived' : 'Archive Draft'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmSaveOpen(true)}
                      className="atelier-btn-ivory px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Trip</span>
                    </button>
                  </div>
                </div>

                {confirmSaveOpen && (
                  <div className="p-4 rounded-lg bg-[#060A10] border border-[#C7AD85]/45 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[#F5F3EF]">
                      Confirm persisting this itinerary draft ({origin} → {destination}, ₹{budget}) to /api/travel/save-trip?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmSaveOpen(false)}
                        className="atelier-btn-ghost px-3 py-1.5 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmSaveTrip}
                        className="atelier-btn-ivory px-3.5 py-1.5 cursor-pointer"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                )}

                {saveTripMessage && (
                  <div className="text-xs font-mono text-[#B8BEC7] flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{saveTripMessage}</span>
                  </div>
                )}
              </div>

              {geminiResult?.itinerary?.days?.length > 0 && (
                <div className="space-y-4">
                  <h3 className="atelier-kicker text-[#C7AD85]">Day-by-Day Gemini Itinerary</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {geminiResult.itinerary.days.map((d) => (
                      <div key={d.day} className="p-4 rounded-lg bg-[#0B111A] border atelier-hairline space-y-2.5">
                        <p className="font-atelier text-xl text-white">
                          Day {d.day}: <span className="text-[#C7AD85]">{d.title}</span>
                        </p>
                        <ul className="space-y-2 text-xs">
                          {d.activities.map((act, idx) => (
                            <li key={idx} className="p-2.5 rounded bg-[#060A10] border border-white/[0.06]">
                              <div className="flex justify-between font-mono text-[10px] text-[#C7AD85]">
                                <span>{act.timeSlot}</span>
                                <span>₹{Number(act.estimatedCostInr || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <p className="text-[#F5F3EF] font-medium mt-0.5">{act.title}</p>
                              <p className="text-[#858D99] mt-0.5">{act.description}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3-Column Architectural Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-3 border-y atelier-hairline divide-y md:divide-y-0 md:divide-x divide-[#C7AD85]/16">
                {planResult.cost_breakdown && (
                  <div className="py-5 md:pr-6 space-y-2.5 text-xs">
                    <span className="atelier-kicker text-[#C7AD85] block">Estimated Allocation</span>
                    <div className="flex justify-between">
                      <span className="text-[#858D99]">Transit Estimate</span>
                      <span className="font-mono tabular-nums text-[#F5F3EF]">₹{planResult.cost_breakdown.ticket_fare}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#858D99]">Dining Estimate</span>
                      <span className="font-mono tabular-nums text-[#F5F3EF]">₹{planResult.cost_breakdown.catering_meals}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t atelier-hairline font-medium">
                      <span className="text-[#F5F3EF]">Projected Total</span>
                      <span className="font-mono tabular-nums text-[#C7AD85]">₹{planResult.cost_breakdown.predicted_total}</span>
                    </div>
                  </div>
                )}

                {planResult.risk_analysis && (
                  <div className="py-5 md:px-6 space-y-2 text-xs">
                    <span className="atelier-kicker text-[#B8BEC7] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" /> Advisory Signals
                    </span>
                    <p className="text-[#F5F3EF]">Weather: {planResult.risk_analysis.weather_warning}</p>
                    <p className="text-[#858D99]">Security: {planResult.risk_analysis.safety_profile}</p>
                    <p className="text-[#858D99] font-mono">Crowd: {planResult.risk_analysis.crowd_density_rating}</p>
                  </div>
                )}

                {planResult.carbon_footprint && (
                  <div className="py-5 md:pl-6 space-y-2 text-xs">
                    <span className="atelier-kicker text-[#B8BEC7] flex items-center gap-1.5">
                      <Leaf className="w-3.5 h-3.5" /> Carbon Footprint
                    </span>
                    <p className="text-[#F5F3EF] font-mono tabular-nums">
                      Rail: {planResult.carbon_footprint.rail_emissions_co2} kg CO₂
                    </p>
                    <p className="text-[#858D99] font-mono tabular-nums">
                      Saved vs Flight: {planResult.carbon_footprint.net_co2_saved_kg} kg
                    </p>
                  </div>
                )}
              </div>

              {/* Culinary Guidance */}
              {foodResult && (
                <div className="p-5 rounded-lg bg-[#0B111A] border atelier-hairline space-y-2.5">
                  <div className="flex items-center gap-2 atelier-kicker text-[#C7AD85]">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Culinary Notes — {foodResult.destination}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#F5F3EF] leading-relaxed">{foodResult.reasoning}</p>
                  {Array.isArray(foodResult.recommended_tags) && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {foodResult.recommended_tags.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B8BEC7]"
                        >
                          — {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Follow-up Refinement Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (refinement.trim()) {
                    handleGeneratePlan(null, refinement.trim());
                    setRefinement('');
                  }
                }}
                className="flex items-stretch gap-3"
              >
                <input
                  type="text"
                  value={refinement}
                  onChange={(e) => setRefinement(e.target.value)}
                  placeholder="Refine this dossier (e.g., morning departures or lower budget)..."
                  className="atelier-input flex-1 h-11 px-4 text-xs"
                />
                <button
                  type="submit"
                  className="atelier-btn-brass px-6 h-11 cursor-pointer"
                >
                  Refine
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
