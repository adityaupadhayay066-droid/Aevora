import React from 'react';
import { AlertTriangle, Clock, Loader2, Sparkles } from 'lucide-react';
import Container from '../ui/Container';

const PREFERENCES = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'cheapest', label: 'Lowest Cost' },
  { id: 'fastest', label: 'Shortest Time' },
  { id: 'comfort', label: 'Fewest Transfers' },
];

/**
 * 07 / Aveora AI Route Intelligence (#14231C Deep Forest Green)
 */
export default function AIRouteIntelligenceSection({
  preference,
  setPreference,
  loading,
  error,
  summary,
  mlSignal,
  onGenerate,
}) {
  return (
    <section
      id="ai-intelligence"
      className="bg-[#14231C] text-[#F1EBDD] py-16 sm:py-24 border-b border-[rgba(220,215,195,0.15)]"
    >
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#BDA77E] block mb-2">
                Aveora Intelligence
              </span>
              <h2 className="font-atelier text-3xl sm:text-5xl text-[#F1EBDD] font-normal leading-tight">
                Travel smarter with{' '}
                <span className="italic text-[#BDA77E]">Aveora Intelligence.</span>
              </h2>
              <p className="mt-3 text-sm text-[#D8C9AB] font-light leading-relaxed">
                Compare cost and duration trade-offs, understand transfers, and receive practical multimodal insights powered by FastAPI and Gemini.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {PREFERENCES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreference?.(p.id)}
                  className={`px-3.5 py-2 rounded-[2px] border text-[10.5px] font-mono uppercase tracking-[0.14em] cursor-pointer transition-colors ${
                    preference === p.id
                      ? 'bg-[#BDA77E] border-[#BDA77E] text-[#0C1712] font-semibold'
                      : 'bg-[#0C1712] border-[rgba(220,215,195,0.18)] text-[#D8C9AB] hover:border-[#BDA77E]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onGenerate?.(preference)}
              disabled={loading}
              className="px-7 py-3.5 rounded-[2px] bg-[#BDA77E] hover:bg-[#D8C9AB] disabled:opacity-50 text-[#0C1712] text-[11px] font-semibold uppercase tracking-[0.2em] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Synthesizing...' : 'Generate AI Insights'}</span>
            </button>

            <div className="p-4 rounded-[2px] bg-[#0C1712] border border-[rgba(220,215,195,0.15)] flex items-start gap-2.5 text-xs text-[#D8C9AB]">
              <AlertTriangle className="w-4 h-4 text-[#BDA77E] shrink-0 mt-0.5" />
              <span>
                <strong>Advisory Guidance:</strong> AI insights are distinct from verified provider data. Confirmed fares and live availability appear strictly in Journey Results above.
              </span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="p-7 sm:p-9 rounded-[2px] bg-[#0C1712] border border-[rgba(220,215,195,0.18)] min-h-[280px] space-y-5">
              {error && <p className="text-xs font-mono text-red-300">{error}</p>}

              {mlSignal?.recommended_mode && (
                <div className="pb-4 border-b border-[rgba(220,215,195,0.12)]">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#BDA77E] block">
                    Recommended Mode (FastAPI ML)
                  </span>
                  <p className="font-atelier text-2xl text-[#F1EBDD] mt-1">
                    {mlSignal.recommended_mode}
                  </p>
                  {mlSignal.reason && (
                    <p className="text-xs text-[#D8C9AB] mt-1">{mlSignal.reason}</p>
                  )}
                </div>
              )}

              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2.5 text-xs text-[#D8C9AB]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#BDA77E]" />
                  <span>Evaluating route differences, transfers &amp; combinations...</span>
                </div>
              ) : summary ? (
                <div className="text-sm text-[#F1EBDD] leading-relaxed whitespace-pre-wrap font-light">
                  {summary}
                </div>
              ) : (
                <div className="py-10 text-center space-y-2.5">
                  <Clock className="w-6 h-6 text-[#BDA77E] mx-auto opacity-80" />
                  <h3 className="font-atelier text-2xl text-[#F1EBDD]">
                    Ready for Route Synthesis
                  </h3>
                  <p className="text-xs text-[#899889] max-w-md mx-auto">
                    Search any corridor above and click &ldquo;Generate AI Insights&rdquo; to compare cost, duration, and transfer options.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
