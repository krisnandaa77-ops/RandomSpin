// Keeps this tab in step with the server.
//
// The tab works on its own copy, so nothing on screen waits for the network. Every change becomes
// an entry in the outbox; a short request every few seconds delivers the outbox and brings back
// what others changed. Without a connection the outbox simply grows until the next success. It is
// also written to localStorage, so it survives a closed tab: the next tab picks it up.

import { useSyncExternalStore } from 'react';
import { EVENTS_KEY, LOOKS_KEY, keyFor, keyInfo, putRemote, readStored, setWriteListener } from '../context/storage';
import { api } from './api';

const TEAM_SPACE = '*';
const LISTS = ['participants', 'prizes', 'winners'];
const TAB = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
const OUTBOX = 'spin_outbox_';
const MAX_PER_OP = 2000; // entries
const MAX_PER_REQUEST = 4000;
const WAIT = { active: 2000, hidden: 6000, offline: 3000, outbox: 80 };
const TURN_TIMEOUT = 5000;

let outbox = [];
let revisions = {}; // event id -> revision this tab has
const positions = new Map(); // 'event:kind' -> Map(entry id -> position)
let only = null; // the one event this tab works on, null = all events of the team
let viewing = null;
let turn = null; // 'take' while this tab draws, 'release' until the server knows it is done
let importing = false;

let status = { started: false, loaded: false, online: true, pending: 0, drawing: null, signedOut: false, rejected: 0 };
const listeners = new Set();
const setStatus = (patch) => {
  if (Object.entries(patch).every(([key, value]) => status[key] === value)) return;
  status = { ...status, ...patch };
  listeners.forEach((listener) => listener());
};
export const useSync = () => useSyncExternalStore((listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
}, () => status);

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('spin') : null;

// ----- Outbox -----

const persist = () => {
  setStatus({ pending: outbox.length });
  try {
    if (outbox.length) window.localStorage.setItem(OUTBOX + TAB, JSON.stringify(outbox));
    else window.localStorage.removeItem(OUTBOX + TAB);
  } catch (error) {
    console.error(error); // it still goes out as long as this tab stays open
  }
};

const queue = (event, kind, data) => {
  outbox.push({ id: `${TAB}-${Math.random().toString(36).slice(2)}`, event, kind, ...(importing && { imported: true }), ...data });
};

// Each tab holds a lock as long as it lives. An outbox without one was left by a closed tab.
const adoptOutboxes = async () => {
  const collect = (alive) => {
    for (const key of Object.keys(window.localStorage)) {
      if (!key.startsWith(OUTBOX) || alive.has(key.slice(OUTBOX.length))) continue;
      try {
        outbox.unshift(...JSON.parse(window.localStorage.getItem(key)));
      } catch (error) {
        console.error(error);
      }
      window.localStorage.removeItem(key);
    }
    persist();
  };
  if (!navigator.locks) {
    collect(new Set([TAB]));
    return;
  }
  await new Promise((held) => {
    navigator.locks.request(`spin-tab:${TAB}`, () => { held(); return new Promise(() => {}); });
  });
  await navigator.locks.request('spin-adopt', async () => {
    const { held } = await navigator.locks.query();
    collect(new Set(held.map(({ name }) => name.replace('spin-tab:', ''))));
  });
};

// ----- What changed here -----

const positionsOf = (event, kind) => {
  const key = `${event}:${kind}`;
  if (!positions.has(key)) positions.set(key, new Map());
  return positions.get(key);
};

// New entries get a position between their neighbours, so a replaced winner keeps their place.
const queueListChange = (event, kind, prev = [], next) => {
  const known = positionsOf(event, kind);
  const before = new Map(prev.map((entry) => [String(entry.id), entry]));
  const up = [];
  let last = 0;
  for (let i = 0; i < next.length; i++) {
    const id = String(next[i].id);
    if (known.has(id) && before.has(id)) {
      last = known.get(id);
      if (before.get(id) !== next[i] && JSON.stringify(before.get(id)) !== JSON.stringify(next[i])) up.push([last, next[i]]);
      continue;
    }
    let end = i;
    while (end < next.length && !(known.has(String(next[end].id)) && before.has(String(next[end].id)))) end++;
    const ceiling = end < next.length ? known.get(String(next[end].id)) : null;
    const step = ceiling === null ? 1 : (ceiling - last) / (end - i + 1);
    for (; i < end; i++) {
      last += step;
      known.set(String(next[i].id), last);
      up.push([last, next[i]]);
    }
    i--;
  }
  const staying = new Set(next.map((entry) => String(entry.id)));
  const del = [...before.keys()].filter((id) => !staying.has(id));
  del.forEach((id) => known.delete(id));

  if (up.length <= MAX_PER_OP) {
    if (up.length || del.length) queue(event, kind, { up, del });
    return;
  }
  for (let i = 0; i < up.length; i += MAX_PER_OP) queue(event, kind, { up: up.slice(i, i + MAX_PER_OP), del: i === 0 ? del : [] });
};

const queueEventChange = (prev = [], next) => {
  const before = new Map(prev.map((event) => [event.id, event]));
  for (const event of next) {
    const old = before.get(event.id);
    before.delete(event.id);
    if (!old) queue(event.id, 'create', { name: event.name, template: event.template, createdAt: event.createdAt });
    else if (old.name !== event.name) queue(event.id, 'event', { name: event.name });
  }
  for (const id of before.keys()) queue(id, 'drop', {});
};

setWriteListener((key, prev, next) => {
  const { event, kind } = keyInfo(key);
  if (kind === 'events') {
    queueEventChange(prev, next);
  } else if (kind === 'settings') {
    const patch = Object.fromEntries(Object.entries(next).filter(([name, value]) => prev?.[name] !== value));
    if (Object.keys(patch).length) queue(event, kind, { patch });
  } else {
    queueListChange(event, kind, prev, next);
  }
  persist();
  schedule();
});

export const whileImporting = (action) => {
  importing = true;
  try {
    return action();
  } finally {
    importing = false;
  }
};

// ----- What changed elsewhere. Own changes that are still in the outbox stay on top. -----

const byPosition = (known) => (a, b) => {
  const [x, y] = [String(a.id), String(b.id)];
  return known.get(x) - known.get(y) || (x < y ? -1 : 1);
};

const applyList = (key, kind, change) => {
  const { id: event, full } = change;
  const up = change.up[kind];
  const del = change.del[kind];
  if (!full && !up && !del) return;
  const known = positionsOf(event, kind);
  if (full) known.clear();
  const entries = new Map(full ? [] : readStored(key, kind).map((entry) => [String(entry.id), entry]));
  const put = ([position, entry]) => {
    entries.set(String(entry.id), entry);
    known.set(String(entry.id), position);
  };
  const remove = (id) => {
    entries.delete(id);
    known.delete(id);
  };
  up?.forEach(put);
  del?.forEach(remove);
  for (const op of outbox) {
    if (op.event !== event || op.kind !== kind) continue;
    op.up.forEach(put);
    op.del.forEach(remove);
  }
  putRemote(key, kind, [...entries.values()].sort(byPosition(known)));
};

const applySettings = (change) => {
  const incoming = change.up.settings?.[0][1];
  if (!incoming && !change.full) return;
  const patches = outbox.filter((op) => op.event === change.id && op.kind === 'settings').map((op) => op.patch);
  putRemote(keyFor(change.id, 'settings'), 'settings', Object.assign({}, incoming, ...patches));
};

const applyEvents = (changes, ids) => {
  const events = new Map(readStored(EVENTS_KEY, 'events').map((event) => [event.id, event]));
  for (const { event } of changes) if (event.id !== TEAM_SPACE) events.set(event.id, event);
  const alive = new Set(ids);
  for (const op of outbox) {
    if (op.kind === 'create') {
      alive.add(op.event);
      events.set(op.event, { id: op.event, name: op.name, template: op.template, createdAt: op.createdAt });
    } else if (op.kind === 'event' && events.has(op.event)) {
      events.set(op.event, { ...events.get(op.event), name: op.name });
    } else if (op.kind === 'drop') {
      alive.delete(op.event);
    }
  }
  const next = [...events.values()].filter((event) => alive.has(event.id)).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const now = readStored(EVENTS_KEY, 'events');
  if (next.length !== now.length || next.some((event, i) => JSON.stringify(event) !== JSON.stringify(now[i]))) putRemote(EVENTS_KEY, 'events', next);
};

const apply = ({ events: changes, ids }) => {
  for (const change of changes) {
    revisions[change.id] = change.rev;
    if (change.id === TEAM_SPACE) {
      applyList(LOOKS_KEY, 'looks', change);
      continue;
    }
    for (const kind of LISTS) applyList(keyFor(change.id, kind), kind, change);
    applySettings(change);
  }
  applyEvents(changes, ids);
};

// ----- The exchange -----

const nextBatch = () => {
  const batch = [];
  let size = 0;
  for (const op of outbox) {
    size += op.up?.length || 1;
    if (batch.length && size > MAX_PER_REQUEST) break;
    batch.push(op);
  }
  return batch;
};

const exchange = async () => {
  const batch = nextBatch();
  const asked = turn;
  let result;
  try {
    result = await api('POST', 'sync', { client: TAB, only, viewing, since: revisions, lock: asked, ops: batch }, { timeout: batch.length ? 45000 : 10000 });
  } catch (error) {
    if (error.status === 401) setStatus({ signedOut: true });
    else if (error.offline || !batch.length) setStatus({ online: false });
    else {
      // The server can't read this batch and never will. Drop it and start over from its copy.
      console.error(error, batch);
      outbox = outbox.slice(batch.length);
      revisions = {};
      persist();
      setStatus({ rejected: status.rejected + 1 });
    }
    return false;
  }

  const sent = new Set(batch.map((op) => op.id));
  outbox = outbox.filter((op) => !sent.has(op.id));
  if (asked === 'release' && turn === 'release') turn = null;
  persist();
  if (result.rejected.length) {
    revisions = {};
    if (result.rejected.some(({ reason }) => reason !== 'gone')) setStatus({ rejected: status.rejected + 1 });
  } else {
    apply(result);
  }
  setStatus({ online: true, loaded: status.loaded || !result.rejected.length, drawing: result.lock });
  if (batch.length) channel?.postMessage('changed');
  return true;
};

let running = null;
let following = null;
let timer;

// Resolves to whether the server was reached. Asked during an exchange, it waits for a new one.
const syncNow = () => {
  if (!running) {
    clearTimeout(timer);
    running = exchange().catch((error) => { console.error(error); return false; }).finally(() => { running = null; schedule(); });
    return running;
  }
  following ??= running.then(() => { following = null; return syncNow(); });
  return following;
};

function schedule() {
  clearTimeout(timer);
  if (!status.started || status.signedOut || running) return;
  const wait = !status.online ? WAIT.offline : outbox.length || Object.keys(revisions).length === 0 ? WAIT.outbox : document.hidden ? WAIT.hidden : WAIT.active;
  timer = setTimeout(syncNow, wait);
}

export const startSync = async (eventId = null) => {
  if (status.started) return;
  only = eventId;
  setStatus({ started: true });
  await adoptOutboxes();
  channel?.addEventListener('message', () => { if (!running) syncNow(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
  window.addEventListener('online', syncNow);
  window.addEventListener('offline', () => setStatus({ online: false }));
  window.addEventListener('beforeunload', (e) => { if (outbox.length) e.preventDefault(); });
  syncNow();
};

export const setViewing = (eventId) => {
  viewing = eventId;
};

// ----- One draw at a time -----

// Asks for the turn to draw, and fetches the latest data on the way. Gives { ok: true }, or
// { busy: name } when someone else is drawing. Without a connection the show goes on: { offline: true }.
export const takeTurn = async () => {
  turn = 'take';
  const reached = await Promise.race([
    syncNow(),
    new Promise((resolve) => setTimeout(resolve, status.online ? TURN_TIMEOUT : TURN_TIMEOUT / 4, false)),
  ]);
  if (!reached) return { offline: true };
  if (status.drawing?.mine) return { ok: true };
  turn = null;
  return { busy: status.drawing?.name || 'orang lain' };
};

export const endTurn = () => {
  if (turn !== 'take') return;
  turn = 'release';
  if (status.started) syncNow();
};
