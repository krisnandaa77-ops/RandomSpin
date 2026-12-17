import { convertLegacySettings, normalizeSettings } from '../config/settings';
import { getTemplate } from '../config/templates';
import { EVENTS_KEY, LEGACY_EVENT_ID, keyFor } from './storage';

const read = (key) => {
  try {
    return JSON.parse(window.localStorage.getItem(key));
  } catch {
    return null;
  }
};

// Whatever was set up before events existed becomes the first event. Runs once per browser.
const migrate = () => {
  if (window.localStorage.getItem(EVENTS_KEY) !== null) return;

  const participants = read('spin_participants') || [];
  const prizes = read('spin_prizes') || [];
  const winners = read('spin_winners') || [];
  const saved = read('spin_settings');
  const customised = saved && (saved.backgroundUrl || saved.logoUrl || (saved.title && saved.title !== 'UNDIAN DOORPRIZE'));

  const events = [];
  if (participants.length || prizes.length || winners.length || customised) {
    const useBib = [...participants, ...winners].some((p) => p?.bibNumber);
    const template = getTemplate(useBib ? 'run' : 'raffle');
    const { theme, progressStyle } = template.settings;
    const look = useBib || saved?.backgroundUrl ? {} : { overlayOpacity: 0, backgroundBlur: 0 };
    const settings = normalizeSettings({ ...convertLegacySettings(saved || {}), ...look, theme, progressStyle, useBib });
    if (saved?.adminPin) window.localStorage.setItem('spin_admin_pin', saved.adminPin);
    window.localStorage.setItem(keyFor(LEGACY_EVENT_ID, 'settings'), JSON.stringify(settings));
    events.push({ id: LEGACY_EVENT_ID, name: template.name, template: template.id, createdAt: new Date().toISOString() });
    window.localStorage.setItem('spin_active_event', LEGACY_EVENT_ID);
  }
  window.localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
};

export const migrateLegacyData = () => {
  try {
    migrate();
  } catch (error) {
    console.error(error); // storage blocked or full; the app still runs, starting without events
  }
};
