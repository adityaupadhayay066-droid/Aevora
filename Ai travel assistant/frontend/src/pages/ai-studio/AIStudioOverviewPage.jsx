import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Send, MessageSquare, CalendarRange, Route, LineChart, BookOpen,
  Bot, Mic, Share2, Workflow, Activity, Sparkles, ArrowRight,
  Lock, Bookmark, Clock
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import {
  StudioSectionHeader,
  StudioLoadingSkeleton,
} from '../../features/ai-studio/components/StudioPrimitives';

const QUICK_TOOLS = [
  {
    name: 'AI Travel Assistant',
    desc: 'Grounded transit Q&A via /api/chatbot/message with zero-hallucination rail lookup.',
    to: '/ai-studio/assistant',
    icon: MessageSquare,
    auth: 'optionalAuth',
  },
  {
    name: 'AI Trip Planner',
    desc: 'Structured itinerary builder & AI copilot synthesis via /api/ai/copilot/query.',
    to: '/ai-studio/trip-planner',
    icon: CalendarRange,
    auth: 'auth',
  },
  {
    name: 'Route Intelligence',
    desc: 'Verified multimodal search (/api/travel) paired with 3D route arcs.',
    to: '/ai-studio/route-intelligence',
    icon: Route,
    auth: 'public',
  },
  {
    name: 'Predictive Intelligence',
    desc: 'Delay, crowd, occupancy & 7-day fare estimates from /api/ai neural models.',
    to: '/ai-studio/predictions',
    icon: LineChart,
    auth: 'auth',
  },
  {
    name: 'RAG Knowledge Explorer',
    desc: 'Semantic document retrieval against indexed travel guides (/api/rag/query).',
    to: '/ai-studio/knowledge',
    icon: BookOpen,
    auth: 'optionalAuth',
  },
  {
    name: 'AI Agent Center',
    desc: 'Execute 8-agent corridor & budget simulation (/api/agents/simulate).',
    to: '/ai-studio/agents',
    icon: Bot,
    auth: 'auth',
  },
  {
    name: 'Voice Studio',
    desc: 'English & Hindi voice command routing via /api/voice/respond.',
    to: '/ai-studio/voice',
    icon: Mic,
    auth: 'optionalAuth',
  },
  {
    name: 'Knowledge Graph',
    desc: 'Interactive node/edge network of stations, cities & routes (/api/graph/data).',
    to: '/ai-studio/knowledge-graph',
    icon: Share2,
    auth: 'auth',
  },
  {
    name: 'Automation Studio',
    desc: 'Admin-only n8n workflow telemetry and webhook test controls (/api/n8n).',
    to: '/ai-studio/automation',
    icon: Workflow,
    auth: 'admin',
  },
];

/**
 * AI Studio Overview (/ai-studio)
 */
export default function AIStudioOverviewPage() {
  const [promptInput, setPromptInput] = useState('');
  const [targetTool, setTargetTool] = useState('assistant');
  const [suggestedPrompts, setSuggestedPrompts] = useState([]);
  const [healthData, setHealthData] = useState(null);
  const [sourcesHealth, setSourcesHealth] = useState(null);
  const [recentTrips, setRecentTrips] = useState([]);
  const [loadingHealth, setLoadingHealth] = useState(true);

  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { savedResults, sessionHistory } = useStudioStorage();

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

  return (
    <div className="space-y-8">
      <StudioSectionHeader
        badge="Aveora AI Studio"
        title={`Welcome${user?.name ? `, ${user.name}` : ' to AI Studio'}`}
        subtitle="Unified dark-luxury workspace grounded strictly in verified Express 5, FastAPI, and MySQL intelligence services."
      />

      {/* Main Prompt Launcher */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[#111A14] border border-[#C4A77D]/30 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono uppercase tracking-wider text-[#C4A77D] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Prompt Launcher
          </span>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'assistant', label: 'Assistant' },
              { id: 'trip-planner', label: 'Trip Planner' },
              { id: 'knowledge', label: 'RAG Knowledge' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setTargetTool(mode.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                  targetTool === mode.id
                    ? 'bg-[#315B40] border-[#C4A77D]/50 text-[#F1F3ED]'
                    : 'bg-[#17221A] border-white/10 text-[#A6B1A7] hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleLaunchPrompt} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="Ask about train schedules, plan a multi-city itinerary, or query RAG knowledge..."
            aria-label="AI Studio prompt launcher"
            className="glass-input flex-1 h-12 px-4 text-sm"
          />
          <button
            type="submit"
            className="h-12 px-5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] text-xs sm:text-sm font-semibold text-[#F1F3ED] flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <span>Launch</span>
            <Send className="w-4 h-4 text-[#C4A77D]" />
          </button>
        </form>

        {/* Verified Suggested Prompts from /api/chatbot/questions */}
        {suggestedPrompts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[10.5px] font-mono text-[#A6B1A7]">Suggested:</span>
            {suggestedPrompts.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() =>
                  navigate(`/ai-studio/assistant?q=${encodeURIComponent(q.question)}`)
                }
                className="px-3 py-1 rounded-full bg-[#17221A] hover:bg-[#142219] border border-white/10 hover:border-[#C4A77D]/40 text-[11px] text-[#A6B1A7] hover:text-[#F1F3ED] transition-colors cursor-pointer"
              >
                {q.question}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Live Service Health & Capability Matrix */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#17221A] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[#91B39A] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#C4A77D]" />
              Verified Service Health
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                healthData?.status === 'ok'
                  ? 'bg-[#315B40]/40 text-[#91B39A]'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {healthData?.status === 'ok' ? 'Connected' : 'Unreachable'}
            </span>
          </div>

          {loadingHealth ? (
            <StudioLoadingSkeleton rows={1} />
          ) : (
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#A6B1A7]">Express API</span>
                <span className="font-mono text-[#F1F3ED]">
                  {healthData?.status === 'ok'
                    ? `Up (${Math.round(healthData.uptime || 0)}s)`
                    : 'Offline'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A6B1A7]">Directory Data</span>
                <span className="font-mono text-[#F1F3ED]">
                  {sourcesHealth?.counts
                    ? `${sourcesHealth.counts.stations} stns • ${sourcesHealth.counts.trains} trains`
                    : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A6B1A7]">Session Role</span>
                <span className="font-mono text-[#C4A77D]">
                  {isAdmin ? 'Administrator' : isAuthenticated ? 'Authenticated' : 'Guest'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-[#17221A] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[#91B39A] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#C4A77D]" />
              Recent Activity
            </span>
            <Link to="/ai-studio/history" className="text-[11px] font-mono text-[#C4A77D] hover:underline">
              View All
            </Link>
          </div>
          {recentTrips.length > 0 ? (
            <ul className="space-y-1.5 text-xs">
              {recentTrips.map((t) => (
                <li key={t.id} className="flex justify-between text-[#F1F3ED]">
                  <span className="truncate">{t.source} → {t.destination}</span>
                  <span className="font-mono text-[#A6B1A7] shrink-0">{t.travel_mode || 'Rail'}</span>
                </li>
              ))}
            </ul>
          ) : sessionHistory.length > 0 ? (
            <ul className="space-y-1.5 text-xs">
              {sessionHistory.slice(0, 3).map((h) => (
                <li key={h.id} className="truncate text-[#A6B1A7]">
                  • {h.prompt}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#A6B1A7]">
              No recent conversations or saved trips in this session yet.
            </p>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-[#17221A] border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-[#91B39A] flex items-center gap-1.5">
              <Bookmark className="w-4 h-4 text-[#C4A77D]" />
              Saved Results
            </span>
            <Link to="/ai-studio/saved" className="text-[11px] font-mono text-[#C4A77D] hover:underline">
              Manage ({savedResults.length})
            </Link>
          </div>
          {savedResults.length > 0 ? (
            <ul className="space-y-1.5 text-xs">
              {savedResults.slice(0, 3).map((s) => (
                <li key={s.id} className="truncate text-[#F1F3ED]">
                  • {s.title || s.content?.slice(0, 48)}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#A6B1A7]">
              Bookmark assistant replies, itineraries, or RAG findings for quick access.
            </p>
          )}
        </div>
      </section>

      {/* Capability-Gated Quick Tool Cards */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#F1F3ED]">
          Studio Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {QUICK_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const enabled = canUseTool(tool.auth);
            return (
              <Link
                key={tool.to}
                to={tool.to}
                className="p-5 rounded-2xl bg-[#17221A] hover:bg-[#142219] border border-white/10 hover:border-[#C4A77D]/45 transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-[#111A14] border border-white/10 flex items-center justify-center text-[#C4A77D]">
                      <Icon className="w-4 h-4" />
                    </div>
                    {enabled ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#315B40]/35 border border-[#315B40]/60 text-[10px] font-mono text-[#91B39A]">
                        Ready
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-[#111A14] border border-[#C4A77D]/30 text-[10px] font-mono text-[#C4A77D] flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        {tool.auth === 'admin' ? 'Admin' : 'Sign In'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#F1F3ED]">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-[#A6B1A7] leading-relaxed">
                    {tool.desc}
                  </p>
                </div>

                <div className="flex items-center gap-1 text-xs font-medium text-[#C4A77D] group-hover:translate-x-0.5 transition-transform">
                  <span>Open Module</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
