import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { getTemplate } from '../config/templates';
import { pickLook } from '../config/looks';
import { pruneMedia } from '../utils/mediaStore';
import { EVENTS_KEY, LOOKS_KEY, keyFor, readStored, removeStored, useStored, writeStored } from './storage';
import { migrateLegacyData } from './migrate';

const ACTIVE_KEY = 'spin_active_event';
const KINDS = ['participants', 'prizes', 'winners', 'settings'];

const StoreContext = createContext();

export const useStore = () => useContext(StoreContext);

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const eventData = (eventId, kind) => readStored(keyFor(eventId, kind), kind);

// Removes uploaded files that no event or saved template refers to anymore.
const cleanUpMedia = () => {
  const refs = readStored(EVENTS_KEY, 'events').flatMap(({ id }) => {
    const { backgroundUrl, logoUrl } = eventData(id, 'settings');
    return [backgroundUrl, logoUrl, ...eventData(id, 'prizes').map((p) => p.image)];
  });
  for (const { look } of readStored(LOOKS_KEY, 'looks')) refs.push(look.backgroundUrl, look.logoUrl);
  pruneMedia(refs).catch(console.error);
};

migrateLegacyData();

// `eventId` pins the provider to one event (the spin screen); without it, the event last opened
// in this browser is used. Each tab keeps its own choice.
export const StoreProvider = ({ eventId, children }) => {
  const [events, setEvents] = useStored(EVENTS_KEY, 'events');
  const [looks, setLooks] = useStored(LOOKS_KEY, 'looks');
  const [chosenId, setChosenId] = useState(() => window.localStorage.getItem(ACTIVE_KEY));

  const currentEvent = events.find((e) => e.id === (eventId ?? chosenId)) || null;
  const id = currentEvent?.id;

  const [participants, setParticipants] = useStored(id && keyFor(id, 'participants'), 'participants');
  const [prizes, setPrizes] = useStored(id && keyFor(id, 'prizes'), 'prizes');
  const [winners, setWinners] = useStored(id && keyFor(id, 'winners'), 'winners');
  const [settings, setSettings] = useStored(id && keyFor(id, 'settings'), 'settings');

  const selectEvent = useCallback((nextId) => {
    window.localStorage.setItem(ACTIVE_KEY, nextId);
    setChosenId(nextId);
  }, []);

  const addEvent = useCallback((event, data) => {
    const created = { ...event, id: newId(), createdAt: new Date().toISOString() };
    for (const [kind, value] of Object.entries(data)) writeStored(keyFor(created.id, kind), value);
    setEvents((prev) => [...prev, created]);
    return created;
  }, [setEvents]);

  const createEvent = useCallback((templateId, name, look) => {
    const created = addEvent({ name, template: templateId }, { settings: { ...getTemplate(templateId).settings, ...look } });
    selectEvent(created.id);
    return created;
  }, [addEvent, selectEvent]);

  // Copies the setup only. Participants and winners belong to one particular day.
  const duplicateEvent = useCallback((event, name) => addEvent(
    { name, template: event.template },
    { settings: eventData(event.id, 'settings'), prizes: eventData(event.id, 'prizes') },
  ), [addEvent]);

  const renameEvent = useCallback((targetId, name) => {
    setEvents((prev) => prev.map((e) => (e.id === targetId ? { ...e, name } : e)));
  }, [setEvents]);

  const deleteEvent = useCallback((targetId) => {
    setEvents((prev) => prev.filter((e) => e.id !== targetId));
    for (const kind of KINDS) removeStored(keyFor(targetId, kind));
    cleanUpMedia();
  }, [setEvents]);

  // A template saved under an existing name replaces it. Returns false when storage is full.
  const saveLook = useCallback((name, settings) => setLooks((prev) => {
    const saved = { id: prev.find((l) => l.name === name)?.id ?? newId(), name, look: pickLook(settings) };
    return [...prev.filter((l) => l.id !== saved.id), saved];
  }), [setLooks]);

  // Its uploaded files stay until the next clean-up: an open draft may be using them.
  const deleteLook = useCallback((lookId) => setLooks((prev) => prev.filter((l) => l.id !== lookId)), [setLooks]);

  const value = useMemo(() => ({
    events, currentEvent, selectEvent, createEvent, duplicateEvent, renameEvent, deleteEvent, cleanUpMedia,
    looks, saveLook, deleteLook,
    participants, setParticipants,
    prizes, setPrizes,
    winners, setWinners,
    settings, setSettings,
  }), [
    events, currentEvent, selectEvent, createEvent, duplicateEvent, renameEvent, deleteEvent, looks, saveLook, deleteLook,
    participants, setParticipants, prizes, setPrizes, winners, setWinners, settings, setSettings,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};
