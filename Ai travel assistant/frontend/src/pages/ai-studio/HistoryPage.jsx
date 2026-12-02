import React, { useState, useEffect, useRef } from 'react';
import { History, Search, Trash2, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioEmptyState,
  StudioLoadingSkeleton,
  EstimateDisclaimer,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 11 / AI History (/ai-studio/history)
 */
export default function HistoryPage() {
  const { isAuthenticated } = useAuth();
  const { sessionHistory, removeHistoryEntry, clearSessionHistory } = useStudioStorage();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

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
    <div ref={pageRef} className="space-y-8">
      <StudioSectionHeader
        indexLabel="11 / Archive History"
        title={
          <>
            Inquiry <span className="italic text-[#C4A77D]">Ledger</span>
          </>
        }
        subtitle="Searchable browser-session inquiries and account-saved trips from GET /api/travel/history."
      />

      <EstimateDisclaimer text="Notice: Backend /api/chatbot does not expose a per-user server chat history retrieval or deletion API. Assistant and Itinerary transcripts below reside locally in your browser; saved trips originate from /api/travel/history." />

      <div className="relative" data-atelier-row>
        <Search className="w-4 h-4 text-[#C4A77D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search conversation inquiries, replies, or saved corridors..."
          className="atelier-input w-full h-11 pl-10 pr-4 text-xs sm:text-sm"
        />
      </div>

      {/* Account Saved Trips */}
      <section className="space-y-3.5">
        <h2 className="atelier-kicker text-[#91B39A] flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5" />
          Account Saved Trips (/api/travel/history)
        </h2>

        {!isAuthenticated ? (
          <p className="text-xs text-[#8E9B90]">
            Sign in to view account-persisted trips from MySQL.
          </p>
        ) : isLoadingTrips ? (
          <StudioLoadingSkeleton rows={2} />
        ) : filteredTrips.length === 0 ? (
          <StudioEmptyState
            title="No saved trips found"
            description="Save an itinerary from Itinerary Atelier to archive it in your account."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredTrips.map((trip) => (
              <div
                key={trip.id}
                className="p-4 rounded-[2px] bg-[#111A14] border atelier-hairline space-y-1.5 text-xs"
              >
                <div className="flex justify-between">
                  <span className="font-atelier text-lg text-[#F1F3ED]">
                    {trip.source} → {trip.destination}
                  </span>
                  <span className="font-mono text-[10.5px] uppercase text-[#C4A77D]">
                    {trip.travel_mode || 'Multi-Modal'}
                  </span>
                </div>
                <p className="font-mono tabular-nums text-[11px] text-[#8E9B90]">
                  Date: {String(trip.departure_date || '').slice(0, 10) || '—'} • Budget: ₹{trip.budget || '—'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Browser Session Prompt History */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="atelier-kicker text-[#C4A77D] flex items-center gap-2">
            <History className="w-3.5 h-3.5" />
            Session Inquiries ({filteredLocal.length})
          </h2>
          {sessionHistory.length > 0 && (
            <button
              type="button"
              onClick={clearSessionHistory}
              className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#C98B8B] hover:underline cursor-pointer"
            >
              Clear Local Ledger
            </button>
          )}
        </div>

        {filteredLocal.length === 0 ? (
          <StudioEmptyState
            title="No session inquiries recorded"
            description="Interactions in Concierge Assistant and Itinerary Atelier appear here for reference."
          />
        ) : (
          <div className="divide-y divide-[#C4A77D]/14 border-y atelier-hairline">
            {filteredLocal.map((item) => (
              <div
                key={item.id}
                className="py-4 flex items-start justify-between gap-4 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C4A77D]">
                    <span>{item.module}</span>
                    <span>•</span>
                    <span className="text-[#8E9B90]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-medium text-[#F1F3ED]">{item.prompt}</p>
                  <p className="text-[#8E9B90] line-clamp-2 leading-relaxed">{item.response}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeHistoryEntry(item.id)}
                  aria-label="Remove local history item"
                  className="p-1.5 text-[#8E9B90] hover:text-[#C98B8B] shrink-0 cursor-pointer"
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
