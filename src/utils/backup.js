import { isMediaRef, readMedia, saveMedia } from './mediaStore';

// A backup is one file: a marker, the length of the description, the description (JSON), and then
// every picture and video one after another.
const MARKER = 'SPINTHEWINNER1\n';

const refsIn = ({ settings, prizes }) => [settings?.backgroundUrl, settings?.logoUrl, ...(prizes || []).map((p) => p.image)];

// `events` is a list of { event, settings, prizes, participants, winners }.
export const makeBackup = async (events, looks) => {
  const refs = new Set([...events.flatMap(refsIn), ...looks.flatMap(({ look }) => [look.backgroundUrl, look.logoUrl])].filter(isMediaRef));
  const files = [];
  const blobs = [];
  for (const ref of refs) {
    const blob = await readMedia(ref);
    if (!blob) continue;
    files.push({ ref, type: blob.type, size: blob.size });
    blobs.push(blob);
  }
  const text = new TextEncoder().encode(JSON.stringify({ events, looks, files }));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, text.length);
  return new Blob([MARKER, length, text, ...blobs], { type: 'application/octet-stream' });
};

const VALID_ID = /^[A-Za-z0-9._-]{1,64}$/;
const newId = () => `i-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// Stores the files of a backup here and returns its events and templates, ready to be added.
export const readBackup = async (file, onProgress = () => {}) => {
  const start = MARKER.length + 4;
  if (await file.slice(0, MARKER.length).text() !== MARKER) throw new Error('not-a-backup');
  const length = new DataView(await file.slice(MARKER.length, start).arrayBuffer()).getUint32(0);
  const { events, looks, files } = JSON.parse(await file.slice(start, start + length).text());

  const moved = new Map();
  let offset = start + length;
  for (const [i, { ref, type, size }] of files.entries()) {
    onProgress(i, files.length);
    moved.set(ref, await saveMedia(file.slice(offset, offset + size, type)));
    offset += size;
  }
  const move = async (ref) => {
    if (!ref) return ref;
    if (isMediaRef(ref)) return moved.get(ref) ?? '';
    // Pictures from before uploads had a store of their own are written out in the data itself.
    if (ref.startsWith('data:')) return saveMedia(await (await fetch(ref)).blob());
    return ref;
  };
  const moveLook = async (look) => ({ ...look, backgroundUrl: await move(look.backgroundUrl), logoUrl: await move(look.logoUrl) });

  const ready = [];
  for (const { event, settings, prizes, participants, winners } of events) {
    // Very old entries can have ids the server doesn't take.
    const ids = new Map();
    const idOf = (id) => {
      if (VALID_ID.test(String(id ?? ''))) return id;
      if (!ids.has(id)) ids.set(id, newId());
      return ids.get(id);
    };
    const movedPrizes = [];
    for (const prize of prizes) movedPrizes.push({ ...prize, id: idOf(prize.id), image: await move(prize.image) });
    ready.push({
      event,
      settings: await moveLook(settings),
      prizes: movedPrizes,
      participants: participants.map((p) => ({ ...p, id: idOf(p.id) })),
      winners: winners.map((w) => ({ ...w, id: idOf(w.id), participantId: idOf(w.participantId), prizeId: idOf(w.prizeId) })),
    });
  }
  const readyLooks = [];
  for (const saved of looks) readyLooks.push({ ...saved, look: await moveLook(saved.look) });
  return { events: ready, looks: readyLooks };
};

export const download = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(/[\\/:*?"<>|]/g, '-');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
