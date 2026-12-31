import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Clock,
  Compass,
  Leaf,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Train,
  Wallet,
  Zap,
} from 'lucide-react';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { rankRoutesWithAIAdvisor } from '../../data/destinationBookingMeta';
import { formatDuration, TRANSPORT_MODES } from '../../data/routeExplorerData';

function cleanCity(raw) {
  return String(raw || '').replace(/\([^)]*\)/g, '').trim() || 'your origin';
}

export default function DestinationAIRouteAdvisor({
  destination,
  meta,
  originQuery,
  routes = [],
  isLoadingRoutes = false,
  onSelectRoute,
  onBookRoute,
}) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    setMessages([]);
    setQuestion('');
    setIsAsking(false);
  }, [destination?.id]);

  const originLabel = cleanCity(originQuery || meta?.defaultOrigin);
  const advisor = useMemo(() => rankRoutesWithAIAdvisor(routes, meta), [routes, meta]);

  const presetPrompts = useMemo(
    () => [
      `Best route and transport from ${originLabel} to ${destination.name}?`,
      `Fastest vs cheapest way to reach ${destination.name}`,
      `How should I handle the last-mile transfer and hostel stay?`,
    ],
    [originLabel, destination.name]
  );

  const buildGroundedFallbackReply = (queryText) => {
    const q = queryText.toLowerCase();
    const top = advisor.bestOverall;
    const fast = advisor.fastest;
    const cheap = advisor.cheapest;

    const routeLines = [
      top
        ? `• Recommended: ${top.provider || top.name}${top.serviceNumber && top.serviceNumber !== 'SVC' ? ` (#${top.serviceNumber})` : ''} — ${top.name} (${top.departureTime || '—'} → ${top.arrivalTime || '—'}, ${formatDuration(top.totalDurationMin)}, ₹${Number(
            top.estimatedCostInr || 0
          ).toLocaleString('en-IN')}, ${top.availability || 'Schedule Verified'})`
        : null,
      fast && fast.id !== top?.id
        ? `• Fastest: ${fast.provider || fast.name}${fast.serviceNumber && fast.serviceNumber !== 'SVC' ? ` (#${fast.serviceNumber})` : ''} (${formatDuration(fast.totalDurationMin)}, ₹${Number(
            fast.estimatedCostInr || 0
          ).toLocaleString('en-IN')}, ${fast.availability || 'Schedule Verified'})`
        : null,
      cheap && cheap.id !== top?.id
        ? `• Lowest Fare: ${cheap.provider || cheap.name}${cheap.serviceNumber && cheap.serviceNumber !== 'SVC' ? ` (#${cheap.serviceNumber})` : ''} (₹${Number(cheap.estimatedCostInr || 0).toLocaleString(
            'en-IN'
          )}, ${formatDuration(cheap.totalDurationMin)}, ${cheap.availability || 'Schedule Verified'})`
        : null,
    ].filter(Boolean);

    if (q.includes('hostel') || q.includes('last-mile') || q.includes('transfer')) {
      const localNote = destination.local_transport || meta.lastMileNote;
      return `Local Transit (DB): ${localNote}\n\nAfter reserving your journey seat above, use Step 03 (Accommodation) to compare verified hotels and hostels.`;
    }

    if (!routeLines.length) {
      return `No verified direct or connecting routes were returned from ${originLabel} to ${destination.name} in the current schedule database.\n\n• Gateway Station: ${
        destination.gatewayStation
          ? `${destination.gatewayStation.station_name} (${destination.gatewayStation.station_code})`
          : destination.transitGateway || 'Check regional railhead'
      }\n• Local Transport: ${destination.local_transport || meta.lastMileNote}\n\nNote: Live airline GDS/bus inventory requires external carrier APIs when not present in verified schedules.`;
    }

    return `Verified corridor analysis from ${originLabel} (ranked strictly from live search results):\n${routeLines.join('\n')}\n\nEco Insight: ${meta.ecoNote}`;
  };

  const handleAsk = async (rawText) => {
    const clean = String(rawText || '').trim();
    if (!clean || isAsking) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setIsAsking(true);

    try {
      const verifiedContext = advisor.bestOverall
        ? `Verified top route: ${advisor.bestOverall.provider || advisor.bestOverall.name} (#${advisor.bestOverall.serviceNumber || 'SVC'}), ₹${Number(advisor.bestOverall.estimatedCostInr || 0).toLocaleString('en-IN')}, ${formatDuration(advisor.bestOverall.totalDurationMin)}.`
        : 'No verified schedules returned for this corridor yet.';
      const contextualPrompt = `User on destination "${destination.name}" (${destination.region}), traveling from ${originLabel} via ${meta.stationQuery}. ${verifiedContext} Do NOT invent train numbers or prices not in verified records. Question: ${clean}`;
      const res = await aiStudioApi.sendChatMessage(contextualPrompt);
      const replyText = res?.response?.trim();

      const textToShow =
        replyText && replyText.length > 20
          ? `${replyText}\n\nVerified Corridor Summary: ${
              advisor.bestOverall
                ? `${advisor.bestOverall.provider || advisor.bestOverall.name}${advisor.bestOverall.serviceNumber && advisor.bestOverall.serviceNumber !== 'SVC' ? ` (#${advisor.bestOverall.serviceNumber})` : ''} — ${advisor.bestOverall.name} (~${formatDuration(
                    advisor.bestOverall.totalDurationMin
                  )}, ₹${Number(advisor.bestOverall.estimatedCostInr || 0).toLocaleString('en-IN')}, ${advisor.bestOverall.availability || 'Schedule Verified'})`
                : 'No verified schedules matched in the database for this corridor.'
            }`
          : buildGroundedFallbackReply(clean);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          source: replyText ? 'Aveora AI Transit Advisor' : 'Verified Route Synthesis',
          text: textToShow,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          source: 'Verified Corridor Intelligence',
          text: buildGroundedFallbackReply(clean),
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  const quickPicks = [
    {
      key: 'recommended',
      label: 'AI Recommended',
      icon: Sparkles,
      route: advisor.bestOverall,
      tone: 'text-[#C8AD80]',
    },
    {
      key: 'fastest',
      label: 'Fastest Transit',
      icon: Zap,
      route: advisor.fastest,
      tone: 'text-[#E8D5B0]',
    },
    {
      key: 'cheapest',
      label: 'Lowest Fare',
      icon: Wallet,
      route: advisor.cheapest,
      tone: 'text-[#91B39A]',
    },
    {
      key: 'eco',
      label: 'Eco-Optimal Rail',
      icon: Leaf,
      route: advisor.lowestCarbon,
      tone: 'text-[#91B39A]',
    },
  ].filter((p) => Boolean(p.route));

  return (
    <div
      id="ai-route-advisor"
      className="rounded-xl bg-[#080E0B] border border-[rgba(200,173,128,0.25)] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[rgba(200,173,128,0.16)]">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#142019] border border-[#C8AD80]/40 flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4 text-[#C8AD80]" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C8AD80] block">
              AI Route &amp; Transport Concierge
            </span>
            <h3 className="font-atelier text-xl sm:text-2xl text-[#F3F1E9] font-normal">
              Best Transport to <span className="italic text-[#C8AD80]">{destination.name}</span>
            </h3>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#142019] border border-[#C8AD80]/30 text-[10.5px] font-mono text-[#C8AD80]">
          <Train className="w-3.5 h-3.5" />
          <span>
            {advisor.bestOverall
              ? `${advisor.bestOverall.provider || advisor.bestOverall.name}${
                  advisor.bestOverall.serviceNumber && advisor.bestOverall.serviceNumber !== 'SVC'
                    ? ` (#${advisor.bestOverall.serviceNumber})`
                    : ''
                }`
              : 'Verified Route Concierge'}
          </span>
        </span>
      </div>

      {/* Primary AI Verdict */}
      <div className="p-4 rounded-lg bg-[#101A14] border border-[rgba(200,173,128,0.18)] space-y-3">
        {isLoadingRoutes ? (
          <div className="flex items-center gap-2 text-xs font-mono text-[#C8AD80]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Evaluating verified database routes from {originLabel}...</span>
          </div>
        ) : (
          <>
            <p className="text-xs sm:text-[13px] text-[#F3F1E9] leading-relaxed">
              {advisor.rationale}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-[#A4ADA4]">
              <div className="flex items-start gap-2">
                <Compass className="w-3.5 h-3.5 text-[#C8AD80] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#F3F1E9] font-medium">Local Transit:</strong>{' '}
                  {destination.local_transport || meta.lastMileNote}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#91B39A] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#F3F1E9] font-medium">Gateway:</strong>{' '}
                  {destination.gatewayStation
                    ? `${destination.gatewayStation.station_name} (${destination.gatewayStation.station_code})`
                    : destination.transitGateway || meta.stationQuery}
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Honest Empty State when no verified backend route exists */}
      {!isLoadingRoutes && quickPicks.length === 0 && (
        <div className="p-4 rounded-lg bg-[#101A14] border border-white/[0.08] flex items-start gap-3 text-xs text-[#A4ADA4]">
          <AlertCircle className="w-4 h-4 text-[#C8AD80] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[#F3F1E9] font-medium">
              No verified direct or connecting routes found from {originLabel} to {destination.name}
            </p>
            <p className="leading-relaxed">
              The MySQL schedule &amp; multi-modal registry currently has no matching corridor for this origin-destination pair. Try another railhead above, or note that live airline/roadway availability requires external carrier APIs.
            </p>
          </div>
        </div>
      )}

      {/* 4 Ranked AI Route Cards */}
      {quickPicks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {quickPicks.map((pick) => {
            const Icon = pick.icon;
            const r = pick.route;
            const firstMode = TRANSPORT_MODES[r.legs?.[0]?.mode] || TRANSPORT_MODES.rail;
            return (
              <div
                key={pick.key}
                className="p-3.5 rounded-lg bg-[#101A14] border border-[rgba(200,173,128,0.16)] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.14em] ${pick.tone}`}>
                      <Icon className="w-3 h-3" />
                      {pick.label}
                    </span>
                    <span className="text-[10px] font-mono text-[#809587]">
                      {firstMode.label}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#F3F1E9] line-clamp-1">
                    {r.provider || r.legs?.[0]?.carrier || r.name}
                    {r.serviceNumber && r.serviceNumber !== 'SVC' ? (
                      <span className="ml-1.5 text-[10.5px] font-mono text-[#C8AD80]">
                        #{r.serviceNumber}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-[#A4ADA4] line-clamp-1">{r.name}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#A4ADA4]">
                    {(r.departureTime && r.departureTime !== '—') && (
                      <span className="text-[#F3F1E9]">
                        {r.departureTime} &rarr; {r.arrivalTime || '—'}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#C8AD80]" />
                      {formatDuration(r.totalDurationMin)}
                    </span>
                    <span className="text-[#C8AD80] font-semibold">
                      ₹{Number(r.estimatedCostInr || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-[#809587]">
                    <span className="truncate">{r.availability || 'Schedule Verified'}</span>
                    <span className="truncate text-[#C8AD80]/80">{r.fareSource || 'Verified Schedule'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectRoute?.(r.id)}
                    className="flex-1 py-1.5 rounded border border-white/[0.14] text-[10px] font-mono uppercase tracking-[0.12em] text-[#F3F1E9] hover:border-[#C8AD80] cursor-pointer"
                  >
                    Compare
                  </button>
                  <button
                    type="button"
                    onClick={() => onBookRoute?.(r)}
                    className="flex-1 py-1.5 rounded bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[10px] font-mono font-semibold uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>Book</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive AI Route Assistant Chat */}
      <div className="space-y-3 pt-1">
        {messages.length > 0 && (
          <div className="space-y-2.5 max-h-60 overflow-y-auto aveora-scroll pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'ml-8 bg-[#C8AD80]/15 border border-[#C8AD80]/35 text-white'
                    : 'mr-4 bg-[#101A14] border border-white/[0.1] text-[#F3F1E9]'
                }`}
              >
                {m.source && (
                  <span className="block text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#C8AD80] mb-1">
                    {m.source}
                  </span>
                )}
                {m.text}
              </div>
            ))}
            {isAsking && (
              <div className="p-2.5 rounded-lg bg-[#101A14] border border-white/[0.1] text-xs text-[#A4ADA4] inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C8AD80]" />
                <span>Analyzing routes &amp; schedules...</span>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {presetPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handleAsk(p)}
              disabled={isAsking}
              className="px-2.5 py-1 rounded-full bg-[#101A14] hover:border-[#C8AD80]/60 border border-white/[0.12] text-[10.5px] text-[#A4ADA4] hover:text-white transition-colors cursor-pointer text-left"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask AI Assistant about best route, train vs flight, or hostels in ${destination.name}...`}
            aria-label="Ask AI route and transport advisor"
            className="flex-1 h-10 px-3.5 rounded-md bg-[#101A14] border border-[rgba(200,173,128,0.22)] focus:border-[#C8AD80] focus:outline-none text-xs text-white placeholder:text-[#809587]"
          />
          <button
            type="submit"
            disabled={isAsking || !question.trim()}
            aria-label="Ask AI Advisor"
            className="h-10 px-4 rounded-md bg-[#C8AD80] hover:bg-[#d6be96] text-[#080E0B] text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ask AI</span>
          </button>
        </form>
      </div>
    </div>
  );
}
