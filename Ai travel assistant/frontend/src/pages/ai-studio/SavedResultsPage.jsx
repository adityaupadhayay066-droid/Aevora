import React, { useState, useEffect } from 'react';
import { Bookmark, Trash2, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { useStudioStorage } from '../../features/ai-studio/hooks/useStudioStorage';
import {
  StudioSectionHeader,
  StudioEmptyState,
  StudioErrorBanner,
  StudioLoadingSkeleton,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Saved Results (/ai-studio/saved)
 * Displays bookmarked AI Studio responses (local) and backend favorite corridors
 * (/api/users/favorites with confirmed deletion via DELETE /api/users/favorites/:id).
 */
export default function SavedResultsPage() {
  const { isAuthenticated } = useAuth();
  const { savedResults, removeSavedResult } = useStudioStorage();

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
    } catch {
      // Ignore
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
    <div className="space-y-6">
      <StudioSectionHeader
        badge="Personal Workspace"
        title="Saved Results & Corridors"
        subtitle="Manage locally bookmarked AI outputs and account-persisted favorite routes (/api/users/favorites)."
      />

      <StudioErrorBanner message={errorMsg} />

      {/* Backend Favorite Corridors */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-bold text-[#F1F3ED] flex items-center gap-2">
          <Star className="w-4 h-4 text-[#C4A77D]" />
          Account Favorite Corridors (/api/users/favorites)
        </h2>

        {!isAuthenticated ? (
          <p className="text-xs text-[#A6B1A7]">
            Sign in to view and manage your account favorite routes.
          </p>
        ) : loadingFavs ? (
          <StudioLoadingSkeleton rows={2} />
        ) : favorites.length === 0 ? (
          <StudioEmptyState
            title="No favorite station pairs saved"
            description="Favorite routes saved in your account appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="p-4 rounded-xl bg-[#17221A] border border-white/10 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-mono text-[#C4A77D] font-bold">
                    {fav.source_code} → {fav.dest_code}
                  </span>
                  <p className="text-[#F1F3ED] mt-0.5">
                    {fav.source_name} to {fav.dest_name}
                  </p>
                </div>

                {confirmDeleteFavId === fav.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteFavorite(fav.id)}
                      className="px-2 py-1 rounded bg-rose-500/25 text-rose-200 text-[11px] cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFavId(null)}
                      className="px-2 py-1 rounded bg-white/5 text-[#A6B1A7] text-[11px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteFavId(fav.id)}
                    aria-label="Delete favorite route"
                    className="p-1.5 rounded-lg bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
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
      <section className="space-y-3">
        <h2 className="font-display text-sm font-bold text-[#F1F3ED] flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-[#91B39A]" />
          Bookmarked AI Outputs ({savedResults.length})
        </h2>

        {savedResults.length === 0 ? (
          <StudioEmptyState
            title="No saved AI results yet"
            description="Use the Save button inside AI Assistant, Trip Planner, or RAG Explorer to bookmark insights."
          />
        ) : (
          <div className="space-y-3">
            {savedResults.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#111A14] border border-white/10 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#C4A77D]">
                    <span>{item.module}</span>
                    <span>•</span>
                    <span className="text-[#A6B1A7]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {item.title && <h3 className="font-semibold text-[#F1F3ED]">{item.title}</h3>}
                  <p className="text-[#A6B1A7] whitespace-pre-wrap leading-relaxed">
                    {item.content}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => removeSavedResult(item.id)}
                  aria-label="Remove saved result"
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
