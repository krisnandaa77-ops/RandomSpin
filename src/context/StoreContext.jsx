import React, { createContext, useContext, useEffect, useState } from 'react';
import { normalizeSettings } from '../config/settings';

const StoreContext = createContext();

export const useStore = () => {
  return useContext(StoreContext);
};

const identity = (value) => value;

// Hook for localStorage. `normalize` runs on everything read back from storage.
function useLocalStorage(key, initialValue, normalize = identity) {
  const [value, setValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return normalize(item ? JSON.parse(item) : initialValue);
    } catch (error) {
      console.error(error);
      return normalize(initialValue);
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(error);
    }
  }, [key, value]);

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === key && e.newValue !== null) {
        try {
          setValue(normalize(JSON.parse(e.newValue)));
        } catch (error) {
          console.error(error);
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [key, normalize]);

  return [value, setValue];
}

export const StoreProvider = ({ children }) => {
  const [participants, setParticipants] = useLocalStorage('spin_participants', []);
  const [prizes, setPrizes] = useLocalStorage('spin_prizes', []);
  const [winners, setWinners] = useLocalStorage('spin_winners', []);
  const [settings, setSettings] = useLocalStorage('spin_settings', null, normalizeSettings);

  const value = {
    participants, setParticipants,
    prizes, setPrizes,
    winners, setWinners,
    settings, setSettings
  };

  return (
    <StoreContext.Provider value={value}>
      {children}
    </StoreContext.Provider>
  );
};
