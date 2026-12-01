import React, { useState, useEffect } from 'react';
import { Sliders, Save, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import {
  StudioSectionHeader,
  CapabilityGate,
  StudioErrorBanner,
  StudioLoadingSkeleton,
} from '../../features/ai-studio/components/StudioPrimitives';

/**
 * AI Preferences (/ai-studio/preferences)
 * Backed by GET /api/ai/memory/profile and POST /api/ai/memory/update (protected).
 */
export default function PreferencesPage() {
  const { isAuthenticated } = useAuth();

  const [preferredClass, setPreferredClass] = useState('3A');
  const [preferredBudget, setPreferredBudget] = useState(5000);
  const [favoriteFoods, setFavoriteFoods] = useState('North Indian, Chhena Poda');
  const [preferredRoutes, setPreferredRoutes] = useState('NDLS-BBS');

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    setIsLoading(true);
    aiStudioApi
      .getMemoryProfile()
      .then((data) => {
        if (cancelled || !data) return;
        if (data.preferred_class) setPreferredClass(data.preferred_class);
        if (data.preferred_budget != null) setPreferredBudget(Number(data.preferred_budget) || 5000);
        if (Array.isArray(data.favorite_foods)) setFavoriteFoods(data.favorite_foods.join(', '));
        if (Array.isArray(data.preferred_routes)) setPreferredRoutes(data.preferred_routes.join(', '));
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err?.response?.data?.message ||
              'Unable to load AI memory profile from /api/ai/memory/profile.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleConfirmUpdate = async () => {
    setConfirmSave(false);
    setIsSaving(true);
    setErrorMsg('');
    setStatusMessage('');

    try {
      const payload = {
        preferred_class: preferredClass,
        preferred_budget: Number(preferredBudget) || 5000,
        favorite_foods: favoriteFoods
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferred_routes: preferredRoutes
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
      };
      const res = await aiStudioApi.updateMemoryProfile(payload);
      if (res?.success) {
        setStatusMessage('AI preferences updated via POST /api/ai/memory/update.');
      } else {
        setStatusMessage('Preferences saved.');
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message || 'Failed to update preferences via /api/ai/memory/update.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <StudioSectionHeader
          badge="Personal Workspace"
          title="AI Preferences"
          subtitle="Manage your AI Copilot personalization profile via /api/ai/memory/*."
        />
        <CapabilityGate
          mode="auth"
          endpoint="GET /api/ai/memory/profile • POST /api/ai/memory/update"
          description="Sign in with your Aveora account to view and update AI memory preferences."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <StudioSectionHeader
        badge="Personal Workspace"
        title="AI Preferences"
        subtitle="Configure default rail class, budget target, culinary tastes, and preferred corridors stored in /api/ai/memory/*."
      />

      <StudioErrorBanner message={errorMsg} />

      {isLoading ? (
        <StudioLoadingSkeleton rows={3} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setConfirmSave(true);
          }}
          className="p-6 rounded-2xl bg-[#111A14] border border-white/10 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1.5">
                Preferred Rail Class
              </label>
              <select
                value={preferredClass}
                onChange={(e) => setPreferredClass(e.target.value)}
                className="glass-input w-full h-11 px-3 text-xs font-mono"
              >
                {['1A', '2A', '3A', '3E', 'SL', 'CC', 'EC'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1.5">
                Default Trip Budget (₹)
              </label>
              <input
                type="number"
                min={500}
                step={250}
                value={preferredBudget}
                onChange={(e) => setPreferredBudget(e.target.value)}
                className="glass-input w-full h-11 px-3 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1.5">
              Favorite Foods (comma-separated)
            </label>
            <input
              type="text"
              value={favoriteFoods}
              onChange={(e) => setFavoriteFoods(e.target.value)}
              className="glass-input w-full h-11 px-3 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase text-[#91B39A] mb-1.5">
              Preferred Corridors (comma-separated, e.g. NDLS-BBS)
            </label>
            <input
              type="text"
              value={preferredRoutes}
              onChange={(e) => setPreferredRoutes(e.target.value)}
              className="glass-input w-full h-11 px-3 text-xs font-mono uppercase"
            />
          </div>

          {confirmSave && (
            <div className="p-3.5 rounded-xl bg-[#17221A] border border-[#C4A77D]/45 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[#F1F3ED]">
                Confirm updating your AI Copilot memory profile?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSave(false)}
                  className="px-3 py-1 rounded-lg bg-white/5 text-[#A6B1A7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUpdate}
                  className="px-3 py-1 rounded-lg bg-[#315B40] text-white font-semibold cursor-pointer"
                >
                  Confirm Update
                </button>
              </div>
            </div>
          )}

          {statusMessage && (
            <p className="text-xs font-mono text-[#91B39A] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{statusMessage}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl bg-[#315B40] hover:bg-[#3b6d4d] disabled:opacity-50 text-xs font-semibold text-[#F1F3ED] inline-flex items-center gap-2 cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-[#C4A77D]" />
            <Save className="w-3.5 h-3.5 text-[#C4A77D]" />
            <span>{isSaving ? 'Saving...' : 'Save AI Preferences'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
