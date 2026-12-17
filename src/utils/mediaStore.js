// Uploaded backgrounds/logos live in IndexedDB as raw files. localStorage only holds a short
// 'idb:<id>' reference, so large photos and looping videos don't eat its ~5 MB quota.

const DB_NAME = 'spin_media';
const STORE = 'files';
const PREFIX = 'idb:';

export const isMediaRef = (ref) => typeof ref === 'string' && ref.startsWith(PREFIX);

const isVideoUrl = (url) => url.startsWith('data:video/') || /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);

let dbPromise = null;
const openDb = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
};

const run = async (mode, action) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
};

const fresh = new Set(); // uploaded since this page was loaded, possibly not saved to an event yet

export const saveMedia = async (file) => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await run('readwrite', (store) => store.put({ blob: file, type: file.type, name: file.name }, id));
  fresh.add(id);
  // Ask the browser not to evict the files when disk space runs low.
  navigator.storage?.persist?.().catch(() => {});
  return PREFIX + id;
};

// Deletes stored files that aren't in `refs` (replaced uploads, drafts abandoned earlier).
export const pruneMedia = async (refs) => {
  const keep = new Set(refs.filter(isMediaRef).map((ref) => ref.slice(PREFIX.length)));
  const ids = await run('readonly', (store) => store.getAllKeys());
  for (const id of ids) {
    if (!keep.has(id) && !fresh.has(id)) await run('readwrite', (store) => store.delete(id));
  }
};

const resolved = new Map(); // ref -> Promise<{ url, isVideo } | null>

export const resolveMedia = (ref) => {
  if (!isMediaRef(ref)) return Promise.resolve(ref ? { url: ref, isVideo: isVideoUrl(ref) } : null);
  if (!resolved.has(ref)) {
    const promise = run('readonly', (store) => store.get(ref.slice(PREFIX.length)))
      .then((record) => (record
        ? { url: URL.createObjectURL(record.blob), isVideo: record.type.startsWith('video/') }
        : null));
    promise.then((media) => { if (!media) resolved.delete(ref); }, () => resolved.delete(ref));
    resolved.set(ref, promise);
  }
  return resolved.get(ref);
};

// Rejects when the browser can't actually display the file (e.g. HEIC photos, unsupported codecs).
export const checkPlayable = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const isVideo = file.type.startsWith('video/');
  const el = isVideo ? document.createElement('video') : new Image();
  const finish = (callback) => () => { URL.revokeObjectURL(url); callback(); };
  const fail = finish(() => reject(new Error('unsupported')));
  el.onerror = fail;
  if (isVideo) {
    el.muted = true;
    el.preload = 'auto';
    // videoWidth is 0 when only the audio track could be decoded.
    el.onloadeddata = () => (el.videoWidth > 0 ? finish(resolve)() : fail());
  } else {
    el.onload = finish(resolve);
  }
  el.src = url;
});
