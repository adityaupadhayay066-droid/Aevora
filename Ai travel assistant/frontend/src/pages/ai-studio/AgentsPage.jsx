import React, { useState, useRef } from 'react';
import { Bot, Play, Terminal, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
  AtelierStatusDot,
} from '../../features/ai-studio/components/StudioPrimitives';

const REGISTERED_AGENT_CATALOG = [
  { id: 'route', numeral: 'I', name: 'Route Optimization Agent', role: 'Traces railway schedules & direct database tracks' },
  { id: 'booking', numeral: 'II', name: 'Smart Booking Agent', role: 'Inspects static fare directory & reservation classes' },
  { id: 'food', numeral: 'III', name: 'Gourmet Food Agent', role: 'Finds station eateries & regional specialties within meal budget' },
  { id: 'budget', numeral: 'IV', name: 'Budget Maximizer Agent', role: 'Allocates ticket, stay, meal, and contingency reserves' },
  { id: 'weather', numeral: 'V', name: 'Climate Sentinel Agent', role: 'Evaluates corridor weather & delay risk indices' },
  { id: 'safety', numeral: 'VI', name: 'Security Guard Agent', role: 'Maps RPF assistance kiosks & station security coverage' },
  { id: 'carbon', numeral: 'VII', name: 'Carbon Tracker Agent', role: 'Compares electrified rail vs flight CO₂ footprint' },
  { id: 'hotel', numeral: 'VIII', name: 'Hotel Aggregator Agent', role: 'Matches verified hotels & hostels near destination station' },
];

/**
 * 07 / Autonomous Agents (/ai-studio/agents)
 * Backed strictly by POST /api/agents/simulate (protected).
 */
export default function AgentsPage() {
  const { isAuthenticated } = useAuth();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const [source, setSource] = useState('NDLS');
  const [destination, setDestination] = useState('BBS');
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [budget, setBudget] = useState(5000);

  const [simData, setSimData] = useState(null);
  const [history, setHistory] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRunSimulation = async (e) => {
    if (e) e.preventDefault();
    if (!source.trim() || !destination.trim()) return;

    setIsRunning(true);
    setErrorMsg('');
    try {
      const data = await aiStudioApi.simulateAgents({
        source: source.trim().toUpperCase(),
        destination: destination.trim().toUpperCase(),
        date,
        budget: Number(budget) || 5000,
      });
      setSimData(data);
      setHistory((prev) => [
        {
          id: Date.now(),
          source: source.trim().toUpperCase(),
          destination: destination.trim().toUpperCase(),
          budget: Number(budget),
          timestamp: data.timestamp || new Date().toISOString(),
          count: data.agents?.length || 0,
        },
        ...prev.slice(0, 5),
      ]);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'Agent simulation failed. Verify Express backend and station codes.'
      );
    } finally {
      setIsRunning(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div ref={pageRef} className="space-y-6">
        <StudioSectionHeader
          indexLabel="07 / Autonomous Agents"
          title={
            <>
              Agent <span className="italic text-[#C7AD85]">Atelier</span>
            </>
          }
          subtitle="Execute the 8-agent simulation pipeline via POST /api/agents/simulate."
        />
        <CapabilityGate
          mode="auth"
          endpoint="POST /api/agents/simulate"
          description="Sign in with your Aveora account to orchestrate multi-agent corridor simulations."
        />
      </div>
    );
  }

  return (
    <div ref={pageRef} className="space-y-8">
      <StudioSectionHeader
        indexLabel="07 / Autonomous Agents"
        title={
          <>
            Agent <span className="italic text-[#C7AD85]">Atelier</span>
          </>
        }
        subtitle="Catalog and execution console for the eight backend simulation disciplines registered under POST /api/agents/simulate."
      />

      <EstimateDisclaimer text="Agent dispatches combine database schedule/fare/hotel/food queries with heuristic telemetry. Live seat counts require direct IRCTC verification." />

      <form
        onSubmit={handleRunSimulation}
        data-atelier-row
        className="p-5 rounded-lg bg-[#0B111A] border atelier-hairline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 items-end"
      >
        <div>
          <label className="atelier-kicker block mb-1.5">Origin Code</label>
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            required
            className="atelier-input w-full h-10 px-3 text-xs font-mono uppercase"
          />
        </div>
        <div>
          <label className="atelier-kicker block mb-1.5">Destination Code</label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            required
            className="atelier-input w-full h-10 px-3 text-xs font-mono uppercase"
          />
        </div>
        <div>
          <label className="atelier-kicker block mb-1.5">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums [color-scheme:dark]"
          />
        </div>
        <div>
          <label className="atelier-kicker block mb-1.5">Budget Cap (₹)</label>
          <input
            type="number"
            min={500}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="atelier-input w-full h-10 px-3 text-xs font-mono tabular-nums"
          />
        </div>
        <button
          type="submit"
          disabled={isRunning}
          className="atelier-btn-ivory h-10 px-5 disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>{isRunning ? 'Executing...' : 'Simulate'}</span>
        </button>
      </form>

      <StudioErrorBanner message={errorMsg} onRetry={handleRunSimulation} />

      {!simData && !isRunning && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {REGISTERED_AGENT_CATALOG.map((ag) => (
            <div
              key={ag.id}
              data-atelier-row
              className="atelier-card p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-atelier italic text-sm text-[#C7AD85]">{ag.numeral}.</span>
                <Bot className="w-3.5 h-3.5 text-[#B8BEC7]" />
              </div>
              <h3 className="font-atelier text-lg font-normal text-[#F5F3EF]">{ag.name}</h3>
              <p className="text-[11px] text-[#858D99] leading-relaxed">{ag.role}</p>
            </div>
          ))}
        </div>
      )}

      {isRunning && <StudioLoadingSkeleton rows={4} />}

      {simData?.agents && !isRunning && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {simData.agents.map((agent) => (
            <div
              key={agent.id}
              className="p-5 rounded-lg bg-[#0B111A] border border-[#C7AD85]/25 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b atelier-hairline">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#C7AD85]" />
                  <h3 className="font-atelier text-xl font-normal text-[#F5F3EF]">
                    {agent.name}
                  </h3>
                </div>
                <AtelierStatusDot
                  tone="live"
                  label={`${agent.status} ${agent.progress}%`}
                />
              </div>

              <p className="text-xs text-[#F5F3EF] leading-relaxed">{agent.reasoning}</p>

              {Array.isArray(agent.logs) && agent.logs.length > 0 && (
                <div className="p-3.5 rounded-lg bg-[#060A10] border atelier-hairline space-y-1">
                  <div className="atelier-kicker text-[#C7AD85] flex items-center gap-1.5 mb-1.5">
                    <Terminal className="w-3 h-3" /> Execution Trace
                  </div>
                  {agent.logs.map((line, i) => (
                    <p key={i} className="text-[10.5px] font-mono text-[#858D99] leading-snug">
                      — {line}
                    </p>
                  ))}
                </div>
              )}

              {agent.result && (
                <div className="pt-2.5 border-t atelier-hairline text-[11px] font-mono tabular-nums text-[#B8BEC7] space-y-1">
                  {agent.result.primaryRoute && <p>Route: {agent.result.primaryRoute}</p>}
                  {agent.result.totalEstCost != null && (
                    <p>
                      Est. Cost: ₹{agent.result.totalEstCost} • Remaining Buffer: ₹{agent.result.remainingBudget}
                    </p>
                  )}
                  {agent.result.netSavedCo2Kg != null && (
                    <p>
                      Eco Grade: {agent.result.ecoGrade} • Saved: {agent.result.netSavedCo2Kg} kg CO₂
                    </p>
                  )}
                  {agent.result.overallSafetyScore && (
                    <p>
                      Safety: {agent.result.overallSafetyScore} • {agent.result.rpfHelpline}
                    </p>
                  )}
                  {agent.result.seat_availability_status && (
                    <p className="text-[#858D99] flex items-start gap-1.5">
                      <AlertCircle className="w-3 h-3 text-[#C7AD85] shrink-0 mt-0.5" />
                      <span>{agent.result.seat_availability_status}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <div className="pt-4 border-t atelier-hairline space-y-2">
          <span className="atelier-kicker block">Simulation Archive</span>
          <div className="flex flex-wrap gap-4 text-[11px] font-mono tabular-nums text-[#858D99]">
            {history.map((h) => (
              <span key={h.id}>
                {h.source} → {h.destination} (₹{h.budget}) · {h.count} agents
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
