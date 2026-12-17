// Pure geometry for the spin stage. Everything is expressed in stage units ("u"): the stage is
// always at least 480x760u (stacked, 480x920u in portrait) or 1000x430u (side by side), whatever
// its pixel size, so CSS written as calc(N * var(--u)) keeps its proportions on any screen.

const STACK = { width: 480, height: 760 };
const STACK_PORTRAIT = { width: 480, height: 920 }; // smaller chrome, more room for winners
const SIDE = { width: 1000, height: 430 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// box: the area available in the page. screen: what 'auto' mode refers to (differs in previews).
// split: the theme puts the prize beside the winners on ordinary landscape screens too.
export const computeStage = (settings, box, { screen = box, preview = false, dpr = 1, split = false } = {}) => {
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
  const unitWidth = width / unit;

  return {
    width, height, unit, native, unitWidth,
    unitHeight: height / unit,
    portrait: ref.height > ref.width,
    arrangement: side ? 'split' : unitWidth < 900 ? 'narrow' : split ? 'split' : 'wide',
    panelWidth: Math.min(480, unitWidth * 0.38),
  };
};

const MIN_FONT = 8.5; // below this the grid scrolls instead of shrinking further
const LINE_WEIGHT = [1, 0.97, 0.9];
const INLINE_GAP = 0.7; // em between BIB and name when they share a line
const INLINE = { inline: true, ratio: 1.25, weight: 0.8 };
const LABEL_SIZE = 0.58; // prize label under a name, relative to the name
const LABEL_LINE = 1.3;
const LABEL_MAX = 14; // em of label size; longer prize names are cut off with an ellipsis

// How a theme's winner slots may be sized, see config/stageThemes.js for the values.
const DEFAULT_SHAPE = {
  ratios: [[1.9, 1], [1.5, 0.94], [1.2, 0.88]], // BIB size relative to the name, and how much that arrangement is worth
  maxFont: { bib: 40, numbered: 44, name: 84 },
  maxSlotWidth: { bib: 620, numbered: 620, name: 960 },
  aspect: [1.2, 6], // slots outside this width/height range look wrong
  padX: [4, 0.07, 24], // min, share of the slot width, max
  air: 28, // extra height a slot may take when there is room
  fill: 0, // share of the free height a slot takes at least, for slots that are a surface of their own
  headEm: 0, // bands above and below the text, in em of the name
  tailEm: 0,
  sideEm: 0, // band on the left; the running number goes in there
};

// Picks columns, arrangement, slot size and font size so `count` winners fit into width x height.
// text: { bib, name: [1, 2, 3 lines], label }, widths in em, 0 when not shown. numberEm: width of
// the running number in front of a winner, 0 when not shown.
export const solveGrid = ({ width, height, count, columns = 0, numberEm = 0, text, line, shape: themeShape }) => {
  const shape = { ...DEFAULT_SHAPE, ...themeShape };
  const hasBib = text.bib > 0;
  const hasLabel = text.label > 0;
  const kind = hasBib ? 'bib' : numberEm ? 'numbered' : 'name';
  const variants = hasBib
    ? [...shape.ratios.map(([ratio, weight]) => ({ inline: false, ratio, weight })), INLINE]
    : [{ inline: false, ratio: 0, weight: 1 }];
  const maxFont = shape.maxFont[kind];
  const maxSlotWidth = shape.maxSlotWidth[kind];
  const maxGap = count <= 6 ? 18 : 13;
  const nameEm = text.name[0] > 0 ? text.name : [1, 1, 1];
  const side = shape.sideEm ? Math.max(shape.sideEm, numberEm + 0.9) : numberEm;
  const label = hasLabel ? Math.min(text.label, LABEL_MAX) * LABEL_SIZE : 0;

  const heightEm = ({ inline, ratio }, lines) => {
    const who = line * lines + (hasLabel ? LABEL_SIZE * LABEL_LINE : 0);
    const body = !hasBib ? who : inline ? Math.max(ratio * line, who) : ratio * line + who;
    return shape.headEm + shape.tailEm + body;
  };
  const widthEm = ({ inline, ratio }, lines) => {
    const bib = text.bib * ratio;
    const who = Math.max(nameEm[lines - 1], label);
    return side + (inline ? bib + INLINE_GAP + who : Math.max(bib, who));
  };

  const candidates = columns > 0
    ? [Math.min(columns, count)]
    : Array.from({ length: Math.min(count, 14) }, (_, i) => i + 1);

  const evaluate = (areaWidth, visit) => {
    for (const cols of candidates) {
      const rows = Math.ceil(count / cols);
      const gap = clamp((height / rows) * 0.2, 8, maxGap);
      const slotWidth = Math.min((areaWidth - gap * (cols - 1)) / cols, maxSlotWidth);
      const padX = clamp(slotWidth * shape.padX[1], shape.padX[0], shape.padX[2]);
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
    const padY = clamp(available * (numberEm ? 0.07 : 0.1), gap / 2, 24);
    const em = heightEm(variant, lines);
    const font = Math.min(maxFont, widthFont, (available - padY * 2 - 4) / em);
    const slotHeight = Math.min(available, Math.max(
      font * em + padY * 2 + (numberEm ? 8 : shape.air),
      Math.min(available * shape.fill, slotWidth * 0.8),
    ));
    const aspect = slotWidth / slotHeight;
    const empty = (cols * rows - count) / (cols * rows);
    const score = font * variant.weight * LINE_WEIGHT[lines - 1] * (1 - 0.3 * empty)
      * (!variant.inline && !numberEm && (aspect < shape.aspect[0] || aspect > shape.aspect[1]) ? 0.85 : 1);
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

  const { font } = best;
  const bands = (shape.headEm + shape.tailEm) * font;
  return {
    ...best,
    inline: best.variant.inline,
    bibFont: font * best.variant.ratio,
    labelFont: font * LABEL_SIZE,
    side: side * font,
    head: shape.headEm * font,
    tail: shape.tailEm * font,
    // Without a label there is room for an oversized question mark.
    placeholderFont: numberEm || hasLabel ? font : Math.min((best.slotHeight - bands) * 0.62, 150),
  };
};

// Largest size at which a heading fits into `width`, on as many lines as that takes. More lines
// only win when they make the text clearly larger. widths: see lineWidths. height: room for all
// lines together, in multiples of the line height.
export const fitHeading = (widths, { width, height = Infinity, max, min = 14, lines = 2 }) => {
  let best = { font: 0, lines: 1 };
  for (let n = 1; n <= lines; n++) {
    const font = Math.min(max * [1, 0.86, 0.72][n - 1], width / widths[n - 1], height / n);
    if (font > best.font * (n === 1 ? 1 : 1.08)) best = { font, lines: n };
  }
  // Too long even so: the smallest size, cut off after the last line.
  return best.font >= min ? best : { font: min, lines };
};

// Space for the title and the prize name per composition, in stage units.
export const headingBoxes = (theme, { arrangement, unitWidth, unitHeight, panelWidth }, hasImage) => {
  const full = unitWidth - 44;
  if (arrangement === 'split') {
    const low = unitHeight < 600;
    const width = panelWidth - 8;
    const prize = width - (theme === 'bendera' ? 0 : 36) - (hasImage ? (low ? 64 : 0) : 0);
    return {
      title: { width, max: low ? 26 : 34, lines: low ? 1 : 2 },
      prize: low ? { width: prize, max: theme === 'kupon' ? 27 : 34, lines: 2 } : { width: prize, max: 92, lines: 3 },
    };
  }
  if (arrangement === 'narrow') {
    const tall = unitHeight > 880;
    const inset = { bendera: 0, bib: 0, lampu: 48, kupon: 60 }[theme] + (hasImage ? 74 : 0);
    return {
      title: { width: full, max: tall ? 32 : 26, lines: tall ? 2 : 1 },
      prize: { width: full - inset, max: tall ? 60 : 44, lines: 2 },
    };
  }
  return {
    bib: { title: { width: full * 0.6, max: 44, lines: 2 }, prize: { width: full - 330 - (hasImage ? 110 : 0), max: 84, lines: 2 } },
    lampu: { title: { width: full * 0.8, max: 72, lines: 1 }, prize: { width: Math.min(full, 980) - 80 - (hasImage ? 84 : 0), max: 46, lines: 1 } },
    kupon: { title: { width: full * 0.5 - 20, max: 62, lines: 2 }, prize: { width: full * 0.46 - 110 - (hasImage ? 96 : 0), max: 44, lines: 2 } },
  }[theme];
};
