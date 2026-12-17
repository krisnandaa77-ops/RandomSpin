import { useSyncExternalStore } from 'react';
import { api } from './api';
import { CLOUD } from './config';

// Who is using the app: { role: 'team' | 'operator' | null, name, owner, eventId, ... }.
// `state` is 'loading', 'ready' or 'offline'.
let session = { state: 'loading', role: null };
const listeners = new Set();
const set = (next) => {
  session = next;
  listeners.forEach((listener) => listener());
};

let request = null;
export const loadSession = () => {
  request ??= api('GET', 'me')
    .then((me) => set({ state: 'ready', ...me }), () => set({ state: 'offline', role: null }))
    .finally(() => { request = null; });
  return request;
};

export const useSession = () => useSyncExternalStore((listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
}, () => session);

// Without a server there are no roles; whoever knows the PIN may do everything.
export const useIsTeam = () => useSession().role === 'team' || !CLOUD;

export const signOut = async () => {
  await api('POST', 'logout', {}).catch(() => {});
  window.location.assign('/admin');
};
