import React, { useMemo } from 'react';
import { useElementSize } from '../../hooks/useElementSize';

// Decoration per theme, behind or around the content. Everything is drawn from the stage colours,
// so it follows a custom palette.

const Track = () => (
  <svg className="decor-track" viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    {[0, 1, 2, 3, 4, 5].map((lane) => (
      <ellipse key={lane} cx="1720" cy="1010" rx={640 + lane * 150} ry={330 + lane * 104} />
    ))}
  </svg>
);

const Curtain = () => (
  <div className="decor-curtain" aria-hidden="true">
    <span className="decor-beam" />
    <span className="decor-beam" />
    <span className="decor-beam" />
  </div>
);

const FLAG = 46; // stage units per flag
const SWAG = 10; // flags per hanging loop

const Bunting = ({ stage }) => {
  const count = Math.max(8, Math.round(stage.unitWidth / FLAG));
  const step = 1000 / count;
  const scale = 1000 / stage.unitWidth;
  const y = (i) => (4 + 15 * Math.sin((Math.PI * (i % SWAG)) / SWAG)) * scale;
  const points = Array.from({ length: count + 1 }, (_, i) => [i * step, y(i)]);
  return (
    <svg className="decor-bunting" viewBox={`0 0 1000 ${56 * scale}`} preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      {points.slice(0, -1).map(([x, top], i) => {
        const next = points[i + 1];
        const inset = step * 0.08;
        return (
          <path
            key={i}
            className={`flag-${i % 4}`}
            d={`M${x + inset} ${top} L${next[0] - inset} ${next[1]} L${(x + next[0]) / 2} ${(top + next[1]) / 2 + 30 * scale} Z`}
          />
        );
      })}
      <polyline points={points.map((p) => p.join()).join(' ')} strokeWidth={2.5 * scale} />
    </svg>
  );
};

const Fair = ({ stage }) => (
  <div className="decor-fair" aria-hidden="true">
    <span className="decor-sun" />
    <span className="decor-hill" />
    <Bunting stage={stage} />
  </div>
);

export const Backdrop = ({ theme, stage }) => {
  if (theme === 'bib') return <Track />;
  if (theme === 'lampu') return <Curtain />;
  if (theme === 'kupon') return <Fair stage={stage} />;
  return null;
};

const BULB_GAP = 27;
const PHASES = [0, 1, 2];

// Light bulbs around the winners. Three layers take turns, so however many bulbs there are, only
// three things are animated.
export const Bulbs = ({ unit }) => {
  const [ref, size] = useElementSize();
  const width = size.width / unit;
  const height = size.height / unit;

  const bulbs = useMemo(() => {
    if (!width || !height) return [];
    const inset = 12;
    const w = width - inset * 2;
    const h = height - inset * 2;
    const gap = Math.max(BULB_GAP, (2 * (w + h)) / 240);
    const across = Math.max(2, Math.round(w / gap));
    const down = Math.max(2, Math.round(h / gap));
    const list = [];
    for (let i = 0; i < across; i++) list.push([inset + (w * i) / across, inset]);
    for (let i = 0; i < down; i++) list.push([inset + w, inset + (h * i) / down]);
    for (let i = 0; i < across; i++) list.push([inset + w - (w * i) / across, inset + h]);
    for (let i = 0; i < down; i++) list.push([inset, inset + h - (h * i) / down]);
    return list;
  }, [width, height]);

  return (
    <div ref={ref} className="bulbs" aria-hidden="true">
      {bulbs.length > 0 && (
        <>
          <svg viewBox={`0 0 ${width} ${height}`} className="bulbs-off">
            {bulbs.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" />)}
          </svg>
          {PHASES.map((phase) => (
            <svg key={phase} viewBox={`0 0 ${width} ${height}`} className={`bulbs-on bulbs-on-${phase}`}>
              {bulbs.map(([x, y], i) => i % 3 === phase && (
                <g key={i}><circle cx={x} cy={y} r="10" className="bulb-glow" /><circle cx={x} cy={y} r="5" /></g>
              ))}
            </svg>
          ))}
        </>
      )}
    </div>
  );
};
