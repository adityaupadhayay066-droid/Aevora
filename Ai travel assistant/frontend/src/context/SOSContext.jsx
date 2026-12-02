import React, { createContext, useCallback, useContext, useState } from 'react';
import EmergencySOSModal from '../components/sos/EmergencySOSModal';

const SOSContext = createContext(null);

export function SOSProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);

  const openSOS = useCallback(() => setIsOpen(true), []);
  const closeSOS = useCallback(() => setIsOpen(false), []);

  return (
    <SOSContext.Provider value={{ isOpen, openSOS, closeSOS }}>
      {children}
      <EmergencySOSModal isOpen={isOpen} onClose={closeSOS} />
    </SOSContext.Provider>
  );
}

export function useSOS() {
  const ctx = useContext(SOSContext);
  if (!ctx) {
    throw new Error('useSOS must be used within an SOSProvider');
  }
  return ctx;
}

export default SOSContext;
