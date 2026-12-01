import { useState, useCallback } from 'react';

const SAVED_RESULTS_KEY = 'aveora_ai_studio_saved_v1';
const LOCAL_HISTORY_KEY = 'aveora_ai_studio_history_v1';

function readJson(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Local session storage helper for AI Studio saved responses & local chat transcripts.
 * Explicitly separated from backend-persisted records (/api/travel/history, /api/users/favorites).
 */
export function useStudioStorage() {
  const [savedResults, setSavedResults] = useState(() => readJson(SAVED_RESULTS_KEY, []));
  const [sessionHistory, setSessionHistory] = useState(() => readJson(LOCAL_HISTORY_KEY, []));

  const saveResult = useCallback((item) => {
    const entry = {
      id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...item,
    };
    setSavedResults((prev) => {
      const next = [entry, ...prev].slice(0, 50);
      writeJson(SAVED_RESULTS_KEY, next);
      return next;
    });
    return entry;
  }, []);

  const removeSavedResult = useCallback((id) => {
    setSavedResults((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeJson(SAVED_RESULTS_KEY, next);
      return next;
    });
  }, []);

  const appendSessionHistory = useCallback((entry) => {
    const record = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    setSessionHistory((prev) => {
      const next = [record, ...prev].slice(0, 100);
      writeJson(LOCAL_HISTORY_KEY, next);
      return next;
    });
    return record;
  }, []);

  const removeHistoryEntry = useCallback((id) => {
    setSessionHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeJson(LOCAL_HISTORY_KEY, next);
      return next;
    });
  }, []);

  const clearSessionHistory = useCallback(() => {
    writeJson(LOCAL_HISTORY_KEY, []);
    setSessionHistory([]);
  }, []);

  return {
    savedResults,
    saveResult,
    removeSavedResult,
    sessionHistory,
    appendSessionHistory,
    removeHistoryEntry,
    clearSessionHistory,
  };
}
