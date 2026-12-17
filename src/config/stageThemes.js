import bgRunLandscape from '../assets/bg-landscape.png';
import bgRunPortrait from '../assets/bg-potrait.png';
import logoRun from '../assets/logo-cellular-world.png';
import logoDark from '../assets/logo-cw-dark.png';
import logoLight from '../assets/logo-cw-light.png';

// The looks of the spin stage. Each one has its own composition, slot shape, font and motion:
// CSS lives in styles/spin.css under [data-theme], decoration in pages/spin/StageDecor.jsx.
//
// colors   what the theme uses on its own; also seeds the colour pickers
// palettes ready-made colour sets; only what differs from `colors`
// veil     layer between an uploaded background and the content
// split    the prize gets a panel beside the winners on landscape screens, not only on wide ones
// logoOn   the colour the logo sits on, decides between the light and the dark logo
// shape    how solveGrid may size the winner slots, see utils/stageLayout.js
export const STAGE_THEMES = {
  bendera: {
    label: 'Merah Putih',
    description: 'Layar terbelah dua. Nama rata kiri berukuran raksasa, tanpa kotak.',
    font: 'futura',
    split: true,
    logoOn: 'colorMain',
    progressStyle: 'bar',
    veil: { overlayOpacity: 0, backgroundBlur: 0 },
    colors: { colorMain: '#c4122f', colorBase: '#ffffff', slotBg: '#ffffff', slotText: '#22090e', slotBorder: '#d9cdcd', titleColor: '#ffffff', prizeTextColor: '#ffffff', btnColor: '#ffffff' },
    palettes: [
      { name: 'Biru laut', colors: { colorMain: '#0b3d91' } },
      { name: 'Hijau', colors: { colorMain: '#0c6b4a' } },
      { name: 'Hitam emas', colors: { colorMain: '#f5b921', colorBase: '#17120a', slotBorder: '#4b3d1e' } },
    ],
    shape: {
      maxFont: { bib: 64, numbered: 70, name: 150 },
      maxSlotWidth: { bib: 4000, numbered: 4000, name: 4000 },
      aspect: [1.2, 60], padX: [2, 0.02, 12], air: 24,
    },
    confetti: ['#c4122f', '#ff5a6e', '#22090e', '#f5b921'],
  },
  bib: {
    label: 'Nomor Dada',
    description: 'Pemenang tampil sebagai nomor dada lari, dengan pelari melintasi layar.',
    font: 'saira',
    logoOn: 'colorBase',
    logo: logoRun,
    background: { landscape: bgRunLandscape, portrait: bgRunPortrait },
    progressStyle: 'runner',
    veil: { overlayOpacity: 0, backgroundBlur: 0 },
    colors: { colorMain: '#c8102e', colorBase: '#190509', slotBg: '#fffdf8', slotText: '#1a0a0d', slotBorder: '#e4d9d2', titleColor: '#ffffff', prizeTextColor: '#ffffff', btnColor: '#ffb020' },
    palettes: [
      { name: 'Biru malam', colors: { colorMain: '#1c5fd6', colorBase: '#06173a', btnColor: '#ffd23f' } },
      { name: 'Hutan', colors: { colorMain: '#0d7a55', colorBase: '#04211a', btnColor: '#ffd23f' } },
      { name: 'Senja', colors: { colorMain: '#8a2be0', colorBase: '#210a3d', btnColor: '#ff9a4d' } },
    ],
    shape: {
      ratios: [[3, 1], [2.4, 0.96], [1.8, 0.9], [1.3, 0.82]],
      maxFont: { bib: 62, numbered: 60, name: 120 },
      maxSlotWidth: { bib: 560, numbered: 620, name: 900 },
      aspect: [1.05, 3.4], padX: [6, 0.08, 30], air: 20, headEm: 0.72, tailEm: 0.3,
    },
    confetti: ['#c8102e', '#ffb020', '#ffffff', '#ff6a3d'],
  },
  lampu: {
    label: 'Papan Lampu',
    description: 'Papan bioskop berbingkai lampu. Kotak nama menyala satu per satu.',
    font: 'gothic',
    logoOn: 'colorBase',
    progressStyle: 'bar',
    veil: { overlayOpacity: 0, backgroundBlur: 0 },
    colors: { colorMain: '#b80f2a', colorBase: '#2b0611', slotBg: '#fff0c9', slotText: '#1d0b08', slotBorder: '#8a6a3a', titleColor: '#fff4dc', prizeTextColor: '#ffffff', btnColor: '#ffc24b' },
    palettes: [
      { name: 'Biru panggung', colors: { colorMain: '#2548c9', colorBase: '#091338' } },
      { name: 'Zamrud', colors: { colorMain: '#0c7350', colorBase: '#03241b' } },
      { name: 'Hitam emas', colors: { colorMain: '#8f6414', colorBase: '#14100b' } },
    ],
    shape: {
      ratios: [[1.7, 1], [1.35, 0.95], [1.1, 0.9]],
      maxFont: { bib: 76, numbered: 84, name: 190 },
      maxSlotWidth: { bib: 760, numbered: 900, name: 1300 },
      aspect: [1.1, 9], padX: [6, 0.05, 34], air: 30, fill: 0.86,
    },
    confetti: ['#ffc24b', '#ffe9b0', '#b80f2a', '#ffffff'],
  },
  kupon: {
    label: 'Kupon',
    description: 'Kupon kertas warna-warni dengan sobekan, ceria untuk acara siang hari.',
    font: 'lilita',
    logoOn: 'colorBase',
    progressStyle: 'bar',
    veil: { overlayOpacity: 0, backgroundBlur: 0 },
    colors: { colorMain: '#ffcb1f', colorBase: '#1458c4', slotBg: '#fff6c9', slotText: '#1b1033', slotBorder: '#8d84a3', titleColor: '#ffffff', prizeTextColor: '#1b1033', btnColor: '#d3152f' },
    palettes: [
      { name: 'Merah', colors: { colorBase: '#bd1230', btnColor: '#22090e' } },
      { name: 'Hijau', colors: { colorMain: '#ffe066', colorBase: '#0b6e4b' } },
      { name: 'Ungu', colors: { colorMain: '#ffb8d2', colorBase: '#5526ad', btnColor: '#d3154f' } },
    ],
    shape: {
      maxFont: { bib: 52, numbered: 50, name: 112 },
      maxSlotWidth: { bib: 640, numbered: 640, name: 1120 },
      aspect: [1.6, 7], padX: [6, 0.05, 26], air: 26, sideEm: 1.7,
    },
    confetti: ['#ffcb1f', '#ff8fab', '#7fe3b4', '#d3152f', '#ffffff'],
  },
};

export const DEFAULT_THEME = 'lampu';
export const getTheme = (id) => STAGE_THEMES[id] || STAGE_THEMES[DEFAULT_THEME];

export const LOGOS = { light: logoLight, dark: logoDark };

// The first three looks, replaced by the ones above. Saved events keep working.
export const THEME_ALIASES = { run: 'bib', cfd: 'kupon', plain: 'lampu' };
