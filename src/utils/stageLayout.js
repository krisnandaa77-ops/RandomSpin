// Pure geometry for the spin stage. Everything is expressed in stage units ("u"): the stage is
// always at least 480x760u (stacked, 480x920u in portrait) or 1000x430u (side by side), whatever its pixel size, so
// CSS written as calc(N * var(--u)) keeps its proportions on any screen.

const STACK = { width: 480, height: 760 };
const STACK_PORTRAIT = { width: 480, height: 920 }; // smaller chrome, more room for winners
const SIDE = { width: 1000, height: 430 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// box: the area available in the page. screen: what 'auto' mode refers to (differs in previews).
export const computeStage = (settings, box, { screen = box, preview = false, dpr = 1 } = {}) => {
  const custom = settings.screenMode === 'custom';
  const ref = custom ? { width: settings.screenWidth, height: settings.screenHeight } : screen;
  const native = custom && !preview && settings.screenFit === 'native';
  const scale = native ? 1 / dpr : Math.min(box.width / ref.width, box.height / ref.height);
  const width = ref.width * scale;
  const height = ref.height * scale;

  // Wide screens get the controls beside the winners. A desktop browser window can easily be
  // ~2:1, so 'auto' waits a bit longer before switching, except on phones held sideways.
  const aspect = ref.width / ref.height;
  const side = custom ? aspect >= 1.9 : aspect >= 2.2 || (aspect >= 1.7 && ref.height < 500);
  const min = side ? SIDE : aspect < 1 ? STACK_PORTRAIT : STACK;
  const unit = Math.min(width / min.width, height / min.height);

  return {
    width, height, unit, native, side,
    unitWidth: width / unit,
    unitHeight: height / unit,
    portrait: ref.height > ref.width,
  };
};

const MIN_FONT = 8.5; // below this the grid scrolls instead of shrinking further
const MAX_SLOT_WIDTH = 620;
const LINE_WEIGHT = [1, 0.97, 0.9];
const INLINE_GAP = 0.7; // em between BIB and name when they share a line

// Ways to arrange a slot. `ratio` is the BIB size relative to the name, `weight` is how much
// larger the text must get before a less striking arrangement wins.
const VARIANTS = [
  { inline: false, ratio: 1.9, weight: 1 },
  { inline: false, ratio: 1.5, weight: 0.94 },
  { inline: false, ratio: 1.2, weight: 0.88 },
  { inline: true, ratio: 1.25, weight: 0.8 },
];
const NAME_ONLY = [{ inline: false, ratio: 0, weight: 1 }];

// Picks columns, arrangement, slot size and font size so `count` winners fit into width x height.
export const solveGrid = ({ width, height, count, columns = 0, text }) => {
  const hasBib = text.bib > 0;
  const variants = hasBib ? VARIANTS : NAME_ONLY;
  const maxFont = hasBib ? 40 : 60;
  const maxGap = count <= 6 ? 18 : 13;
  const nameEm = text.name[0] > 0 ? text.name : [1, 1, 1];

  const heightEm = ({ inline, ratio }, lines) => {
    if (!hasBib) return 1.2 * lines;
    return inline ? Math.max(ratio * 1.1, 1.2 * lines) : ratio * 1.1 + 1.2 * lines;
  };
  const widthEm = ({ inline, ratio }, lines) => {
    const bib = text.bib * ratio;
    return inline ? bib + INLINE_GAP + nameEm[lines - 1] : Math.max(bib, nameEm[lines - 1]);
  };

  const candidates = columns > 0
    ? [Math.min(columns, count)]
    : Array.from({ length: Math.min(count, 14) }, (_, i) => i + 1);

  const evaluate = (areaWidth, visit) => {
    for (const cols of candidates) {
      const rows = Math.ceil(count / cols);
      const gap = clamp((height / rows) * 0.2, 8, maxGap);
      const slotWidth = Math.min((areaWidth - gap * (cols - 1)) / cols, MAX_SLOT_WIDTH);
      const padX = clamp(slotWidth * 0.07, 4, 24);
      const inner = slotWidth - padX * 2 - 4;
      for (const variant of variants) {
        for (let lines = 1; lines <= 3; lines++) {
          visit({ cols, rows, gap, slotWidth, padX, variant, lines, widthFont: inner / widthEm(variant, lines) });
        }
      }
    }
  };

  let best = null;
  evaluate(width, ({ widthFont, ...option }) => {
    const { cols, rows, gap, slotWidth, variant, lines } = option;
    const available = (height - gap * (rows - 1)) / rows;
    const padY = clamp(available * 0.12, gap / 2, 22);
    const em = heightEm(variant, lines);
    const font = Math.min(maxFont, widthFont, (available - padY * 2 - 4) / em);
    const slotHeight = Math.min(available, font * em + padY * 2 + 28);
    const aspect = slotWidth / slotHeight;
    const empty = (cols * rows - count) / (cols * rows);
    const score = font * variant.weight * LINE_WEIGHT[lines - 1] * (1 - 0.3 * empty)
      * (!variant.inline && (aspect < 1.2 || aspect > 6) ? 0.85 : 1);
    // Anything readable without scrolling beats anything that isn't.
    const readable = font >= MIN_FONT;
    if (!best || (readable !== best.readable ? readable : score > best.score)) {
      best = { ...option, score, readable, font, slotHeight, scroll: false };
    }
  });

  if (!best.readable) {
    // Too many winners to stay readable: keep the minimum size and let the grid scroll.
    best = null;
    evaluate(width - 12, ({ widthFont, ...option }) => {
      const slotHeight = MIN_FONT * heightEm(option.variant, option.lines) + option.gap + 4;
      const font = Math.min(MIN_FONT, widthFont);
      const total = option.rows * (slotHeight + option.gap);
      const fits = font >= MIN_FONT;
      if (!best || (fits !== best.fits ? fits : fits ? total < best.total : font > best.font)) {
        best = { ...option, total, fits, font, slotHeight, scroll: true };
      }
    });
  }

  return {
    ...best,
    inline: best.variant.inline,
    bibFont: best.font * best.variant.ratio,
    placeholderFont: Math.min(best.slotHeight * 0.5, 70),
  };
};

// Largest size at which a heading fits: one line if that stays reasonably big, otherwise two.
export const fitHeading = (widths, available, max, min) => {
  const one = available / widths[0];
  if (one >= max * 0.7) return Math.min(max, one);
  return clamp(Math.max(one, Math.min(max * 0.8, available / widths[1])), min, max);
};
