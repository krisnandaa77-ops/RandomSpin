import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useElementSize } from '../../hooks/useElementSize';
import SpinStage from '../spin/SpinStage';
import RunnerProgress from '../spin/RunnerProgress';

const SAMPLE_NAMES = [
  'Budi Santoso', 'Aisyah Putri Ramadhani', 'Rizky Maulana', 'Dewi Lestari', 'Muhammad Ahmad Fauzi Hidayatullah',
  'Siti Nurhaliza', 'Agus Setiawan', 'Maria Magdalena Simanjuntak', 'Eko Prasetyo', 'Putu Ayu Wulandari',
];
const SAMPLE_PRIZE = { id: 'sample', name: 'Sepeda Motor', session: 'Sesi 1', quota: 1, image: '' };
const COUNTS = [1, 3, 5, 10, 20, 50];
const VIEWS = [
  { id: 'winner', label: 'Pemenang' },
  { id: 'spinning', label: 'Mengacak' },
  { id: 'intro', label: 'Popup Hadiah' },
];
const MAX_HEIGHT = 520;

const windowSize = () => ({ width: window.innerWidth, height: window.innerHeight });

const StagePreview = ({ settings, prizes, participants }) => {
  const [count, setCount] = useState(5);
  const [view, setView] = useState('winner');
  const [screen, setScreen] = useState(windowSize);
  const [frameRef, frame] = useElementSize();

  useEffect(() => {
    const onResize = () => setScreen(windowSize());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const size = settings.screenMode === 'custom'
    ? { width: settings.screenWidth, height: settings.screenHeight }
    : screen;
  const height = Math.min(MAX_HEIGHT, Math.round((frame.width * size.height) / size.width));

  // Use the real participants once there are enough of them, sample names until then.
  const useReal = participants.length >= count;
  const names = useMemo(() => Array.from({ length: count }, (_, i) => (useReal
    ? { bibNumber: participants[i].bibNumber || '', name: participants[i].name }
    : { bibNumber: String(1001 + i * 37), name: SAMPLE_NAMES[i % SAMPLE_NAMES.length] }
  )), [count, useReal, participants]);

  const prize = { ...(prizes[0] || SAMPLE_PRIZE), quota: count };
  const slotFlags = useCallback(() => ({ spinning: view === 'spinning', winner: view === 'winner' }), [view]);

  return (
    <div>
      <div ref={frameRef} className="stage-preview-frame">
        <div inert style={{ height }}>
          <SpinStage
            preview
            settings={settings}
            screen={screen}
            participants={useReal ? participants : undefined}
            prize={prize}
            prizes={[1, 2, 3].map((id) => ({ id, name: '', active: id === 1 }))}
            sessions={[{ name: prize.session || 'Sesi 1', active: true }, { name: 'Sesi berikutnya' }]}
            eligibleCount={participants.length || 250}
            names={names}
            slotFlags={slotFlags}
            nav={{}}
            intro={view === 'intro' ? { auto: true, count: 3 } : null}
            controls={view === 'spinning' ? (
              <>
                <RunnerProgress progress={0.6} />
                <button className="stage-btn stage-btn-stop">Berhenti</button>
              </>
            ) : (
              <button className="stage-btn stage-btn-start" style={{ backgroundColor: settings.btnColor }}>Mulai Acak</button>
            )}
          />
        </div>
      </div>

      <div className="settings-two" style={{ marginTop: 12 }}>
        <div>
          <span className="form-label">Contoh jumlah pemenang</span>
          <div className="segmented">
            {COUNTS.map((n) => (
              <button key={n} type="button" className={count === n ? 'active' : ''} onClick={() => setCount(n)}>{n}</button>
            ))}
          </div>
        </div>
        <div>
          <span className="form-label">Contoh tampilan</span>
          <div className="segmented">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" className={view === v.id ? 'active' : ''} onClick={() => setView(v.id)}>{v.label}</button>
            ))}
          </div>
        </div>
      </div>
      <small className="settings-hint">Pilihan contoh ini hanya untuk preview dan tidak mengubah undian.</small>
    </div>
  );
};

export default StagePreview;
