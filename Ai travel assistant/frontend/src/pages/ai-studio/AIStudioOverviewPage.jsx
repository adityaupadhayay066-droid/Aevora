import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioLoadingSkeleton,
  AtelierStatusDot,
} from '../../features/ai-studio/components/StudioPrimitives';

const ATELIER_MODULES = [
  {
    numeral: 'I',
    name: 'Concierge Assistant',
    desc: 'Grounded transit dialogue via /api/chatbot/message with zero-hallucination rail timetable lookups.',
    to: '/ai-studio/assistant',
    auth: 'optionalAuth',
  },
  {
    numeral: 'II',
    name: 'Itinerary Atelier',
    desc: 'Structured multi-day trip composition powered by /api/ai/copilot/query and culinary guidance.',
    to: '/ai-studio/trip-planner',
    auth: 'auth',
  },
  {
    numeral: 'III',
    name: 'Route Intelligence',
    desc: 'Authoritative multimodal search (/api/travel) paired with 3D spatial arc cartography.',
    to: '/ai-studio/route-intelligence',
    auth: 'public',
  },
  {
    numeral: 'IV',
    name: 'Predictive Intelligence',
    desc: 'Delay, station density, coach occupancy, and 7-day fare estimates from /api/ai neural models.',
    to: '/ai-studio/predictions',
    auth: 'auth',
  },
  {
    numeral: 'V',
    name: 'Archive RAG Explorer',
    desc: 'Semantic retrieval against indexed travel dossiers via /api/rag/query with similarity scores.',
    to: '/ai-studio/knowledge',
    auth: 'optionalAuth',
  },
  {
    numeral: 'VI',
    name: 'Autonomous Agents',
    desc: 'Eight-agent corridor, safety, carbon, and budget simulation (/api/agents/simulate).',
    to: '/ai-studio/agents',
    auth: 'auth',
  },
  {
    numeral: 'VII',
    name: 'Voice Salon',
    desc: 'English and Hindi spoken intent routing via /api/voice/respond with text command fallback.',
    to: '/ai-studio/voice',
    auth: 'optionalAuth',
  },
  {
    numeral: 'VIII',
    name: 'Knowledge Graph',
    desc: 'Interactive three-dimensional network of cities, stations, and bookings (/api/graph/data).',
    to: '/ai-studio/knowledge-graph',
    auth: 'auth',
  },
  {
    numeral: 'IX',
    name: 'Automation Studio',
    desc: 'Administrator-only n8n workflow diagnostics and webhook testing (/api/n8n).',
    to: '/ai-studio/automation',
    auth: 'admin',
  },
];

const LAUNCHER_MODES = [
  { id: 'assistant', label: 'Concierge', placeholder: 'Inquire regarding train #12801, verified corridors, or travel etiquette...' },
  { id: 'trip-planner', label: 'Itinerary', placeholder: 'Specify a destination to compose an itinerary draft (e.g., Shimla, Jaipur)...' },
  { id: 'knowledge', label: 'Archive RAG', placeholder: 'Search indexed travel guides and curated knowledge excerpts...' },
];

/**
 * Aveora Atelier Overview (/ai-studio)
 */
export default function AIStudioOverviewPage() {
  const [promptInput, setPromptInput] = useState('');
  const [targetTool, setTargetTool] = useState('assistant');
  const [suggestedPrompts, setSuggestedPrompts] = useState([]);
  const [healthData, setHealthData] = useState(null);
  const [sourcesHealth, setSourcesHealth] = useState(null);
  const [recentTrips, setRecentTrips] = useState([]);
  const [loadingHealth, setLoadingHealth] = useState(true);

  const pageRef = useRef(null);
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { savedResults, sessionHistory } = useStudioStorage();

  useAtelierReveal(pageRef, []);

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.admin_role === 'super_admin')
  );

  useEffect(() => {
    let cancelled = false;

    const loadOverviewData = async () => {
      setLoadingHealth(true);
      const [hRes, sRes, qRes] = await Promise.allSettled([
        aiStudioApi.getHealth(),
        aiStudioApi.getSourcesHealth(),
        aiStudioApi.getCommonQuestions(),
      ]);

      if (cancelled) return;

      setHealthData(hRes.status === 'fulfilled' ? hRes.value : { status: 'unreachable' });
      setSourcesHealth(sRes.status === 'fulfilled' ? sRes.value : null);
      if (qRes.status === 'fulfilled' && Array.isArray(qRes.value)) {
        setSuggestedPrompts(qRes.value);
      }

      if (isAuthenticated) {
        try {
          const trips = await aiStudioApi.getTravelHistory();
          if (!cancelled && Array.isArray(trips)) {
            setRecentTrips(trips.slice(0, 4));
          }
        } catch {
          // Ignore if unavailable
        }
      }

      setLoadingHealth(false);
    };

    loadOverviewData();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleLaunchPrompt = (e) => {
    e.preventDefault();
    const q = promptInput.trim();
    if (!q) return;
    const dest =
      targetTool === 'trip-planner'
        ? `/ai-studio/trip-planner?q=${encodeURIComponent(q)}`
        : targetTool === 'knowledge'
        ? `/ai-studio/knowledge?q=${encodeURIComponent(q)}`
        : `/ai-studio/assistant?q=${encodeURIComponent(q)}`;
    navigate(dest);
  };

  const canUseTool = (auth) => {
    if (auth === 'auth' && !isAuthenticated) return false;
    if (auth === 'admin' && !isAdmin) return false;
    return true;
  };

  const activeModeObj = LAUNCHER_MODES.find((m) => m.id === targetTool) || LAUNCHER_MODES[0];
  const activeModeIndex = LAUNCHER_MODES.findIndex((m) => m.id === targetTool);

  return (
    <div ref={pageRef} className="space-y-12">
      <StudioSectionHeader
        indexLabel="01 / Overview"
        title={
          <>
            Aveora <span className="italic text-[#C4A77D]">Atelier</span>
          </>
        }
        subtitle={`Private travel intelligence${user?.name ? ` prepared for ${user.name}` : ''}. Grounded exclusively in verified Express 5, FastAPI, and MySQL telemetry.`}
        actions={
          <div className="flex flex-wrap items-center gap-4 text-[10px] font-mono tabular-nums uppercase tracking-[0.2em] text-[#8E9B90]">
            <AtelierStatusDot
              tone={healthData?.status === 'ok' ? 'live' : 'offline'}
              label={healthData?.status === 'ok' ? 'Express Online' : 'Express Offline'}
            />
            <span className="text-[#C4A77D]/40">|</span>
            <span>
              {isAdmin ? 'Admin Tier' : isAuthenticated ? 'Patron Session' : 'Guest Session'}
            </span>
          </div>
        }
      />

      {/* Bespoke Concierge Desk Prompt Strip */}
      <section data-atelier-row className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="atelier-kicker text-[#C4A77D]">Concierge Desk</span>

          {/* Sliding Brass Mode Selector */}
          <div className="relative inline-grid grid-cols-3 border-b atelier-hairline">
            {LAUNCHER_MODES.map((mode) => {
              const active = targetTool === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTargetTool(mode.id)}
                  className={`px-4 py-2 text-[10px] uppercase tracking-[0.22em] transition-colors cursor-pointer ${
                    active ? 'text-[#F1F3ED]' : 'text-[#8E9B90] hover:text-[#F1F3ED]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
            <span
              className="absolute bottom-0 left-0 h-[1px] bg-[#C4A77D] transition-transform duration-300 ease-out"
              style={{
                width: '33.3333%',
                transform: `translateX(${activeModeIndex * 100}%)`,
              }}
              aria-hidden="true"
            />
          </div>
        </div>

        <form
          onSubmit={handleLaunchPrompt}
          className="flex flex-col sm:flex-row items-stretch border-b border-[#C4A77D]/30 focus-within:border-[#C4A77D] transition-colors bg-[#111A14]/65"
        >
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={activeModeObj.placeholder}
            aria-label="Atelier concierge inquiry"
            className="flex-1 bg-transparent px-4 py-4 text-sm text-[#F1F3ED] placeholder-[#8E9B90] focus:outline-none"
          />
          <button
            type="submit"
            className="atelier-btn-ivory px-7 py-3.5 sm:my-1.5 sm:mr-1.5 inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <span>Inquire</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Curated Editorial Prompt Suggestions */}
        {suggestedPrompts.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
            <span className="atelier-kicker">Curated Inquiries</span>
            {suggestedPrompts.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() =>
                  navigate(`/ai-studio/assistant?q=${encodeURIComponent(q.question)}`)
                }
                className="atelier-underline text-xs text-[#8E9B90] hover:text-[#F1F3ED] py-0.5 transition-colors cursor-pointer"
              >
                {q.question}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3-Column Architectural Telemetry Strip */}
      <section
        data-atelier-row
        className="grid grid-cols-1 lg:grid-cols-3 border-y atelier-hairline divide-y lg:divide-y-0 lg:divide-x divide-[#C4A77D]/16"
      >
        {/* Col 1: System Telemetry */}
        <div className="py-6 lg:pr-8 space-y-4">
          <div className="flex items-center justify-between">
            <span className="atelier-kicker">System Telemetry</span>
            <AtelierStatusDot
              tone={healthData?.status === 'ok' ? 'live' : 'offline'}
              label={healthData?.status === 'ok' ? 'Nominal' : 'Offline'}
            />
          </div>

          {loadingHealth ? (
            <StudioLoadingSkeleton rows={1} />
          ) : (
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#8E9B90]">Express Engine</dt>
                <dd className="font-mono tabular-nums text-[#F1F3ED]">
                  {healthData?.status === 'ok'
                    ? `Active • ${Math.round(healthData.uptime || 0)}s`
                    : 'Unreachable'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#8E9B90]">Timetable Registry</dt>
                <dd className="font-mono tabular-nums text-[#F1F3ED]">
                  {sourcesHealth?.counts
                    ? `${sourcesHealth.counts.stations} stns / ${sourcesHealth.counts.trains} trains`
                    : 'Unavailable'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#8E9B90]">Authorization</dt>
                <dd className="font-mono text-[#C4A77D]">
                  {isAdmin ? 'Administrator' : isAuthenticated ? 'Authenticated' : 'Guest'}
                </dd>
              </div>
            </dl>
          )}
        </div>

        {/* Col 2: Recent Inquiries */}
        <div className="py-6 lg:px-8 space-y-4">
          <div className="flex items-center justify-between">
            <span className="atelier-kicker">Recent Inquiries</span>
            <Link
              to="/ai-studio/history"
              className="atelier-underline text-[10px] uppercase tracking-[0.2em] text-[#C4A77D]"
            >
              Archive
            </Link>
          </div>

          {recentTrips.length > 0 ? (
            <ul className="space-y-2 text-xs">
              {recentTrips.map((t) => (
                <li key={t.id} className="flex justify-between gap-2 text-[#F1F3ED]">
                  <span className="truncate">{t.source} → {t.destination}</span>
                  <span className="font-mono text-[#8E9B90] shrink-0">{t.travel_mode || 'Rail'}</span>
                </li>
              ))}
            </ul>
          ) : sessionHistory.length > 0 ? (
            <ul className="space-y-2 text-xs">
              {sessionHistory.slice(0, 3).map((h) => (
                <li key={h.id} className="truncate text-[#8E9B90]">
                  — {h.prompt}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#8E9B90] leading-relaxed">
              No recent inquiries recorded during this session.
            </p>
          )}
        </div>

        {/* Col 3: Saved Dossiers */}
        <div className="py-6 lg:pl-8 space-y-4">
          <div className="flex items-center justify-between">
            <span className="atelier-kicker">Saved Dossiers</span>
            <Link
              to="/ai-studio/saved"
              className="atelier-underline text-[10px] uppercase tracking-[0.2em] text-[#C4A77D]"
            >
              Index ({savedResults.length})
            </Link>
          </div>

          {savedResults.length > 0 ? (
            <ul className="space-y-2 text-xs">
              {savedResults.slice(0, 3).map((s) => (
                <li key={s.id} className="truncate text-[#F1F3ED]">
                  — {s.title || s.content?.slice(0, 48)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#8E9B90] leading-relaxed">
              Bookmark concierge notes, itineraries, or RAG findings to build your dossier.
            </p>
          )}
        </div>
      </section>

      {/* Curated Atelier Modules Grid */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between" data-atelier-heading>
          <span className="atelier-kicker text-[#C4A77D]">Atelier Modules</span>
          <span className="text-[10px] font-mono tabular-nums text-[#8E9B90]">
            09 Disciplines
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {ATELIER_MODULES.map((mod) => {
            const enabled = canUseTool(mod.auth);
            return (
              <Link
                key={mod.to}
                to={mod.to}
                data-atelier-row
                className="atelier-card p-6 flex flex-col justify-between gap-6 group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-atelier italic text-sm text-[#C4A77D]">
                      {mod.numeral}.
                    </span>
                    {enabled ? (
                      <AtelierStatusDot tone="live" label="Available" />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#8E9B90]">
                        <Lock className="w-3 h-3" />
                        <span>{mod.auth === 'admin' ? 'Admin' : 'Sign In'}</span>
                      </span>
                    )}
                  </div>

                  <h3 className="font-atelier text-2xl font-light text-[#F1F3ED] tracking-[-0.01em]">
                    {mod.name}
                  </h3>
                  <p className="text-xs text-[#8E9B90] leading-relaxed">
                    {mod.desc}
                  </p>
                </div>

                <div className="pt-3 border-t atelier-hairline flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
                  <span>Enter Discipline</span>
                  <ArrowRight className="w-3.5 h-3.5 atelier-arrow" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
