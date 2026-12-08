import React, { useState, useEffect, useRef } from 'react';
import { Bookmark, Trash2, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import { useAtelierReveal } from '../../features/ai-studio/hooks/useAtelierReveal';
import {
  StudioSectionHeader,
  StudioEmptyState,
  StudioErrorBanner,
  StudioLoadingSkeleton,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * 12 / Saved Results (/ai-studio/saved)
 */
export default function SavedResultsPage() {
  const { isAuthenticated } = useAuth();
  const { savedResults, removeSavedResult } = useStudioStorage();
  const pageRef = useRef(null);
  useAtelierReveal(pageRef, []);

  const [favorites, setFavorites] = useState([]);
  const [loadingFavs, setLoadingFavs] = useState(false);
  const [confirmDeleteFavId, setConfirmDeleteFavId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const loadFavorites = async () => {
    if (!isAuthenticated) return;
    setLoadingFavs(true);
    try {
      const res = await aiStudioApi.getFavorites();
      if (Array.isArray(res)) setFavorites(res);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Unable to load saved favorite routes.');
    } finally {
      setLoadingFavs(false);
    }
  };

  useEffect(() => {
    loadFavorites();
  }, [isAuthenticated]);

  const handleDeleteFavorite = async (id) => {
    setConfirmDeleteFavId(null);
    setErrorMsg('');
    try {
      await aiStudioApi.deleteFavorite(id);
      setFavorites((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || 'Failed to delete favorite route.');
    }
  };

  return (
    <div ref={pageRef} className="space-y-8">
      <StudioSectionHeader
        indexLabel="12 / Saved Dossiers"
        title={
          <>
            Curated <span className="italic text-[#C7AD85]">Dossiers</span>
          </>
        }
        subtitle="Manage archived AI Studio insights and account-persisted favorite corridors (/api/users/favorites)."
      />

      <StudioErrorBanner message={errorMsg} />

      {/* Backend Favorite Corridors */}
      <section className="space-y-3.5">
        <h2 className="atelier-kicker text-[#C7AD85] flex items-center gap-2">
          <Star className="w-3.5 h-3.5" />
          Account Favorite Corridors (/api/users/favorites)
        </h2>

        {!isAuthenticated ? (
          <p className="text-xs text-[#858D99]">
            Sign in to view and manage your account favorite routes.
          </p>
        ) : loadingFavs ? (
          <StudioLoadingSkeleton rows={2} />
        ) : favorites.length === 0 ? (
          <StudioEmptyState
            title="No favorite corridors archived"
            description="Favorite routes saved in your account appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="p-4 rounded-lg bg-[#0B111A] border atelier-hairline flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-mono text-[#C7AD85] font-bold">
                    {fav.source_code} → {fav.dest_code}
                  </span>
                  <p className="text-[#F5F3EF] mt-0.5">
                    {fav.source_name} to {fav.dest_name}
                  </p>
                </div>

                {confirmDeleteFavId === fav.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteFavorite(fav.id)}
                      className="px-2.5 py-1 border border-[#9E5A5A] text-[#E4B8B8] text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFavId(null)}
                      className="px-2.5 py-1 border atelier-hairline text-[#858D99] text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteFavId(fav.id)}
                    aria-label="Delete favorite route"
                    className="p-1.5 text-[#858D99] hover:text-[#C98B8B] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bookmarked AI Outputs */}
      <section className="space-y-3.5">
        <h2 className="atelier-kicker text-[#B8BEC7] flex items-center gap-2">
          <Bookmark className="w-3.5 h-3.5" />
          Archived AI Outputs ({savedResults.length})
        </h2>

        {savedResults.length === 0 ? (
          <StudioEmptyState
            title="No archived outputs yet"
            description="Use the Archive button inside Concierge Assistant, Itinerary Atelier, or Archive RAG to preserve notes."
          />
        ) : (
          <div className="divide-y divide-[#C7AD85]/14 border-y atelier-hairline">
            {savedResults.map((item) => (
              <div
                key={item.id}
                className="py-5 flex items-start justify-between gap-4 text-xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C7AD85]">
                    <span>{item.module}</span>
                    <span>•</span>
                    <span className="text-[#858D99]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {item.title && (
                    <h3 className="font-atelier text-xl font-normal text-[#F5F3EF]">
                      {item.title}
                    </h3>
                  )}
                  <p className="text-[#858D99] whitespace-pre-wrap leading-relaxed">
                    {item.content}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => removeSavedResult(item.id)}
                  aria-label="Remove saved result"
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
