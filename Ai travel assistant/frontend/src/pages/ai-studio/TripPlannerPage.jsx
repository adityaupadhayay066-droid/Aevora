import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarRange, Sparkles, Utensils, ShieldCheck, Leaf, Bookmark, CheckCircle2, Save
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

const INTEREST_OPTIONS = ['Heritage', 'Alpine & Scenic', 'Culinary', 'Eco-Rail', 'Culture & Museums'];

/**
 * AI Trip Planner (/ai-studio/trip-planner)
 * Backed by POST /api/ai/copilot/query, POST /api/ai/recommend-food, and POST /api/travel/save-trip.
 */
export default function TripPlannerPage() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { saveResult, appendSessionHistory } = useStudioStorage();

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
      const [copilotRes, foodRes] = await Promise.allSettled([
        aiStudioApi.queryCopilot(promptText),
        aiStudioApi.recommendFood({
          destination,
          budget: budget < 6000 ? 'Low' : budget > 18000 ? 'High' : 'Moderate',
          travelers,
          is_student: budget < 6000,
        }),
      ]);

      if (copilotRes.status === 'fulfilled') {
        setPlanResult(copilotRes.value);
        appendSessionHistory({
          module: 'trip-planner',
          prompt: promptText,
          response: copilotRes.value?.reasoning || 'Copilot itinerary generated',
        });
      } else {
        setErrorMsg(
          copilotRes.reason?.response?.data?.message ||
            'Failed to reach /api/ai/copilot/query. Ensure Express and FastAPI services are active.'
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
        predicted_time: `${days} days`,
      });
      setSaveTripMessage(res?.message || 'Trip saved to your MySQL history.');
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to save trip to /api/travel/save-trip.');
    }
  };

  return (
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Copilot Planning"
        title="AI Trip Planner"
        subtitle="Build structured multi-day itineraries using POST /api/ai/copilot/query and POST /api/ai/recommend-food."
      />

      <EstimateDisclaimer text="Important: AI-generated itineraries, estimated budgets, and suggested schedules are planning drafts—not confirmed ticket or hotel reservations." />

      {!isAuthenticated ? (
        <CapabilityGate
          mode="auth"
          endpoint="POST /api/ai/copilot/query"
          description="Sign in with your Aveora account to run personalized AI Copilot planning and save trips to your account."
        />
      ) : (
        <>
          <StudioErrorBanner message={errorMsg} />

          {/* Builder Form */}
          <form
            onSubmit={(e) => handleGeneratePlan(e)}
            className="p-5 sm:p-6 rounded-2xl bg-[#111A14] border border-white/10 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
                  Origin City
                </label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  required
                  className="glass-input w-full h-10 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
                  Destination
                </label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  required
                  className="glass-input w-full h-10 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="glass-input w-full h-10 px-3 text-xs [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value) || 1)}
                  className="glass-input w-full h-10 px-3 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
                  Budget (₹)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value) || 1000)}
                  className="glass-input w-full h-10 px-3 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#A6B1A7] mr-1">Interests:</span>
                {INTEREST_OPTIONS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                          : 'bg-[#17221A] border-white/10 text-[#A6B1A7]'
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
                className="px-5 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-2 cursor-pointer"
              >
                <CalendarRange className="w-4 h-4 text-[#C4A77D]" />
                <span>{isGenerating ? 'Synthesizing...' : 'Generate Plan'}</span>
              </button>
            </div>
          </form>

          {isGenerating && <StudioLoadingSkeleton rows={3} />}

          {planResult && !isGenerating && (
            <div className="space-y-5">
              {/* Summary & Actions */}
              <div className="p-5 rounded-2xl bg-[#17221A] border border-[#C4A77D]/30 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-[10.5px] font-mono uppercase text-[#C4A77D]">
                      Copilot Reasoning
                    </span>
                    <p className="text-sm text-[#F1F3ED] mt-1 leading-relaxed">
                      {planResult.reasoning}
                    </p>
                    {Array.isArray(planResult.sources) && planResult.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {planResult.sources.map((src) => (
                          <span
                            key={src}
                            className="px-2 py-0.5 rounded bg-[#111A14] border border-white/10 text-[10px] font-mono text-[#91B39A]"
                          >
                            Source: {src}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        saveResult({
                          module: 'Trip Planner',
                          title: `${origin} → ${destination} (${days}d)`,
                          content: planResult.reasoning,
                        });
                        setBookmarked(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#111A14] border border-white/10 text-xs text-[#D4DDD6] hover:text-[#C4A77D] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{bookmarked ? 'Bookmarked' : 'Save Draft'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmSaveOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-[#C4A77D]" />
                      <span>Save to Account</span>
                    </button>
                  </div>
                </div>

                {confirmSaveOpen && (
                  <div className="p-3.5 rounded-xl bg-[#111A14] border border-[#C4A77D]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[#F1F3ED]">
                      Confirm saving this trip estimate ({origin} → {destination}, ₹{budget}) to `/api/travel/save-trip`?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmSaveOpen(false)}
                        className="px-3 py-1 rounded-lg bg-white/5 text-[#A6B1A7] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmSaveTrip}
                        className="px-3 py-1 rounded-lg bg-[#315B40] text-white font-semibold cursor-pointer"
                      >
                        Confirm Save
                      </button>
                    </div>
                  </div>
                )}

                {saveTripMessage && (
                  <div className="text-xs font-mono text-[#91B39A] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{saveTripMessage}</span>
                  </div>
                )}
              </div>

              {/* Cost, Risk & Carbon Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {planResult.cost_breakdown && (
                  <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 space-y-2 text-xs">
                    <span className="text-[10.5px] font-mono uppercase text-[#C4A77D]">
                      Estimated Cost Breakdown
                    </span>
                    <div className="flex justify-between">
                      <span className="text-[#A6B1A7]">Transit Est.</span>
                      <span className="font-mono text-[#F1F3ED]">₹{planResult.cost_breakdown.ticket_fare}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A6B1A7]">Meals Est.</span>
                      <span className="font-mono text-[#F1F3ED]">₹{planResult.cost_breakdown.catering_meals}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-white/10 font-semibold">
                      <span className="text-[#F1F3ED]">Predicted Total</span>
                      <span className="font-mono text-[#C4A77D]">₹{planResult.cost_breakdown.predicted_total}</span>
                    </div>
                  </div>
                )}

                {planResult.risk_analysis && (
                  <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 space-y-2 text-xs">
                    <span className="text-[10.5px] font-mono uppercase text-[#91B39A] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Risk & Safety Signals
                    </span>
                    <p className="text-[#D4DDD6]">Weather: {planResult.risk_analysis.weather_warning}</p>
                    <p className="text-[#A6B1A7]">Safety: {planResult.risk_analysis.safety_profile}</p>
                    <p className="text-[#A6B1A7] font-mono">Crowd: {planResult.risk_analysis.crowd_density_rating}</p>
                  </div>
                )}

                {planResult.carbon_footprint && (
                  <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 space-y-2 text-xs">
                    <span className="text-[10.5px] font-mono uppercase text-[#91B39A] flex items-center gap-1">
                      <Leaf className="w-3.5 h-3.5" /> Eco Footprint Estimate
                    </span>
                    <p className="text-[#F1F3ED] font-mono">
                      Rail: {planResult.carbon_footprint.rail_emissions_co2} kg CO₂
                    </p>
                    <p className="text-[#A6B1A7] font-mono">
                      Saved vs Flight: {planResult.carbon_footprint.net_co2_saved_kg} kg
                    </p>
                  </div>
                )}
              </div>

              {/* Culinary Guidance from /api/ai/recommend-food */}
              {foodResult && (
                <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#C4A77D]">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Culinary Intelligence ({foodResult.destination})</span>
                  </div>
                  <p className="text-xs text-[#D4DDD6] leading-relaxed">{foodResult.reasoning}</p>
                  {Array.isArray(foodResult.recommended_tags) && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {foodResult.recommended_tags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-full bg-[#17221A] border border-white/10 text-[10.5px] text-[#91B39A]"
                        >
                          {t}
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
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={refinement}
                  onChange={(e) => setRefinement(e.target.value)}
                  placeholder="Refine this itinerary (e.g. prioritize morning trains or lower budget)..."
                  className="glass-input flex-1 h-10 px-3.5 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 h-10 rounded-xl bg-[#17221A] hover:bg-[#142219] border border-[#C4A77D]/40 text-xs font-medium text-[#C4A77D] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Refine</span>
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
