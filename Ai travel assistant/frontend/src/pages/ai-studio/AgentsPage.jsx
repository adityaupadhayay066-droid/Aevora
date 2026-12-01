import React, { useState } from 'react';
import { Bot, Play, CheckCircle2, Terminal, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

const REGISTERED_AGENT_CATALOG = [
  { id: 'route', name: 'Route Optimization Agent', role: 'Traces railway schedules & direct database tracks' },
  { id: 'booking', name: 'Smart Booking Agent', role: 'Inspects static fare directory & reservation classes' },
  { id: 'food', name: 'Gourmet Food Agent', role: 'Finds station eateries & regional specialties within meal budget' },
  { id: 'budget', name: 'Budget Maximizer Agent', role: 'Allocates ticket, stay, meal, and contingency reserves' },
  { id: 'weather', name: 'Climate Sentinel Agent', role: 'Evaluates corridor weather & delay risk indices' },
  { id: 'safety', name: 'Security Guard Agent', role: 'Maps RPF assistance kiosks & station security coverage' },
  { id: 'carbon', name: 'Carbon Tracker Agent', role: 'Compares electrified rail vs flight CO₂ footprint' },
  { id: 'hotel', name: 'Hotel Aggregator Agent', role: 'Matches verified hotels & hostels near destination station' },
];

/**
 * AI Agent Center (/ai-studio/agents)
 * Backed strictly by POST /api/agents/simulate (protected).
 */
export default function AgentsPage() {
  const { isAuthenticated } = useAuth();

  const [source, setSource] = useState('NDLS');
  const [destination, setDestination] = useState('BBS');
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [budget, setBudget] = useState(5000);

  const [simData, setSimData] = useState(null);
  const [history, setHistory] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRunSimulation = async (e) => {
    e.preventDefault();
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
      <div className="space-y-6">
        <StudioSectionHeader
          badge="Multi-Agent Pipeline"
          title="AI Agent Center"
          subtitle="Execute the 8-agent simulation pipeline via POST /api/agents/simulate."
        />
        <CapabilityGate
          mode="auth"
          endpoint="POST /api/agents/simulate"
          description="Sign in with your Aveora account to run multi-agent corridor simulations."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Multi-Agent Pipeline"
        title="AI Agent Center"
        subtitle="Catalog and execution console for the 8 backend simulation agents registered under POST /api/agents/simulate."
      />

      <EstimateDisclaimer text="Agent outputs combine database schedule/fare/hotel/food lookups with heuristic telemetry. Individual seat counts require live IRCTC transaction verification." />

      {/* Execution Form */}
      <form
        onSubmit={handleRunSimulation}
        className="p-5 rounded-2xl bg-[#111A14] border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Origin Code
          </label>
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            required
            className="glass-input w-full h-10 px-3 text-xs font-mono uppercase"
          />
        </div>
        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Destination Code
          </label>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            required
            className="glass-input w-full h-10 px-3 text-xs font-mono uppercase"
          />
        </div>
        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="glass-input w-full h-10 px-3 text-xs [color-scheme:dark]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1">
            Budget Cap (₹)
          </label>
          <input
            type="number"
            min={500}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="glass-input w-full h-10 px-3 text-xs font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={isRunning}
          className="h-10 px-4 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-[#C4A77D]" />
          <span>{isRunning ? 'Simulating...' : 'Run 8 Agents'}</span>
        </button>
      </form>

      <StudioErrorBanner message={errorMsg} onRetry={handleRunSimulation} />

      {/* Registered Agent Catalog (Pre-Run) */}
      {!simData && !isRunning && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {REGISTERED_AGENT_CATALOG.map((ag) => (
            <div
              key={ag.id}
              className="p-4 rounded-2xl bg-[#17221A] border border-white/10 space-y-1.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F3ED]">
                <Bot className="w-4 h-4 text-[#C4A77D] shrink-0" />
                <span className="truncate">{ag.name}</span>
              </div>
              <p className="text-[11px] text-[#A6B1A7] leading-relaxed">{ag.role}</p>
            </div>
          ))}
        </div>
      )}

      {isRunning && <StudioLoadingSkeleton rows={4} />}

      {/* Live Agent Execution Results */}
      {simData?.agents && !isRunning && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {simData.agents.map((agent) => (
            <div
              key={agent.id}
              className="p-5 rounded-2xl bg-[#17221A] border border-[#C4A77D]/25 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#C4A77D]" />
                  <h3 className="font-display text-sm font-bold text-[#F1F3ED]">
                    {agent.name}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#315B40]/40 border border-[#91B39A]/40 text-[10px] font-mono text-[#91B39A] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {agent.status} ({agent.progress}%)
                </span>
              </div>

              <p className="text-xs text-[#F1F3ED] leading-relaxed">{agent.reasoning}</p>

              {Array.isArray(agent.logs) && agent.logs.length > 0 && (
                <div className="p-3 rounded-xl bg-[#0B100D] border border-white/8 space-y-1">
                  <div className="text-[10px] font-mono text-[#C4A77D] flex items-center gap-1 mb-1">
                    <Terminal className="w-3 h-3" /> Execution Trace
                  </div>
                  {agent.logs.map((line, i) => (
                    <p key={i} className="text-[10.5px] font-mono text-[#A6B1A7] leading-snug">
                      &gt; {line}
                    </p>
                  ))}
                </div>
              )}

              {agent.result && (
                <div className="pt-2 border-t border-white/8 text-[11px] font-mono text-[#91B39A] space-y-1">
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
                    <p className="text-[#A6B1A7] flex items-start gap-1">
                      <AlertCircle className="w-3 h-3 text-[#C4A77D] shrink-0 mt-0.5" />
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
        <div className="p-4 rounded-2xl bg-[#111A14] border border-white/10 text-xs space-y-2">
          <span className="text-[10.5px] font-mono uppercase text-[#A6B1A7]">
            Simulation Run History
          </span>
          <div className="flex flex-wrap gap-2">
            {history.map((h) => (
              <span
                key={h.id}
                className="px-3 py-1 rounded-full bg-[#17221A] border border-white/10 font-mono text-[11px] text-[#D4DDD6]"
              >
                {h.source} → {h.destination} (₹{h.budget}) • {h.count} agents
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
