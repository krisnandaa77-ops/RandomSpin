import { COLOR_KEYS, normalizeSettings } from './settings';
import { STAGE_THEMES, getTheme } from './stageThemes';
import { inkOn } from '../utils/color';

// A "look" is the part of the settings that decides how the stage looks, as opposed to the rules
// of the draw and the size of the screen. Saved templates ("Template saya") store exactly this.
const LOOK_KEYS = [
  'theme', 'font', 'progressStyle', ...COLOR_KEYS,
  'backgroundUrl', 'backgroundFit', 'backgroundPosition', 'backgroundBlur', 'overlayOpacity', 'logoUrl',
];

export const pickLook = (settings) => Object.fromEntries(LOOK_KEYS.map((key) => [key, settings[key]]));

// Saved looks may be older than the current themes.
export const normalizeLook = (look) => pickLook(normalizeSettings(look));

export const sameLook = (a, b) => LOOK_KEYS.every((key) => a[key] === b[key]);

const noColors = Object.fromEntries(COLOR_KEYS.map((key) => [key, '']));

export const paletteColors = (palette) => ({ ...noColors, ...palette?.colors });

// Switches to a built-in look. An uploaded logo and background stay, they belong to the event.
export const themeLook = (id, settings) => ({
  theme: id,
  font: '',
  progressStyle: STAGE_THEMES[id].progressStyle,
  ...noColors,
  ...(settings?.backgroundUrl ? {} : STAGE_THEMES[id].veil),
});

// The colours the stage ends up showing, for the colour pickers. Text without a colour of its own
// adapts to the surface behind it, see colorVars in pages/spin/SpinStage.jsx.
export const shownColors = (look) => {
  const { colors, logoOn } = getTheme(look.theme);
  const textOn = (key, surface) => look[key] || (look[surface] ? inkOn(look[surface]) : colors[key]);
  return {
    ...Object.fromEntries(COLOR_KEYS.map((key) => [key, look[key] || colors[key]])),
    titleColor: textOn('titleColor', logoOn),
    prizeTextColor: textOn('prizeTextColor', look.theme === 'bib' ? 'colorBase' : 'colorMain'),
    slotText: textOn('slotText', 'slotBg'),
  };
};
