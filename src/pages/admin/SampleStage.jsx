import React, { useCallback, useMemo } from 'react';
import { Shuffle, Square } from 'lucide-react';
import { useElementSize } from '../../hooks/useElementSize';
import { buildRounds, quotaOf } from '../../utils/rounds';
import SpinStage from '../spin/SpinStage';
import SpinProgress from '../spin/SpinProgress';

const SAMPLE_NAMES = [
  'Budi Santoso', 'Aisyah Putri Ramadhani', 'Rizky Maulana', 'Dewi Lestari', 'Muhammad Ahmad Fauzi Hidayatullah',
  'Siti Nurhaliza', 'Agus Setiawan', 'Maria Magdalena Simanjuntak', 'Eko Prasetyo', 'Putu Ayu Wulandari',
];
const SAMPLE_PRIZES = {
  prize: [{ id: 'contoh', name: 'Sepeda Motor', session: 'Sesi 1', quota: 1 }],
  session: [
    { id: 'contoh-1', name: 'Voucher Belanja', session: 'Sesi 1', quota: 5 },
    { id: 'contoh-2', name: 'Tumbler', session: 'Sesi 1', quota: 5 },
    { id: 'contoh-3', name: 'Payung', session: 'Sesi 1', quota: 5 },
  ],
};
const NONE = [];

// The real spin stage with example content. Not interactive.
const SampleStage = ({ settings, prizes = NONE, participants = NONE, count, view = 'winner', screen, maxHeight }) => {
  const [frameRef, frame] = useElementSize();

  const size = settings.screenMode === 'custom'
    ? { width: settings.screenWidth, height: settings.screenHeight }
    : screen;
  const natural = Math.round((frame.width * size.height) / size.width);
  const height = maxHeight ? Math.min(maxHeight, natural) : natural;

  const rounds = useMemo(
    () => buildRounds(prizes.length ? prizes : SAMPLE_PRIZES[settings.drawMode], NONE, settings.drawMode),
    [prizes, settings.drawMode],
  );
  const round = rounds[0];

  // Use the real participants once there are enough of them, sample names until then.
  const useReal = participants.length >= count;
  const slots = useMemo(() => Array.from({ length: count }, (_, i) => ({
    name: useReal ? participants[i].name : SAMPLE_NAMES[i % SAMPLE_NAMES.length],
    bibNumber: settings.useBib ? (useReal ? participants[i].bibNumber : String(1001 + i * 37)) : '',
    label: round.prizes.length > 1 ? round.slots[Math.floor((i * round.slots.length) / count)].prize.name : '',
  })), [count, useReal, participants, settings.useBib, round]);

  const slotFlags = useCallback(() => ({ spinning: view === 'spinning', winner: view === 'winner' }), [view]);

  return (
    <div ref={frameRef} className="stage-frame">
      <div inert style={{ height }}>
        <SpinStage
          preview
          settings={settings}
          screen={size}
          participants={useReal ? participants : undefined}
          round={{
            ...round,
            quota: count,
            prizes: round.prizes.map((p) => ({ ...p, quota: quotaOf(p) })),
          }}
          rounds={rounds.filter((r) => r.session === round.session).map((r) => ({ id: r.id, name: r.title, active: r === round }))}
          sessions={[...new Set(rounds.map((r) => r.session))].map((name) => ({ name, active: name === round.session }))}
          eligibleCount={participants.length || 250}
          slots={slots}
          slotFlags={slotFlags}
          nav={rounds.length > 1 ? {} : null}
          intro={view === 'intro' ? { auto: true, count: 3 } : null}
          controls={view === 'spinning' ? (
            <>
              <SpinProgress progress={0.6} variant={settings.progressStyle} />
              <button className="stage-btn stage-btn-stop"><Square /> Berhenti</button>
            </>
          ) : (
            <button className="stage-btn stage-btn-start" style={{ backgroundColor: settings.btnColor || undefined }}><Shuffle /> Mulai acak</button>
          )}
        />
      </div>
    </div>
  );
};

export default SampleStage;
