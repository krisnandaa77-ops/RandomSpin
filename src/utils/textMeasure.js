// Text widths in em, measured on a canvas so nothing has to be laid out in the DOM first.
import { STAGE_FONTS } from '../config/stageFonts';

const MAX_LINES = 3;
const SAFETY = 1.03; // covers rounding and kerning differences
const cache = new Map();
let context = null;

export const clearTextCache = () => cache.clear();

export const canvasFont = ({ family, weight }) => `${weight} 100px '${family}'`;

const widthEm = (text, font) => {
  if (!context) context = document.createElement('canvas').getContext('2d');
  context.font = `${canvasFont(font)}, sans-serif`;
  return (context.measureText(text).width / 100) * SAFETY + text.length * Math.max(0, font.tracking);
};

// Narrowest box (in em) that holds `text` on 1, 2 and 3 lines, breaking only between words.
export const lineWidths = (text, fontId) => {
  const key = `${fontId}|${text}`;
  if (cache.has(key)) return cache.get(key);

  const font = STAGE_FONTS[fontId];
  const words = String(text).toUpperCase().trim().split(/\s+/);
  const span = (from, to) => widthEm(words.slice(from, to).join(' '), font);
  const best = (from, lines) => {
    let result = span(from, words.length);
    if (lines === 1) return result;
    for (let to = from + 1; to < words.length; to++) {
      const head = span(from, to);
      if (head >= result) break;
      result = Math.min(result, Math.max(head, best(to, lines - 1)));
    }
    return result;
  };
  const widths = Array.from({ length: MAX_LINES }, (_, i) => best(0, i + 1));
  cache.set(key, widths);
  return widths;
};

// Widest requirement across all entries ({ name, bibNumber, label }), so the size stays put while
// names are cycling.
export const measureEntries = (entries, fontId) => {
  const result = { bib: 0, name: [0, 0, 0], label: 0 };
  for (const { name, bibNumber, label } of entries) {
    if (bibNumber) result.bib = Math.max(result.bib, lineWidths(bibNumber, fontId)[0]);
    if (name) lineWidths(name, fontId).forEach((w, i) => { result.name[i] = Math.max(result.name[i], w); });
    if (label) result.label = Math.max(result.label, lineWidths(label, 'jakarta')[0]);
  }
  return result;
};
