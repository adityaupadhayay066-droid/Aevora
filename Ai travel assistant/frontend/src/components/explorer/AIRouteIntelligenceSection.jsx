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
      className="bg-[#05080D] text-[#F1F3ED] py-16 sm:py-24 border-b border-white/[0.12]"
    >
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#C7AD85] block mb-2">
                Aveora Intelligence
              </span>
              <h2 className="font-atelier text-3xl sm:text-5xl text-white font-normal leading-tight">
                Travel smarter with{' '}
                <span className="italic text-[#C7AD85]">Aveora Intelligence.</span>
              </h2>
              <p className="mt-3 text-sm text-[#B8BEC7] font-light leading-relaxed">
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
                      ? 'bg-[#C7AD85] border-[#C7AD85] text-[#05080D] font-semibold'
                      : 'bg-[#0B111A] border-white/[0.14] text-[#B8BEC7] hover:border-[#C7AD85]/60'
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
              className="px-7 py-3.5 rounded-[2px] bg-[#C7AD85] hover:bg-[#D5BE9A] disabled:opacity-50 text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? 'Synthesizing...' : 'Generate AI Insights'}</span>
            </button>

            <div className="p-4 rounded-[2px] bg-[#0B111A] border border-white/[0.12] flex items-start gap-2.5 text-xs text-[#B8BEC7]">
              <AlertTriangle className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
              <span>
                <strong>Advisory Guidance:</strong> AI insights are distinct from verified provider data. Confirmed fares and live availability appear strictly in Journey Results above.
              </span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="p-7 sm:p-9 rounded-[2px] bg-[#0B111A] border border-white/[0.14] min-h-[280px] space-y-5">
              {error && <p className="text-xs font-mono text-red-300">{error}</p>}

              {mlSignal?.recommended_mode && (
                <div className="pb-4 border-b border-white/[0.1]">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] block">
                    Recommended Mode (FastAPI ML)
                  </span>
                  <p className="font-atelier text-2xl text-white mt-1">
                    {mlSignal.recommended_mode}
                  </p>
                  {mlSignal.reason && (
                    <p className="text-xs text-[#B8BEC7] mt-1">{mlSignal.reason}</p>
                  )}
                </div>
              )}

              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2.5 text-xs text-[#B8BEC7]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C7AD85]" />
                  <span>Evaluating route differences, transfers &amp; combinations...</span>
                </div>
              ) : summary ? (
                <div className="text-sm text-[#F1F3ED] leading-relaxed whitespace-pre-wrap font-light">
                  {summary}
                </div>
              ) : (
                <div className="py-10 text-center space-y-2.5">
                  <Clock className="w-6 h-6 text-[#C7AD85] mx-auto opacity-80" />
                  <h3 className="font-atelier text-2xl text-white">
                    Ready for Route Synthesis
                  </h3>
                  <p className="text-xs text-[#858D99] max-w-md mx-auto">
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
