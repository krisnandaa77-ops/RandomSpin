import { useCallback, useSyncExternalStore } from 'react';
import { normalizeSettings } from '../config/settings';
import { normalizeLook } from '../config/looks';

// Small observable wrapper around localStorage, kept in sync between browser tabs.

const EMPTY = Object.freeze([]);
const list = (value) => (Array.isArray(value) ? value : EMPTY);

const NORMALIZE = {
  events: list,
  participants: list,
  prizes: list,
  winners: list,
  settings: normalizeSettings,
  looks: (value) => list(value).map((saved) => ({ ...saved, look: normalizeLook(saved.look) })),
};

export const STORAGE_ERROR = 'spin-storage-error';
export const EVENTS_KEY = 'spin_events';
export const LOOKS_KEY = 'spin_templates'; // the user's own stage templates, shared by all events

// Data from before events existed lives on under its old keys, as this event.
export const LEGACY_EVENT_ID = 'utama';

export const keyFor = (eventId, kind) => (eventId === LEGACY_EVENT_ID ? `spin_${kind}` : `spin_${eventId}_${kind}`);

const cache = new Map();
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const readStored = (key, kind) => {
  if (!cache.has(key)) {
    let value = null;
    try {
      value = JSON.parse(window.localStorage.getItem(key));
    } catch (error) {
      console.error(error);
    }
    cache.set(key, NORMALIZE[kind](value));
  }
  return cache.get(key);
};

// Returns false when the browser refused to store the value (usually: storage is full).
export const writeStored = (key, value) => {
  cache.set(key, value);
  let ok = true;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(error);
    ok = false;
    window.dispatchEvent(new Event(STORAGE_ERROR));
  }
  notify();
  return ok;
};

export const removeStored = (key) => {
  cache.delete(key);
  window.localStorage.removeItem(key);
  notify();
};

window.addEventListener('storage', (event) => {
  if (event.key === null) cache.clear();
  else if (!cache.delete(event.key)) return;
  notify();
});

// Like useState, but shared and persisted. A null key reads as empty.
export const useStored = (key, kind) => {
  const value = useSyncExternalStore(subscribe, () => readStored(key ?? `none:${kind}`, kind));
  const setValue = useCallback((next) => {
    if (!key) return false;
    return writeStored(key, typeof next === 'function' ? next(readStored(key, kind)) : next);
  }, [key, kind]);
  return [value, setValue];
};
