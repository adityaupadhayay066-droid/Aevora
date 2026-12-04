import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, MapPin, Send, Sparkles } from 'lucide-react';
import Container from '../ui/Container';
import { aiStudioApi } from '../../services/api/aiStudioApi';

const SUGGESTED_PROMPTS = [
  {
    id: 'japan',
    label: 'Plan my Japan adventure',
    query: 'Plan my Japan adventure',
    title: 'Kyoto Cedar Sanctuaries & Mount Fuji Rail Crescent',
    duration: '10 Days • Cultural & Scenic Rail',
    summary:
      'Pair dawn temple walks in Higashiyama with reserved Shinkansen connections through Hakone volcanic valleys and Lake Kawaguchi.',
    highlights: [
      'Tokyo → Hakone Romancecar observatory carriage with Mount Fuji lake reflections.',
      'Private machiya residence stay in Gion paired with early-morning bamboo forest walks.',
      'Kanazawa cedar tea districts and Hokuriku alpine transit corridor.',
    ],
    destinations: ['Kyoto', 'Hakone', 'Kanazawa', 'Mount Fuji'],
  },
  {
    id: 'switzerland',
    label: 'Find hidden places in Switzerland',
    query: 'Find hidden places in Switzerland',
    title: 'Engadin Glacial Passes & Silent Alpine Villages',
    duration: '7 Days • Panoramic Mountain Rail',
    summary:
      'Step off the primary tourist circuit into Sils Maria, Guarda sandstone hamlets, and high-altitude timber valleys of Graubünden.',
    highlights: [
      'Bernina Express panoramic rail traverse across snowy Landwasser masonry arches.',
      'Quiet twilight lakeside promenades in Sils Maria surrounded by larch forests.',
      'Lauterbrunnen valley cliffside waterfalls accessed via historic mountain cogwheel.',
    ],
    destinations: ['Sils Maria', 'Zermatt', 'Guarda', 'Lauterbrunnen'],
  },
  {
    id: 'kashmir',
    label: 'Create a 7-day Kashmir itinerary',
    query: 'Create a 7-day Kashmir itinerary',
    title: 'Chenab Rail Crossing, Dal Lake & Gulmarg Sanctuary',
    duration: '7 Days • Verified Alpine & Rail Corridor',
    summary:
      'Journey north by Vande Bharat Express into the Pir Panjal basin, balancing serene Dal Lake waters with cedar pine meadows.',
    highlights: [
      'Day 1–2: New Delhi (NDLS) → Katra Vande Bharat Express & Chenab Arch crossing.',
      'Day 3–4: Heritage walnut-wood houseboat anchorage on tranquil Dal Lake.',
      'Day 5–7: Gulmarg alpine ridge gondola & Pahalgam Lidder Valley cedar trails.',
    ],
    destinations: ['Srinagar', 'Gulmarg', 'Pahalgam', 'Sonamarg'],
    to: '/destinations/kashmir',
  },
  {
    id: 'budget',
    label: 'Plan a budget-friendly international trip',
    query: 'Plan a budget-friendly international trip',
    title: 'High-Value Coastal & Highland Escape: Bali & Northern Thailand',
    duration: '8 Days • Curated Value',
    summary:
      'Combine off-peak direct regional flights, scenic overnight rail corridors, and boutique courtyard retreats without compromising serenity.',
    highlights: [
      'Off-season advance regional air links paired with walkable heritage districts.',
      'Boutique forest homestays in Ubud & Chiang Mai ridge villages.',
      'Integrated multi-modal ferry and regional express rail transfers.',
    ],
    destinations: ['Ubud, Bali', 'Chiang Mai', 'Krabi'],
  },
];

export default function AIConciergePreview({ onPickDestination }) {
  const [inputValue, setInputValue] = useState('');
  const [activeQuery, setActiveQuery] = useState(SUGGESTED_PROMPTS[0].query);
  const [activeResponse, setActiveResponse] = useState(SUGGESTED_PROMPTS[0]);
  const [isLoading, setIsLoading] = useState(false);

  const runPrompt = async (promptObjOrText) => {
    const isPreset = typeof promptObjOrText !== 'string';
    const text = (isPreset ? promptObjOrText.query : promptObjOrText).trim();
    if (!text || isLoading) return;

    setActiveQuery(text);
    setIsLoading(true);

    const matchedPreset = isPreset
      ? promptObjOrText
      : SUGGESTED_PROMPTS.find((p) => text.toLowerCase().includes(p.id));

    try {
      const apiRes = await aiStudioApi.sendChatMessage(text);
      const replyText = apiRes?.response || apiRes?.reply || apiRes?.message;
      if (replyText) {
        setActiveResponse({
          title: matchedPreset?.title || 'Aveora Personalized Recommendation',
          duration: apiRes?.confidence
            ? `AI Confidence ${(apiRes.confidence * 100).toFixed(0)}%`
            : 'Grounded Travel Synthesis',
          summary: replyText,
          highlights: matchedPreset?.highlights || [
            'Matches verified corridor preferences and seasonal climate windows.',
            'Explore multi-modal connections inside the AI Planner or Route Atlas.',
          ],
          destinations: matchedPreset?.destinations || ['Kashmir', 'Japan', 'Switzerland'],
          to: matchedPreset?.to || '/ai-studio/assistant',
        });
        setIsLoading(false);
        return;
      }
    } catch {
      // Backend optional on landing preview: graceful curated editorial synthesis
    }

    window.setTimeout(() => {
      if (matchedPreset) {
        setActiveResponse(matchedPreset);
      } else {
        setActiveResponse({
          title: `Curated Direction for "${text}"`,
          duration: 'Editorial Synthesis',
          summary:
            'Aveora pairs serene heritage sanctuaries with verified rail, air, and local transfers tailored to your pace and seasonal window.',
          highlights: [
            'Synchronized multi-modal routing with comfortable station & airport buffers.',
            'Curated boutique mountain lodges and architectural coastal retreats.',
            'Continue inside the full AI Assistant workspace for custom day-by-day planning.',
          ],
          destinations: ['Japan', 'Switzerland', 'Kashmir'],
          to: '/ai-studio/assistant',
        });
      }
      setIsLoading(false);
    }, 260);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    const next = inputValue;
    setInputValue('');
    runPrompt(next);
  };

  return (
    <section
      id="ai-assistant-section"
      className="py-24 sm:py-36 bg-[#0B111A] border-t border-white/[0.12] relative"
    >
      <Container>
        {/* Editorial Heading */}
        <div className="max-w-3xl mx-auto text-center mb-14">
          <div className="inline-flex items-center gap-3 mb-4">
            <span className="h-px w-6 bg-[#C7AD85]" />
            <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C7AD85]">
              Aveora AI Companion
            </span>
            <span className="h-px w-6 bg-[#C7AD85]" />
          </div>
          <h2 className="font-atelier font-normal text-4xl sm:text-5xl lg:text-[54px] text-white tracking-[-0.015em] leading-[1.08]">
            Your Next Journey Starts{' '}
            <span className="italic text-[#C7AD85]">With a Conversation.</span>
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#B8BEC7] font-light max-w-2xl mx-auto leading-relaxed">
            Tell us where you dream of going. Aveora helps transform your ideas into personalized
            travel experiences.
          </p>
        </div>

        {/* Minimal Nocturnal Editorial Composer */}
        <div className="max-w-4xl mx-auto">
          {/* Suggested Prompt Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
            {SUGGESTED_PROMPTS.map((item) => {
              const selected = activeQuery.toLowerCase() === item.query.toLowerCase();
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => runPrompt(item)}
                  className={`px-3.5 py-2 rounded-[2px] text-[10.5px] font-sans tracking-[0.06em] border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#C7AD85] text-[#05080D] border-[#C7AD85] font-medium'
                      : 'bg-[#05080D]/60 text-[#B8BEC7] hover:text-white border-white/[0.14] hover:border-white/35'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="rounded-[2px] bg-[#05080D] border border-white/[0.18] p-6 sm:p-10">
            {/* Conversational Input Bar */}
            <form onSubmit={handleSubmit} className="pb-7 border-b border-white/[0.12]">
              <label htmlFor="landing-ai-prompt" className="sr-only">
                Ask Aveora AI Travel Assistant
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Sparkles className="w-4 h-4 text-[#C7AD85] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="landing-ai-prompt"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Ask Aveora: Kyoto in autumn, glacial rail through Switzerland, or 7 days in Kashmir..."
                    className="w-full h-13 pl-11 pr-4 rounded-[2px] bg-[#0B111A] border border-white/[0.18] focus:border-[#C7AD85] focus:outline-none text-sm text-white placeholder:text-[#858D99] transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  className="h-13 px-7 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] disabled:opacity-45 text-[#05080D] font-sans text-[11px] font-semibold uppercase tracking-[0.22em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {/* AI Response Stage */}
            <div className="pt-7 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-sans uppercase tracking-[0.2em]">
                <span className="text-[#858D99]">
                  Prompt: <span className="text-white normal-case tracking-normal ml-1">"{activeQuery}"</span>
                </span>
                <span className="text-[#C7AD85]">{activeResponse.duration}</span>
              </div>

              {isLoading ? (
                <div className="py-8 flex items-center gap-3 text-xs text-[#B8BEC7]">
                  <span className="w-2 h-2 rounded-full bg-[#C7AD85] animate-ping" />
                  <span>Composing personalized editorial itinerary...</span>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h3 className="font-atelier text-2xl sm:text-3xl text-white font-normal tracking-[-0.01em]">
                      {activeResponse.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-[#B8BEC7] font-light leading-relaxed">
                      {activeResponse.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    {activeResponse.highlights.map((line, i) => (
                      <div
                        key={i}
                        className="p-4 rounded-[2px] bg-[#0B111A] border border-white/[0.12] space-y-2"
                      >
                        <span className="text-[10px] font-mono text-[#C7AD85]">0{i + 1}</span>
                        <p className="text-xs text-[#B8BEC7] font-light leading-relaxed">{line}</p>
                      </div>
                    ))}
                  </div>

                  {/* Destination Suggestions & Full Assistant Link */}
                  <div className="pt-5 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[#858D99] mr-1">
                        Suggested:
                      </span>
                      {activeResponse.destinations.map((dest) => (
                        <button
                          key={dest}
                          type="button"
                          onClick={() => onPickDestination?.(dest)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#0B111A] border border-white/[0.14] hover:border-[#C7AD85] text-[11px] text-[#B8BEC7] hover:text-white transition-colors cursor-pointer"
                        >
                          <MapPin className="w-3 h-3 text-[#C7AD85]" />
                          <span>{dest}</span>
                        </button>
                      ))}
                    </div>

                    <Link
                      to={activeResponse.to || '/ai-studio/assistant'}
                      className="inline-flex items-center gap-2 text-[10.5px] font-sans uppercase tracking-[0.22em] text-[#C7AD85] hover:text-white transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Open Full AI Assistant</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
