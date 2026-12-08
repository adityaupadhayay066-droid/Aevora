import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { aiStudioApi } from '../services/api/aiStudioApi';

const LOCAL_FAV_KEY = 'aveora_saved_destinations';
const SYNC_EVENT = 'aveora:favorites-changed';

function readLocalSaved() {
  try {
    const raw = localStorage.getItem(LOCAL_FAV_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalSaved(items) {
  try {
    localStorage.setItem(LOCAL_FAV_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function buildDestCode(destination) {
  return String(destination?.id || destination?.name || 'DEST')
    .trim()
    .toUpperCase()
    .slice(0, 20);
}

/**
 * Shared persistent bookmark hook backed by /api/users/favorites when signed in
 * and localStorage fallback when browsing as guest.
 */
export function useSavedDestinations() {
  const { isAuthenticated } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [guestSavedIds, setGuestSavedIds] = useState(() => readLocalSaved());
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setFavorites([]);
      setGuestSavedIds(readLocalSaved());
      return;
    }
    setLoading(true);
    try {
      const list = await aiStudioApi.getFavorites();
      if (Array.isArray(list)) {
        setFavorites(list);
      }
    } catch {
      // Leave current list intact if offline
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const handleSync = () => {
      refresh();
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    return () => window.removeEventListener(SYNC_EVENT, handleSync);
  }, [refresh]);

  const isSaved = useCallback(
    (destination) => {
      if (!destination) return false;
      const code = buildDestCode(destination);
      if (isAuthenticated) {
        return favorites.some(
          (f) =>
            String(f.dest_code || '').toUpperCase() === code ||
            String(f.dest_name || '').toLowerCase() === String(destination.name || '').toLowerCase()
        );
      }
      return guestSavedIds.includes(destination.id);
    },
    [isAuthenticated, favorites, guestSavedIds]
  );

  const toggleSave = useCallback(
    async (destination) => {
      if (!destination) return false;
      const code = buildDestCode(destination);

      if (isAuthenticated) {
        const existing = favorites.find(
          (f) =>
            String(f.dest_code || '').toUpperCase() === code ||
            String(f.dest_name || '').toLowerCase() === String(destination.name || '').toLowerCase()
        );
        if (existing) {
          await aiStudioApi.deleteFavorite(existing.id);
          setFavorites((prev) => prev.filter((f) => f.id !== existing.id));
          window.dispatchEvent(new CustomEvent(SYNC_EVENT));
          return false;
        }
        const res = await aiStudioApi.createFavorite({
          source_code: 'SANCTUARY',
          dest_code: code,
          source_name: String(destination.region || 'India').slice(0, 100),
          dest_name: String(destination.name || code).slice(0, 100),
        });
        const created = res?.favorite || {
          id: `tmp-${Date.now()}`,
          source_code: 'SANCTUARY',
          dest_code: code,
          source_name: destination.region || 'India',
          dest_name: destination.name,
        };
        setFavorites((prev) => [created, ...prev]);
        window.dispatchEvent(new CustomEvent(SYNC_EVENT));
        return true;
      }

      const next = guestSavedIds.includes(destination.id)
        ? guestSavedIds.filter((x) => x !== destination.id)
        : [destination.id, ...guestSavedIds];
      writeLocalSaved(next);
      setGuestSavedIds(next);
      window.dispatchEvent(new CustomEvent(SYNC_EVENT));
      return next.includes(destination.id);
    },
    [isAuthenticated, favorites, guestSavedIds]
  );

  return { isSaved, toggleSave, favorites, loading, refresh };
}
