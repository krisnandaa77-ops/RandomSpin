// Per-event settings: defaults, validation and conversion of older saves.
import { STAGE_THEMES, THEME_ALIASES, DEFAULT_THEME } from './stageThemes';

export const DEFAULT_SETTINGS = {
  title: 'UNDIAN DOORPRIZE',
  spinDuration: 5,
  allowDuplicate: false,

  useBib: false, // participants have a BIB number next to their name
  drawMode: 'prize', // 'prize' = one spin per prize | 'session' = all prizes of a session in one spin

  theme: DEFAULT_THEME, // see config/stageThemes.js
  font: '', // see config/stageFonts.js, '' = the theme's own
  progressStyle: 'bar', // 'bar' | 'runner'
  numbered: false, // show 1, 2, 3... in front of the winners
  gridColumns: 0, // 0 = automatic

  // Screen: 'auto' follows the browser window, 'custom' uses screenWidth x screenHeight.
  screenMode: 'auto',
  screenWidth: 1920,
  screenHeight: 1080,
  screenFit: 'fit', // 'fit' = scale to the window | 'native' = 1:1 pixels from the top-left corner

  // Media: '' = the theme's own, 'idb:<id>' = uploaded file, or a data:/http URL (older saves).
  backgroundUrl: '',
  backgroundFit: 'cover', // 'cover' | 'contain' | 'fill'
  backgroundPosition: 'center',
  backgroundBlur: 0,
  overlayOpacity: 0,
  logoUrl: '', // additionally 'none' = no logo

  // Colours: '' = follow the theme.
  colorMain: '', // panels, signs and accents
  colorBase: '', // behind everything
  slotBg: '',
  slotText: '',
  slotBorder: '',
  titleColor: '',
  prizeTextColor: '',
  btnColor: '',
};

export const COLOR_KEYS = ['colorMain', 'colorBase', 'slotBg', 'slotText', 'slotBorder', 'titleColor', 'prizeTextColor', 'btnColor'];

export const MIN_SCREEN = 64;
export const MAX_SCREEN = 16384;

export const isValidScreenSide = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= MIN_SCREEN && n <= MAX_SCREEN;
};

export const SCREEN_PRESETS = [
  { label: 'Full HD 16:9', width: 1920, height: 1080 },
  { label: 'Proyektor 4:3', width: 1024, height: 768 },
  { label: 'Ultrawide 21:9', width: 2560, height: 1080 },
  { label: 'LED memanjang', width: 3840, height: 1080 },
  { label: 'Banner LED', width: 1920, height: 480 },
  { label: 'Persegi', width: 1080, height: 1080 },
  { label: 'Videotron tegak', width: 768, height: 1024 },
  { label: 'Standing 9:16', width: 1080, height: 1920 },
  { label: 'LED tiang', width: 512, height: 1024 },
];

export const normalizeSettings = (saved) => {
  const next = { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (THEME_ALIASES[next.theme]) {
    next.theme = THEME_ALIASES[next.theme];
    if (!next.backgroundUrl) Object.assign(next, STAGE_THEMES[next.theme].veil);
  }
  if (!STAGE_THEMES[next.theme]) next.theme = DEFAULT_THEME;
  if (next.screenMode !== 'custom') next.screenMode = 'auto';
  if (!isValidScreenSide(next.screenWidth)) next.screenWidth = DEFAULT_SETTINGS.screenWidth;
  if (!isValidScreenSide(next.screenHeight)) next.screenHeight = DEFAULT_SETTINGS.screenHeight;
  return next;
};

// Colours that used to be stored as explicit defaults, before '' meant "follow the theme".
const LEGACY_COLORS = {
  titleColor: ['#ffffff', '#fbbf24'],
  prizeTextColor: ['#ffffff', '#fbbf24'],
  slotText: ['#ffffff'],
  slotBg: ['rgba(30, 41, 59, 0.8)'],
  slotBorder: ['rgba(255, 255, 255, 0.2)'],
  btnColor: ['#10b981'],
};

// Settings saved before events existed. They all belonged to the Merdeka Run look.
export const convertLegacySettings = (saved) => {
  const next = { overlayOpacity: 0.4, backgroundBlur: 8, ...saved };
  if (next.screenMode === 'portrait') {
    Object.assign(next, { screenMode: 'custom', screenWidth: 768, screenHeight: 1024 });
  }
  for (const [key, values] of Object.entries(LEGACY_COLORS)) {
    if (values.includes(next[key])) next[key] = '';
  }
  delete next.spinShadowColor;
  delete next.columns;
  delete next.activeSession;
  return next;
};
