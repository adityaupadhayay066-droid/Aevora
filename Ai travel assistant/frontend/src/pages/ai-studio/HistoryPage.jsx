import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { History, Search, Trash2, MapPin, Sliders, Bookmark } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioErrorBanner,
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
  const [chatHistory, setChatHistory] = useState([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    setIsLoadingTrips(true);
    setErrorMsg('');
    Promise.allSettled([aiStudioApi.getTravelHistory(), aiStudioApi.getChatHistory()])
      .then(([tripsRes, chatRes]) => {
        if (cancelled) return;
        if (tripsRes.status === 'fulfilled' && Array.isArray(tripsRes.value)) {
          setSavedTrips(tripsRes.value);
        } else if (tripsRes.status === 'rejected') {
          setErrorMsg(tripsRes.reason?.response?.data?.message || 'Failed to load saved trips.');
        }
        if (chatRes.status === 'fulfilled') {
          const items = chatRes.value?.history || chatRes.value || [];
          if (Array.isArray(items)) setChatHistory(items);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTrips(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleDeleteChatEntry = async (id) => {
    try {
      await aiStudioApi.deleteChatHistory(id);
      setChatHistory((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to delete conversation entry.');
    }
  };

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
        indexLabel="11 / My Workspace"
        title={
          <>
            My <span className="italic text-[#C7AD85]">Workspace</span>
          </>
        }
        subtitle="Saved journeys, travel & chat history, and quick access to Personal AI Memory."
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          to="/ai-studio/preferences"
          className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-[#C7AD85]/35 text-xs text-[#F5F2EA] inline-flex items-center gap-2 transition-colors"
        >
          <Sliders className="w-3.5 h-3.5 text-[#C7AD85]" />
          <span>Personal AI Memory &amp; Preferences</span>
        </Link>
        <Link
          to="/ai-studio/saved"
          className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs text-[#F5F2EA] inline-flex items-center gap-2 transition-colors"
        >
          <Bookmark className="w-3.5 h-3.5 text-[#C7AD85]" />
          <span>Saved Favorites</span>
        </Link>
      </div>

      <EstimateDisclaimer text="Account-saved trips from /api/travel/history and server chat transcripts from /api/chatbot/history sync with your Aveora profile; browser session prompts appear below as well." />

      <StudioErrorBanner message={errorMsg} />

      <div className="relative" data-atelier-row>
        <Search className="w-4 h-4 text-[#C7AD85] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
        <h2 className="atelier-kicker text-[#B8BEC7] flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5" />
          Account Saved Trips (/api/travel/history)
        </h2>

        {!isAuthenticated ? (
          <p className="text-xs text-[#858D99]">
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
                className="p-4 rounded-lg bg-[#0B111A] border atelier-hairline space-y-1.5 text-xs"
              >
                <div className="flex justify-between">
                  <span className="font-atelier text-lg text-[#F5F3EF]">
                    {trip.source} → {trip.destination}
                  </span>
                  <span className="font-mono text-[10.5px] uppercase text-[#C7AD85]">
                    {trip.travel_mode || 'Multi-Modal'}
                  </span>
                </div>
                <p className="font-mono tabular-nums text-[11px] text-[#858D99]">
                  Date: {String(trip.departure_date || '').slice(0, 10) || '—'} • Budget: ₹{trip.budget || '—'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Account Server Chat Transcripts */}
      {isAuthenticated && chatHistory.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="atelier-kicker text-[#C7AD85] flex items-center gap-2">
            <History className="w-3.5 h-3.5" />
            Account Chat Archive (/api/chatbot/history)
          </h2>
          <div className="divide-y divide-[#C7AD85]/14 border-y atelier-hairline">
            {chatHistory
              .filter((c) => !lower || c.message?.toLowerCase().includes(lower) || c.reply?.toLowerCase().includes(lower))
              .map((c) => (
                <div key={c.id} className="py-3.5 flex items-start justify-between gap-4 text-xs">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium text-[#F5F3EF]">{c.message || c.query}</p>
                    <p className="text-[#858D99] line-clamp-2">{c.reply || c.response}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteChatEntry(c.id)}
                    aria-label="Delete server chat item"
                    className="p-1.5 text-[#858D99] hover:text-[#C98B8B] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Browser Session Prompt History */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="atelier-kicker text-[#C7AD85] flex items-center gap-2">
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
          <div className="divide-y divide-[#C7AD85]/14 border-y atelier-hairline">
            {filteredLocal.map((item) => (
              <div
                key={item.id}
                className="py-4 flex items-start justify-between gap-4 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C7AD85]">
                    <span>{item.module}</span>
                    <span>•</span>
                    <span className="text-[#858D99]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-medium text-[#F5F3EF]">{item.prompt}</p>
                  <p className="text-[#858D99] line-clamp-2 leading-relaxed">{item.response}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeHistoryEntry(item.id)}
                  aria-label="Remove local history item"
                  className="p-1.5 text-[#858D99] hover:text-[#C98B8B] shrink-0 cursor-pointer"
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
