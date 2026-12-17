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
const SAMPLE_PEOPLE = SAMPLE_NAMES.map((name) => ({ name, bibNumber: '1001' }));
const SAMPLE_PRIZES = {
  prize: [{ id: 'contoh', name: 'Sepeda Motor', session: 'Sesi 1', quota: 1 }],
  session: [
    { id: 'contoh-1', name: 'Voucher Belanja', session: 'Sesi 1', quota: 5 },
    { id: 'contoh-2', name: 'Tumbler', session: 'Sesi 1', quota: 5 },
    { id: 'contoh-3', name: 'Payung', session: 'Sesi 1', quota: 5 },
  ],
};
const NONE = [];

// The real spin stage, not interactive. With `winners` it shows what the spin screen opens with
// right now; without, it is filled with example names. `demo` runs a trial draw: `roll` changes the
// names, `progress` is how far it is, `done` marks the reveal. `still` is for thumbnails.
const SampleStage = ({ settings, prizes = NONE, participants = NONE, winners, eligibleCount, count: exampleCount, view: exampleView = 'winner', demo, still, screen, maxHeight }) => {
  const [frameRef, frame] = useElementSize();

  const size = settings.screenMode === 'custom'
    ? { width: settings.screenWidth, height: settings.screenHeight }
    : screen;
  const natural = Math.round((frame.width * size.height) / size.width);
  const height = maxHeight ? Math.min(maxHeight, natural) : natural;

  const rounds = useMemo(
    () => buildRounds(prizes.length ? prizes : SAMPLE_PRIZES[settings.drawMode], winners || NONE, settings.drawMode),
    [prizes, winners, settings.drawMode],
  );
  const live = Boolean(winners);
  const round = live ? rounds.find((r) => !r.done) || rounds.at(-1) : rounds[0];
  const count = live ? round.slots.length : exampleCount;
  const view = live ? 'idle' : exampleView;

  // Use the real participants once there are enough of them, sample names until then.
  const useReal = participants.length >= count;
  const roll = demo?.roll ?? 0;
  const slots = useMemo(() => Array.from({ length: count }, (_, i) => {
    const at = i + roll;
    const label = round.prizes.length > 1 ? round.slots[Math.floor((i * round.slots.length) / count)].prize.name : '';
    if (!live && view === 'idle') return { label };
    return live ? {
      name: round.slots[i].record?.name,
      bibNumber: settings.useBib ? round.slots[i].record?.bibNumber : '',
      label: round.prizes.length > 1 ? round.slots[i].prize.name : '',
    } : {
      name: useReal ? participants[at % participants.length].name : SAMPLE_NAMES[at % SAMPLE_NAMES.length],
      bibNumber: settings.useBib ? (useReal ? participants[at % participants.length].bibNumber : String(1001 + (at % 240) * 37)) : '',
      label,
    };
  }), [live, view, roll, count, useReal, participants, settings.useBib, round]);

  const slotFlags = useCallback((i) => ({
    spinning: view === 'spinning',
    winner: live ? Boolean(round.slots[i]?.record) : view === 'winner',
    fresh: Boolean(demo?.done),
  }), [view, live, round, demo?.done]);

  return (
    <div ref={frameRef} className="stage-frame">
      <div inert style={{ height }}>
        <SpinStage
          preview
          still={still}
          settings={settings}
          screen={size}
          participants={useReal ? participants : demo ? SAMPLE_PEOPLE : undefined}
          round={{
            ...round,
            quota: count,
            prizes: round.prizes.map((p) => ({ ...p, quota: quotaOf(p) })),
          }}
          rounds={rounds.filter((r) => r.session === round.session).map((r) => ({ id: r.id, name: r.title, done: r.done, active: r === round }))}
          sessions={[...new Set(rounds.map((r) => r.session))].map((name) => ({ name, active: name === round.session }))}
          eligibleCount={eligibleCount ?? (participants.length || 250)}
          slots={slots}
          slotFlags={slotFlags}
          nav={rounds.length > 1 ? {} : null}
          confetti={demo?.done ? { phase: 'top', cycle: demo.done } : null}
          intro={view === 'intro' ? { auto: true, count: 3 } : null}
          controls={view === 'spinning' ? (
            <>
              <SpinProgress progress={demo?.progress ?? 0.6} variant={settings.progressStyle} />
              <button className="stage-btn stage-btn-stop"><Square /> Berhenti</button>
            </>
          ) : !(live && round.done) && (
            <button className="stage-btn stage-btn-start"><Shuffle /> Mulai acak</button>
          )}
        />
      </div>
    </div>
  );
};

export default SampleStage;
