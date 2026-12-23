import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { aiApi } from '../../services/api';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useAuth } from '../../context/AuthContext';
import { formatDuration } from '../../data/routeExplorerData';

const PREFERENCE_MODES = [
  { id: 'balanced', label: 'Balanced (Time + Cost)' },
  { id: 'cheapest', label: 'Lowest Cost' },
  { id: 'fastest', label: 'Shortest Time' },
  { id: 'comfort', label: 'Fewest Transfers' },
];

/**
 * AI Route Intelligence Modal:
 * Connects to Aveora's FastAPI/Express recommender + Gemini synthesis to explain
 * differences across searched routes, transfers, and practical transport combinations.
 * Clearly distinguishes AI advisory guidance from verified provider fares/availability.
 */
export default function RouteIntelligenceModal({
  isOpen,
  onClose,
  originQuery,
  destinationQuery,
  departureDate,
  routes = [],
}) {
  const { isAuthenticated } = useAuth();
  const [preference, setPreference] = useState('balanced');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysisText, setAnalysisText] = useState('');
  const [mlRecommendation, setMlRecommendation] = useState(null);

  const runIntelligence = async (pref = preference) => {
    if (!originQuery || !destinationQuery) {
      setError('Search for an origin and destination route first to run AI Route Intelligence.');
      return;
    }

    setLoading(true);
    setError('');
    setAnalysisText('');
    setMlRecommendation(null);

    const routeDigest = routes.slice(0, 6).map((r) => ({
      provider: r.provider,
      mode: r.mode,
      duration: formatDuration(r.totalDurationMin),
      fareInr: r.estimatedCostInr,
      transfers: r.transfersCount ?? Math.max(0, r.legs.length - 1),
      dep: r.departureTime,
      arr: r.arrivalTime,
    }));

    const prompt = [
      `Analyze travel options from ${originQuery} to ${destinationQuery} on ${departureDate || 'upcoming date'} for preference "${pref}".`,
      routeDigest.length > 0
        ? `Verified backend routes found: ${JSON.stringify(routeDigest)}.`
        : 'No direct verified schedules were returned for this query.',
      'Explain: 1) Key differences in travel time, cost, and transfers; 2) Best transport option for this preference; 3) Practical multimodal combinations or transfer tips. Do NOT invent ticket prices or live seat availability.',
    ].join('\n');

    try {
      const calls = [aiStudioApi.sendChatMessage(prompt)];
      if (isAuthenticated) {
        calls.push(
          aiApi.recommendRoute({
            source: originQuery,
            destination: destinationQuery,
            preference: pref,
          })
        );
      }

      const [chatRes, recRes] = await Promise.allSettled(calls);

      if (chatRes.status === 'fulfilled') {
        const txt = chatRes.value?.response || chatRes.value?.reply || '';
        setAnalysisText(txt);
      }
      if (recRes && recRes.status === 'fulfilled') {
        setMlRecommendation(recRes.value?.data || null);
      }
      if (chatRes.status === 'rejected' && (!recRes || recRes.status === 'rejected')) {
        setError('Unable to reach Aveora AI services. Verify backend & AI services are running.');
      }
    } catch {
      setError('Unable to generate AI route intelligence right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && originQuery && destinationQuery) {
      runIntelligence(preference);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Aveora AI Route Intelligence"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-2xl max-h-[86dvh] rounded-[4px] bg-[#0B120E] border border-[#C4A77D]/30 shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden font-atelier-sans">
        <div className="px-5 py-4 bg-[#080C0A] border-b border-[#C4A77D]/18 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#C4A77D]" />
            <div>
              <h2 className="font-atelier text-2xl font-normal text-[#F1F3ED]">
                AI Route Intelligence
              </h2>
              <p className="text-[11px] font-mono text-[#8E9B90]">
                {originQuery && destinationQuery
                  ? `${originQuery} → ${destinationQuery}`
                  : 'Select a corridor to analyze'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Route Intelligence"
            className="p-2 rounded-[2px] border border-[#C4A77D]/20 text-[#8E9B90] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto aveora-scroll space-y-4">
          {/* Advisory Notice */}
          <div className="p-3 rounded-[2px] bg-[#142019] border border-[#C4A77D]/30 flex items-start gap-2.5 text-[11px] text-[#D4DDD6]">
            <AlertTriangle className="w-4 h-4 text-[#C4A77D] shrink-0 mt-0.5" />
            <span>
              <strong>AI Advisory Only:</strong> Recommendations explain trade-offs, transfers, and
              combinations. Live availability and verified fares come strictly from provider schedules in Route Results.
            </span>
          </div>

          {/* Preference Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {PREFERENCE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPreference(m.id);
                    runIntelligence(m.id);
                  }}
                  className={`px-3 py-1.5 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    preference === m.id
                      ? 'bg-[#C4A77D] border-[#C4A77D] text-[#080C0A] font-semibold'
                      : 'bg-[#080C0A] border-[#C4A77D]/20 text-[#8E9B90] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => runIntelligence(preference)}
              disabled={loading}
              className="px-3 py-1.5 rounded-[2px] border border-[#C4A77D]/25 text-[10.5px] font-mono text-[#C4A77D] hover:bg-[#142219] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-[2px] bg-red-950/35 border border-red-500/35 text-xs text-red-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2.5 text-xs text-[#8E9B90]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C4A77D]" />
              <span>Synthesizing route differences &amp; transfer advice via Aveora AI...</span>
            </div>
          ) : (
            <div className="space-y-4">
              {mlRecommendation?.recommended_mode && (
                <div className="p-4 rounded-[2px] bg-[#080C0A] border border-[#C4A77D]/22 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#C4A77D]">
                    ML Recommender Signal
                  </span>
                  <p className="text-sm text-[#F1F3ED] font-medium">
                    Suggested Mode: {mlRecommendation.recommended_mode}
                  </p>
                  {mlRecommendation.reason && (
                    <p className="text-xs text-[#8E9B90]">{mlRecommendation.reason}</p>
                  )}
                </div>
              )}

              {analysisText && (
                <div className="p-4 rounded-[2px] bg-[#080C0A] border border-white/10 text-xs sm:text-[13px] text-[#E5EAE6] leading-relaxed whitespace-pre-wrap">
                  {analysisText}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
