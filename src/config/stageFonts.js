// Fonts for titles and names on the spin stage. They ship with the app, so the stage also looks
// right at a venue without internet. `line` is the line height that suits capitals.
export const STAGE_FONTS = {
  futura: { label: 'Futura', family: 'FuturaCyrillicDemi', weight: 600, line: 1.14, tracking: 0 },
  saira: { label: 'Saira', family: 'Saira Extra Condensed', weight: 800, line: 1.04, tracking: 0 },
  gothic: { label: 'Gothic', family: 'League Gothic', weight: 400, line: 1.06, tracking: 0.02 },
  lilita: { label: 'Lilita', family: 'Lilita One', weight: 400, line: 1.1, tracking: 0.01 },
  jakarta: { label: 'Jakarta', family: 'Plus Jakarta Sans', weight: 800, line: 1.16, tracking: -0.01 },
};

export const getFont = (id, theme) => (STAGE_FONTS[id] ? id : theme.font);
