import React, { useEffect, useState } from 'react';
import { Segmented } from '../../components/controls';
import { buildRounds } from '../../utils/rounds';
import SampleStage from './SampleStage';

const COUNTS = [1, 3, 5, 10, 15, 20, 50];
const VIEWS = [
  { value: 'winner', label: 'Pemenang' },
  { value: 'spinning', label: 'Mengacak' },
  { value: 'intro', label: 'Popup hadiah' },
];

const windowSize = () => ({ width: window.innerWidth, height: window.innerHeight });

const StagePreview = ({ settings, prizes, participants, defaultCount }) => {
  const first = buildRounds(prizes, [], settings.drawMode)[0]?.slots.length;
  const [count, setCount] = useState(first ?? defaultCount);
  const [view, setView] = useState('winner');
  const [screen, setScreen] = useState(windowSize);

  useEffect(() => {
    const onResize = () => setScreen(windowSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const counts = [...new Set([...COUNTS, count])].sort((a, b) => a - b);

  return (
    <div className="stage-preview">
      <SampleStage settings={settings} prizes={prizes} participants={participants} count={count} view={view} screen={screen} maxHeight={520} />
      <div className="form-grid">
        <Segmented label="Contoh jumlah pemenang" value={count} onChange={setCount} options={counts.map((n) => ({ value: n, label: String(n) }))} />
        <Segmented label="Contoh keadaan" value={view} onChange={setView} options={VIEWS} />
      </div>
    </div>
  );
};

export default StagePreview;
