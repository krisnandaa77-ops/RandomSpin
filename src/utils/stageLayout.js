// Pure geometry for the spin stage. Everything is expressed in stage units ("u"): the stage is
// always at least 480x760u (stacked, 480x920u in portrait) or 1000x430u (side by side), whatever
// its pixel size, so CSS written as calc(N * var(--u)) keeps its proportions on any screen.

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
const LINE_WEIGHT = [1, 0.97, 0.9];
const INLINE_GAP = 0.7; // em between BIB and name when they share a line
const LABEL_SIZE = 0.62; // prize label under a name, relative to the name
const LABEL_MAX = 12; // em of label size; longer prize names are cut off with an ellipsis

// Ways to arrange a slot. `ratio` is the BIB size relative to the name, `weight` is how much
// larger the text must get before a less striking arrangement wins.
const VARIANTS = [
  { inline: false, ratio: 1.9, weight: 1 },
  { inline: false, ratio: 1.5, weight: 0.94 },
  { inline: false, ratio: 1.2, weight: 0.88 },
  { inline: true, ratio: 1.25, weight: 0.8 },
];
const NAME_ONLY = [{ inline: false, ratio: 0, weight: 1 }];

// Width of the running number in front of a winner, in em of the name.
const numberEm = (count) => (count > 99 ? 2.7 : count > 9 ? 2.1 : 1.6);

// Picks columns, arrangement, slot size and font size so `count` winners fit into width x height.
// text: { bib, name: [1, 2, 3 lines], label }, widths in em, 0 when not shown.
export const solveGrid = ({ width, height, count, columns = 0, numbered = false, text }) => {
  const hasBib = text.bib > 0;
  const hasLabel = text.label > 0;
  const variants = hasBib ? VARIANTS : NAME_ONLY;
  const maxFont = hasBib ? 40 : numbered ? 44 : 84;
  const maxSlotWidth = hasBib || numbered ? 620 : 960;
  const maxGap = count <= 6 ? 18 : 13;
  const nameEm = text.name[0] > 0 ? text.name : [1, 1, 1];
  const number = numbered ? numberEm(count) : 0;
  const label = hasLabel ? Math.min(text.label, LABEL_MAX) * LABEL_SIZE : 0;

  const heightEm = ({ inline, ratio }, lines) => {
    const who = 1.2 * lines + (hasLabel ? LABEL_SIZE * 1.3 : 0);
    if (!hasBib) return who;
    return inline ? Math.max(ratio * 1.1, who) : ratio * 1.1 + who;
  };
  const widthEm = ({ inline, ratio }, lines) => {
    const bib = text.bib * ratio;
    const who = Math.max(nameEm[lines - 1], label);
    return number + (inline ? bib + INLINE_GAP + who : Math.max(bib, who));
  };

  const candidates = columns > 0
    ? [Math.min(columns, count)]
    : Array.from({ length: Math.min(count, 14) }, (_, i) => i + 1);

  const evaluate = (areaWidth, visit) => {
    for (const cols of candidates) {
      const rows = Math.ceil(count / cols);
      const gap = clamp((height / rows) * 0.2, 8, maxGap);
      const slotWidth = Math.min((areaWidth - gap * (cols - 1)) / cols, maxSlotWidth);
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
    const padY = clamp(available * (numbered ? 0.07 : 0.12), gap / 2, 22);
    const em = heightEm(variant, lines);
    const font = Math.min(maxFont, widthFont, (available - padY * 2 - 4) / em);
    const slotHeight = Math.min(available, font * em + padY * 2 + (numbered ? 8 : 28));
    const aspect = slotWidth / slotHeight;
    const empty = (cols * rows - count) / (cols * rows);
    const score = font * variant.weight * LINE_WEIGHT[lines - 1] * (1 - 0.3 * empty)
      * (!variant.inline && !numbered && (aspect < 1.2 || aspect > 6) ? 0.85 : 1);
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
    labelFont: best.font * LABEL_SIZE,
    numberWidth: best.font * number,
    // Only the plain layout has room for an oversized question mark.
    placeholderFont: numbered || hasLabel ? best.font : Math.min(best.slotHeight * 0.5, 70),
  };
};

// Largest size at which a heading fits: one line if that stays reasonably big, otherwise two.
export const fitHeading = (widths, available, max, min) => {
  const one = available / widths[0];
  if (one >= max * 0.7) return Math.min(max, one);
  return clamp(Math.max(one, Math.min(max * 0.8, available / widths[1])), min, max);
};
