// Text widths in em, measured on a canvas so nothing has to be laid out in the DOM first.

// Must match the fonts in styles/spin.css.
export const STAGE_FONTS = {
  title: "600 100px 'FuturaCyrillicDemi'",
  bib: "800 100px 'Inter'",
  name: "600 100px 'Inter'",
};

const MAX_LINES = 3;
const SAFETY = 1.04; // covers letter-spacing and rounding
const cache = new Map();
let context = null;

export const clearTextCache = () => cache.clear();

const widthEm = (text, font) => {
  if (!context) context = document.createElement('canvas').getContext('2d');
  context.font = `${font}, sans-serif`;
  return (context.measureText(text).width / 100) * SAFETY;
};

// Narrowest box (in em) that holds `text` on 1, 2 and 3 lines, breaking only between words.
export const lineWidths = (text, fontKey, letterSpacing = 0) => {
  const key = `${fontKey}|${letterSpacing}|${text}`;
  if (cache.has(key)) return cache.get(key);

  const font = STAGE_FONTS[fontKey];
  const words = String(text).toUpperCase().trim().split(/\s+/);
  const span = (from, to) => {
    const part = words.slice(from, to).join(' ');
    return widthEm(part, font) + part.length * letterSpacing;
  };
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
export const measureEntries = (entries) => {
  const result = { bib: 0, name: [0, 0, 0], label: 0 };
  for (const { name, bibNumber, label } of entries) {
    if (bibNumber) result.bib = Math.max(result.bib, lineWidths(bibNumber, 'bib', 0.02)[0]);
    if (name) lineWidths(name, 'name').forEach((w, i) => { result.name[i] = Math.max(result.name[i], w); });
    if (label) result.label = Math.max(result.label, lineWidths(label, 'name')[0]);
  }
  return result;
};
