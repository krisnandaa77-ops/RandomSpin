// Default settings + helpers shared by the store, the admin page and the spin stage.

export const DEFAULT_SETTINGS = {
  activeSession: 'Sesi 1',
  spinDuration: 5,
  columns: 1, // legacy field, superseded by gridColumns
  gridColumns: 0, // 0 = automatic
  title: 'UNDIAN DOORPRIZE',
  allowDuplicate: false,

  // Screen: 'auto' follows the browser window, 'custom' uses screenWidth x screenHeight.
  screenMode: 'auto',
  screenWidth: 1920,
  screenHeight: 1080,
  screenFit: 'fit', // 'fit' = scale to the window | 'native' = 1:1 pixels from the top-left corner

  // Media: '' = built-in default, 'idb:<id>' = uploaded file, or a data:/http URL (older saves).
  backgroundUrl: '',
  backgroundFit: 'cover', // 'cover' | 'contain' | 'fill'
  backgroundPosition: 'center',
  backgroundBlur: 8,
  overlayOpacity: 0.4,
  logoUrl: '', // additionally 'none' = no logo

  titleColor: '#ffffff',
  slotBg: 'rgba(30, 41, 59, 0.8)',
  slotBorder: 'rgba(255, 255, 255, 0.2)',
  slotText: '#ffffff',
  btnColor: '#10b981',
  prizeTextColor: '#ffffff',
  spinShadowColor: '#000000',
};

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

// Fills in missing fields and converts settings saved by older versions.
export const normalizeSettings = (saved) => {
  const next = { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };

  if (next.screenMode === 'portrait') {
    next.screenMode = 'custom';
    next.screenWidth = 768;
    next.screenHeight = 1024;
  } else if (next.screenMode !== 'custom') {
    next.screenMode = 'auto';
  }
  if (!isValidScreenSide(next.screenWidth)) next.screenWidth = DEFAULT_SETTINGS.screenWidth;
  if (!isValidScreenSide(next.screenHeight)) next.screenHeight = DEFAULT_SETTINGS.screenHeight;

  // Earlier versions defaulted title/prize text to amber; untouched pickers get the white default.
  if (next.titleColor === '#fbbf24') next.titleColor = '#ffffff';
  if (next.prizeTextColor === '#fbbf24') next.prizeTextColor = '#ffffff';
  return next;
};
