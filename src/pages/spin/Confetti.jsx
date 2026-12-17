import React, { useState } from 'react';

const rand = (min, max) => min + Math.random() * (max - min);

const common = (i, colors) => ({
  '--rotation': `${rand(-360, 360)}deg`,
  '--color': colors[i % colors.length],
  '--size': rand(6, 14),
});

const topPiece = (colors) => (_, i) => ({
  className: 'confetti-piece confetti-piece-top',
  style: { ...common(i, colors), '--x': `${rand(0, 100)}cqw`, '--delay': `${rand(0, 2)}s`, '--duration': `${rand(2, 5)}s` },
});

const sidePiece = (colors) => (_, i) => {
  const fromLeft = i % 2 === 0;
  return {
    className: `confetti-piece confetti-piece-${fromLeft ? 'left' : 'right'}`,
    style: {
      ...common(i, colors),
      '--y': `${rand(5, 75)}cqh`,
      '--delay': `${rand(0, 1.2)}s`,
      '--duration': `${rand(1.8, 3.8)}s`,
      '--travel-x': `${(fromLeft ? 1 : -1) * rand(45, 80)}cqw`,
      '--travel-y': `${rand(20, 65)}cqh`,
    },
  };
};

// Mount with a new `key` per burst; the random pieces are generated once per mount.
const Confetti = ({ phase, colors }) => {
  const [pieces] = useState(() => (phase === 'top'
    ? Array.from({ length: 60 }, topPiece(colors))
    : Array.from({ length: 70 }, sidePiece(colors))));

  return (
    <div className="confetti-container">
      {pieces.map((piece, i) => <div key={i} {...piece} />)}
    </div>
  );
};

export default Confetti;
