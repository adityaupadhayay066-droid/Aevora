import React, { useState, useEffect } from 'react';
import { History, Search, Trash2, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import {
  StudioSectionHeader,
  StudioEmptyState,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * AI History (/ai-studio/history)
 * Combines account-persisted trips (GET /api/travel/history) with local session
 * conversation history (explicitly noting /api/chatbot has no per-user history endpoint).
 */
export default function HistoryPage() {
  const { isAuthenticated } = useAuth();
  const { sessionHistory, removeHistoryEntry, clearSessionHistory } = useStudioStorage();

  const [searchTerm, setSearchTerm] = useState('');
  const [savedTrips, setSavedTrips] = useState([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    setIsLoadingTrips(true);
    aiStudioApi
      .getTravelHistory()
      .then((res) => {
        if (!cancelled && Array.isArray(res)) setSavedTrips(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingTrips(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const lower = searchTerm.trim().toLowerCase();
  const filteredLocal = sessionHistory.filter(
    (h) =>
      !lower ||
      h.prompt?.toLowerCase().includes(lower) ||
      h.response?.toLowerCase().includes(lower) ||
      h.module?.toLowerCase().includes(lower)
  );
  const filteredTrips = savedTrips.filter(
    (t) =>
      !lower ||
      t.source?.toLowerCase().includes(lower) ||
      t.destination?.toLowerCase().includes(lower)
  );

  return (
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Personal Workspace"
        title="AI History"
        subtitle="Searchable browser-session AI prompt history and account-saved trips from GET /api/travel/history."
      />

      <EstimateDisclaimer text="Note: Backend /api/chatbot does not expose a per-user chat history retrieval or deletion API. Assistant & Trip Planner transcripts below are stored locally in your browser; saved trips come from /api/travel/history." />

      <div className="relative">
        <Search className="w-4 h-4 text-[#C4A77D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search conversation prompts, replies, or trip corridors..."
          className="glass-input w-full h-11 pl-10 pr-4 text-xs sm:text-sm"
        />
      </div>

      {/* Account Saved Trips (GET /api/travel/history) */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-bold text-[#F1F3ED] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#91B39A]" />
          Account Saved Trips (/api/travel/history)
        </h2>

        {!isAuthenticated ? (
          <p className="text-xs text-[#A6B1A7]">
            Sign in to view account-persisted trips from MySQL.
          </p>
        ) : isLoadingTrips ? (
          <StudioLoadingSkeleton rows={2} />
        ) : filteredTrips.length === 0 ? (
          <StudioEmptyState
            title="No saved trips found"
            description="Save an itinerary from AI Trip Planner to store it in your account."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredTrips.map((trip) => (
              <div
                key={trip.id}
                className="p-4 rounded-xl bg-[#17221A] border border-white/10 space-y-1 text-xs"
              >
                <div className="flex justify-between">
                  <span className="font-semibold text-[#F1F3ED]">
                    {trip.source} → {trip.destination}
                  </span>
                  <span className="font-mono text-[#C4A77D]">{trip.travel_mode || 'Multi-Modal'}</span>
                </div>
                <p className="font-mono text-[11px] text-[#A6B1A7]">
                  Date: {String(trip.departure_date || '').slice(0, 10) || '—'} • Budget: ₹{trip.budget || '—'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Local Session Prompt History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#F1F3ED] flex items-center gap-2">
            <History className="w-4 h-4 text-[#C4A77D]" />
            Browser Session AI Prompts ({filteredLocal.length})
          </h2>
          {sessionHistory.length > 0 && (
            <button
              type="button"
              onClick={clearSessionHistory}
              className="text-xs font-mono text-rose-300 hover:underline cursor-pointer"
            >
              Clear Local History
            </button>
          )}
        </div>

        {filteredLocal.length === 0 ? (
          <StudioEmptyState
            title="No local session prompts recorded"
            description="Interactions in AI Assistant and AI Trip Planner appear here for quick reference."
          />
        ) : (
          <div className="space-y-2.5">
            {filteredLocal.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#111A14] border border-white/10 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#C4A77D]">
                    <span className="uppercase">{item.module}</span>
                    <span>•</span>
                    <span className="text-[#A6B1A7]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-semibold text-[#F1F3ED]">{item.prompt}</p>
                  <p className="text-[#A6B1A7] line-clamp-2">{item.response}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeHistoryEntry(item.id)}
                  aria-label="Remove local history item"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-[#A6B1A7] hover:text-rose-300 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
