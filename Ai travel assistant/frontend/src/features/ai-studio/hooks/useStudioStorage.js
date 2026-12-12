import { useState, useCallback, useEffect, useMemo } from 'react';
import { useAuth } from '../../../context/AuthContext';

const SAVED_RESULTS_PREFIX = 'aveora_ai_studio_saved_v1';
const LOCAL_HISTORY_PREFIX = 'aveora_ai_studio_history_v1';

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
 * User-scoped browser session cache for temporary AI Studio UI notes.
 * Isolated by user ID so accounts sharing a browser never leak each other's prompts/results.
 * Authoritative persisted AI history lives in MySQL (`/api/chatbot/history`, `/api/travel/history`).
 */
export function useStudioStorage() {
  const { user, isAuthenticated } = useAuth();
  const scopeSuffix = isAuthenticated && user?.id ? `:user_${user.id}` : ':guest';

  const savedKey = useMemo(() => `${SAVED_RESULTS_PREFIX}${scopeSuffix}`, [scopeSuffix]);
  const historyKey = useMemo(() => `${LOCAL_HISTORY_PREFIX}${scopeSuffix}`, [scopeSuffix]);

  const [savedResults, setSavedResults] = useState(() => readJson(savedKey, []));
  const [sessionHistory, setSessionHistory] = useState(() => readJson(historyKey, []));

  // Sync state cleanly whenever active user changes (no cross-user cache leak)
  useEffect(() => {
    setSavedResults(readJson(savedKey, []));
    setSessionHistory(readJson(historyKey, []));
  }, [savedKey, historyKey]);

  const saveResult = useCallback(
    (item) => {
      const entry = {
        id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        ...item,
      };
      setSavedResults((prev) => {
        const next = [entry, ...prev].slice(0, 50);
        writeJson(savedKey, next);
        return next;
      });
      return entry;
    },
    [savedKey]
  );

  const removeSavedResult = useCallback(
    (id) => {
      setSavedResults((prev) => {
        const next = prev.filter((item) => item.id !== id);
        writeJson(savedKey, next);
        return next;
      });
    },
    [savedKey]
  );

  const appendSessionHistory = useCallback(
    (entry) => {
      const record = {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        ...entry,
      };
      setSessionHistory((prev) => {
        const next = [record, ...prev].slice(0, 100);
        writeJson(historyKey, next);
        return next;
      });
      return record;
    },
    [historyKey]
  );

  const removeHistoryEntry = useCallback(
    (id) => {
      setSessionHistory((prev) => {
        const next = prev.filter((item) => item.id !== id);
        writeJson(historyKey, next);
        return next;
      });
    },
    [historyKey]
  );

  const clearSessionHistory = useCallback(() => {
    writeJson(historyKey, []);
    setSessionHistory([]);
  }, [historyKey]);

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
