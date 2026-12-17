import bgRunLandscape from '../assets/bg-landscape.png';
import bgRunPortrait from '../assets/bg-potrait.png';
import bgCfd from '../assets/bg-cfd.svg';
import bgPlain from '../assets/bg-plain.svg';
import logoRun from '../assets/logo-cellular-world.png';
import logoDark from '../assets/logo-cw-dark.png';
import logoLight from '../assets/logo-cw-light.png';

// Looks for the spin stage. Colours live in styles/spin.css under [data-theme].
// `veil` is the layer between background and content; `colors` only seeds the colour pickers.
export const STAGE_THEMES = {
  run: {
    label: 'Merdeka Run',
    background: { landscape: bgRunLandscape, portrait: bgRunPortrait },
    logo: logoRun,
    light: false,
    veil: { overlayOpacity: 0.4, backgroundBlur: 8 },
    colors: { titleColor: '#ffffff', prizeTextColor: '#ffffff', slotText: '#ffffff', slotBg: '#0f172a', slotBorder: '#ffffff', spinShadowColor: '#000000', btnColor: '#0c8f63' },
  },
  cfd: {
    label: 'CFD pagi',
    background: { landscape: bgCfd, portrait: bgCfd },
    logo: logoDark,
    light: true,
    veil: { overlayOpacity: 0, backgroundBlur: 0 },
    colors: { titleColor: '#2b1216', prizeTextColor: '#2b1216', slotText: '#2b1216', slotBg: '#ffffff', slotBorder: '#ffffff', spinShadowColor: '#5b3a1e', btnColor: '#b3122f' },
  },
  plain: {
    label: 'Polos',
    background: { landscape: bgPlain, portrait: bgPlain },
    logo: logoLight,
    light: false,
    veil: { overlayOpacity: 0, backgroundBlur: 0 },
    colors: { titleColor: '#fff8f5', prizeTextColor: '#fff8f5', slotText: '#fff8f5', slotBg: '#3a1a20', slotBorder: '#8a5a60', spinShadowColor: '#000000', btnColor: '#c8203c' },
  },
};

export const getTheme = (id) => STAGE_THEMES[id] || STAGE_THEMES.plain;
