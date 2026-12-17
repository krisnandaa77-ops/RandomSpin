import { useEffect, useState } from 'react';
import { resolveMedia, isMediaRef } from '../utils/mediaStore';

// Returns { url, isVideo }, undefined while an upload is still loading, or null when there is
// nothing to show (no reference, or the file is gone from this browser).
export function useMedia(ref) {
  const [loaded, setLoaded] = useState({ ref: null, media: undefined });

  useEffect(() => {
    let active = true;
    resolveMedia(ref)
      .catch((error) => { console.error(error); return null; })
      .then((media) => { if (active) setLoaded({ ref, media }); });
    return () => { active = false; };
  }, [ref]);

  if (!ref) return null;
  if (loaded.ref === ref) return loaded.media;
  return isMediaRef(ref) ? undefined : null;
}
