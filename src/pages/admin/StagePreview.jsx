import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Play, Save } from 'lucide-react';
import { Segmented } from '../../components/controls';
import { buildRounds } from '../../utils/rounds';
import SampleStage from './SampleStage';

const COUNTS = [1, 3, 5, 10, 15, 20, 50];
const VIEWS = [
  { value: 'idle', label: 'Siap' },
  { value: 'intro', label: 'Hadiah' },
  { value: 'spinning', label: 'Mengacak' },
  { value: 'winner', label: 'Pemenang' },
];
const DEMO_MS = 2600;
const SWAP_MS = 60;

const windowSize = () => ({ width: window.innerWidth, height: window.innerHeight });

// The spin screen in any state, and a trial draw that records nothing.
const StagePreview = ({ ref, settings, prizes, participants, defaultCount, onSaveLook }) => {
  const first = buildRounds(prizes, [], settings.drawMode)[0]?.slots.length;
  const [count, setCount] = useState(first ?? defaultCount);
  const [view, setView] = useState('winner');
  const [demo, setDemo] = useState(null); // { roll, progress } while names are rolling, { roll, done } after
  const [screen, setScreen] = useState(windowSize);
  const timer = useRef(0);

  useEffect(() => {
    const onResize = () => setScreen(windowSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useEffect(() => () => clearInterval(timer.current), []);

  const show = (next) => {
    clearInterval(timer.current);
    setDemo(null);
    setView(next);
  };

  // Names per row only show once there are enough names to fill a row.
  useImperativeHandle(ref, () => ({
    fillRow: (columns) => {
      if (view === 'intro') show('winner');
      setCount((current) => Math.max(current, columns));
    },
  }));

  const play = () => {
    clearInterval(timer.current);
    const startedAt = Date.now();
    let roll = Math.floor(Math.random() * 1000);
    setView('spinning');
    setDemo({ roll, progress: 0 });
    timer.current = setInterval(() => {
      const progress = (Date.now() - startedAt) / DEMO_MS;
      if (progress < 1) {
        roll += 1 + Math.floor(Math.random() * 5);
        setDemo({ roll, progress });
        return;
      }
      clearInterval(timer.current);
      setView('winner');
      setDemo({ roll, done: startedAt });
    }, SWAP_MS);
  };

  const counts = [...new Set([...COUNTS, count])].sort((a, b) => a - b);
  const playing = view === 'spinning' && Boolean(demo);

  return (
    <div className="stage-preview">
      <SampleStage settings={settings} prizes={prizes} participants={participants} count={count} view={view} demo={demo} screen={screen} maxHeight={560} />
      <div className="stage-tools">
        <button type="button" className="btn stage-play" onClick={play} disabled={playing}><Play size={16} /> Coba putar</button>
        <Segmented label="Keadaan" hideLabel value={view} onChange={show} options={VIEWS} />
        <label className="stage-count">
          <span>Jumlah nama</span>
          <select value={count} onChange={(e) => { show('winner'); setCount(Number(e.target.value)); }}>
            {counts.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button type="button" className="btn stage-save" onClick={onSaveLook}><Save size={16} /> Simpan template</button>
      </div>
    </div>
  );
};

export default StagePreview;
