import React from 'react';

const MAX_SEGMENTS = 24; // more rounds than this become one plain bar

// How far the draw is: one segment per round, as wide as its number of winners.
const DrawMeter = ({ rounds, drawn, slots }) => {
  const segments = rounds.length <= MAX_SEGMENTS
    ? rounds.map((r) => ({ id: r.id, size: r.slots.length, part: r.drawn / r.slots.length }))
    : [{ id: 'semua', size: slots, part: drawn / slots }];
  return (
    <div className="meter" role="img" aria-label={`${drawn} dari ${slots} pemenang sudah diundi`}>
      {segments.map((s) => (
        <span key={s.id} style={{ flexGrow: s.size }}><span style={{ transform: `scaleX(${s.part})` }} /></span>
      ))}
    </div>
  );
};

export default DrawMeter;
