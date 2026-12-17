import React, { useState } from 'react';

const COLORS = ['#fbbf24', '#ef4444', '#10b981', '#6366f1', '#ec4899', '#3b82f6', '#f97316', '#14b8a6'];
const rand = (min, max) => min + Math.random() * (max - min);

const common = (i) => ({
  '--rotation': `${rand(-360, 360)}deg`,
  '--color': COLORS[i % COLORS.length],
  '--size': rand(6, 14),
});

const topPiece = (_, i) => ({
  className: 'confetti-piece confetti-piece-top',
  style: { ...common(i), '--x': `${rand(0, 100)}cqw`, '--delay': `${rand(0, 2)}s`, '--duration': `${rand(2, 5)}s` },
});

const sidePiece = (_, i) => {
  const fromLeft = i % 2 === 0;
  return {
    className: `confetti-piece confetti-piece-${fromLeft ? 'left' : 'right'}`,
    style: {
      ...common(i),
      '--y': `${rand(5, 75)}cqh`,
      '--delay': `${rand(0, 1.2)}s`,
      '--duration': `${rand(1.8, 3.8)}s`,
      '--travel-x': `${(fromLeft ? 1 : -1) * rand(45, 80)}cqw`,
      '--travel-y': `${rand(20, 65)}cqh`,
    },
  };
};

// Mount with a new `key` per burst; the random pieces are generated once per mount.
const Confetti = ({ phase }) => {
  const [pieces] = useState(() => (phase === 'top'
    ? Array.from({ length: 60 }, topPiece)
    : Array.from({ length: 70 }, sidePiece)));

  return (
    <div className="confetti-container">
      {pieces.map((piece, i) => <div key={i} {...piece} />)}
    </div>
  );
};

export default Confetti;
