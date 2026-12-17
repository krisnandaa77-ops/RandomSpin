import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { useToast } from '../components/Toast';
import { DEFAULT_SETTINGS, MIN_SCREEN, MAX_SCREEN, isValidScreenSide } from '../config/settings';

// Unsaved edits per event. The rules page and the design page work on the same draft, and it
// survives a visit to any other page.
const drafts = new Map();

// `draft` is the saved settings plus the edits, with the event's name as `eventName`.
export const useSettingsDraft = () => {
  const { currentEvent, renameEvent, settings, setSettings, cleanUpMedia } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [edits, setEdits] = useState(() => drafts.get(currentEvent.id) || {});

  const saved = { ...settings, eventName: currentEvent.name };
  const draft = { ...saved, ...edits };
  const dirty = Object.keys(edits).some((key) => edits[key] !== saved[key]);
  const sizeValid = isValidScreenSide(draft.screenWidth) && isValidScreenSide(draft.screenHeight);

  useEffect(() => { drafts.set(currentEvent.id, edits); }, [currentEvent.id, edits]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (patch) => setEdits((prev) => ({ ...prev, ...patch }));
  const discard = () => setEdits({});

  const save = () => {
    if (draft.screenMode === 'custom' && !sizeValid) {
      navigate('/admin/design?bagian=layar', { replace: true });
      toast.error(`Lebar dan tinggi layar harus angka bulat ${MIN_SCREEN} sampai ${MAX_SCREEN}.`, { title: 'Ukuran layar belum benar' });
      return;
    }
    const { eventName, ...next } = draft;
    next.spinDuration = Math.max(1, Number(next.spinDuration) || DEFAULT_SETTINGS.spinDuration);
    for (const side of ['screenWidth', 'screenHeight']) {
      if (!isValidScreenSide(next[side])) next[side] = settings[side];
    }
    if (!setSettings(next)) return; // the storage error is reported globally
    if (eventName.trim()) renameEvent(currentEvent.id, eventName.trim());
    setEdits({});
    cleanUpMedia();
    toast.success('Perubahan disimpan');
  };

  return { saved, draft, dirty, sizeValid, update, discard, save };
};
