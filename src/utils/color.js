const INK = '#1b0a0f';
const PAPER = '#ffffff';

const luminance = (hex) => {
  const match = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!match) return null;
  const [r, g, b] = [0, 2, 4].map((at) => {
    const v = parseInt(match[1].slice(at, at + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Is text on this colour more readable in dark? Unknown colours count as dark surfaces.
export const isLight = (hex) => {
  const l = luminance(hex);
  return l !== null && (l + 0.05) / (luminance(INK) + 0.05) > 1.05 / (l + 0.05);
};

export const inkOn = (hex) => (isLight(hex) ? INK : PAPER);
