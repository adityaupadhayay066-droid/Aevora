import React, { createContext, useCallback, useContext, useState } from 'react';
import EmergencySOSPopover from '../components/sos/EmergencySOSPopover';

const SOSContext = createContext(null);

function extractAnchor(input) {
  if (!input) return { el: null, rect: null };
  const el =
    input.currentTarget && typeof input.currentTarget.getBoundingClientRect === 'function'
      ? input.currentTarget
      : typeof input.getBoundingClientRect === 'function'
      ? input
      : null;
  if (!el) return { el: null, rect: null };
  return { el, rect: el.getBoundingClientRect() };
}

export function SOSProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [anchorRect, setAnchorRect] = useState(null);

  const openSOS = useCallback((triggerOrEvent) => {
    const { el, rect } = extractAnchor(triggerOrEvent);
    setAnchorEl(el);
    setAnchorRect(rect);
    setIsOpen(true);
  }, []);

  const closeSOS = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleSOS = useCallback((triggerOrEvent) => {
    setIsOpen((prev) => {
      if (prev) return false;
      const { el, rect } = extractAnchor(triggerOrEvent);
      setAnchorEl(el);
      setAnchorRect(rect);
      return true;
    });
  }, []);

  return (
    <SOSContext.Provider value={{ isOpen, openSOS, closeSOS, toggleSOS }}>
      {children}
      <EmergencySOSPopover
        isOpen={isOpen}
        onClose={closeSOS}
        anchorEl={anchorEl}
        anchorRect={anchorRect}
      />
    </SOSContext.Provider>
  );
}

export function useSOS() {
  const ctx = useContext(SOSContext);
  if (!ctx) {
    throw new Error('useSOS must be used inside <SOSProvider>');
  }
  return ctx;
}
