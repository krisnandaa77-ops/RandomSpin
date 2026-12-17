import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Trophy, ArrowRight, Shuffle, Square, Undo2, AlertTriangle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { startDrumRoll, stopDrumRoll, playWinnerSound } from '../../utils/sounds';
import { buildRounds, pickRandom, quotaOf } from '../../utils/rounds';
import SpinStage from './SpinStage';
import SpinProgress from './SpinProgress';

const SWAP_MS = 50; // how often the cycling names change
const LOCK_MS = 800; // after "Berhenti": final names pulse this long before they are recorded
const INTRO_SECONDS = 3;
const NONE = new Set();

// Confetti alternates between falling from the top and bursting from the sides, never both at once.
const CONFETTI_MS = { top: 7200, sides: 5200 };

const useConfetti = (active, key) => {
  const [state, setState] = useState({ phase: 'top', cycle: 0 });
  useEffect(() => {
    if (!active) return undefined;
    let timer;
    const run = (phase) => {
      setState((prev) => ({ phase, cycle: prev.cycle + 1 }));
      timer = setTimeout(run, CONFETTI_MS[phase], phase === 'top' ? 'sides' : 'top');
    };
    run('top');
    return () => clearTimeout(timer);
  }, [active, key]);
  return active ? state : null;
};

const SpinScreen = () => {
  const { participants, prizes, settings, winners, setWinners } = useStore();
  const { toast } = useToast();

  const rounds = useMemo(() => buildRounds(prizes, winners, settings.drawMode), [prizes, winners, settings.drawMode]);
  const [roundId, setRoundId] = useState(() => (rounds.find((r) => !r.done) || rounds.at(-1))?.id);
  const index = Math.max(0, rounds.findIndex((r) => r.id === roundId));
  const round = rounds[index];

  const [phase, setPhase] = useState('idle'); // 'idle' | 'intro' | 'showcase' | 'spinning'
  const [introCount, setIntroCount] = useState(INTRO_SECONDS);
  const [absent, setAbsent] = useState(NONE); // slot indexes marked as not present
  const [rolling, setRolling] = useState(null); // slot index -> participant shown while spinning
  const [progress, setProgress] = useState(0);
  const drawRef = useRef(null); // the draw in progress, see beginDraw

  const spinning = phase === 'spinning';
  const pending = round ? round.slots.flatMap((slot, i) => (slot.record ? [] : [i])) : [];

  // Everyone who can still win this round. People marked absent keep their record until they are
  // replaced, so they can't be drawn again for the slot they just lost.
  const eligible = useMemo(() => {
    const records = settings.allowDuplicate ? (round?.slots || []).map((s) => s.record).filter(Boolean) : winners;
    const taken = new Set(records.map((w) => w.participantId));
    return participants.filter((p) => p.isPresent && !taken.has(p.id));
  }, [participants, winners, round, settings.allowDuplicate]);

  const notEnough = pending.length > 0 && eligible.length < pending.length;
  const canDraw = pending.length > 0 && !notEnough;

  const cancelDraw = () => {
    const draw = drawRef.current;
    if (draw) {
      cancelAnimationFrame(draw.frame);
      clearTimeout(draw.lockTimer);
      drawRef.current = null;
    }
    stopDrumRoll();
  };
  useEffect(() => cancelDraw, []);

  const goTo = (id) => {
    if (spinning) return;
    setPhase('idle');
    setAbsent(NONE);
    setRoundId(id);
  };

  const finishDraw = () => {
    const { picks } = drawRef.current;
    cancelDraw();
    playWinnerSound();

    const timestamp = new Date().toISOString();
    setWinners((prev) => {
      const next = [...prev];
      for (const { person, prize, replaces } of picks) {
        const record = {
          id: `win-${Date.now()}-${Math.random()}`,
          participantId: person.id,
          bibNumber: person.bibNumber || '',
          name: person.name,
          prizeName: prize.name,
          prizeId: prize.id,
          session: prize.session,
          timestamp,
        };
        const at = replaces ? next.findIndex((w) => w.id === replaces) : -1;
        if (at === -1) next.push(record);
        else next[at] = record;
      }
      return next;
    });
    setRolling(null);
    setPhase('idle');
  };

  // ----------------------------------------------------------------------
  // PENENTUAN PEMENANG
  // Pemenang ditentukan di sini, saat acakan dimulai: peserta yang masih berhak diacak, lalu
  // diambil sebanyak slot yang harus diisi. Nama yang berganti-ganti di layar hanya animasi.
  // ----------------------------------------------------------------------
  const beginDraw = (slotIndexes) => {
    const people = pickRandom(eligible, slotIndexes.length);
    const draw = {
      picks: slotIndexes.map((slotIndex, i) => ({
        slotIndex,
        person: people[i],
        prize: round.slots[slotIndex].prize,
        replaces: round.slots[slotIndex].record?.id,
      })),
      startedAt: Date.now(),
      duration: Math.max(1, Number(settings.spinDuration) || 5) * 1000,
      lastSwap: -SWAP_MS,
    };
    cancelDraw();
    drawRef.current = draw;
    setAbsent(NONE);
    setPhase('spinning');
    startDrumRoll();

    const tick = () => {
      const elapsed = Date.now() - draw.startedAt;
      if (elapsed >= draw.duration) {
        finishDraw();
        return;
      }
      setProgress(elapsed / draw.duration);
      if (elapsed - draw.lastSwap >= SWAP_MS) {
        draw.lastSwap = elapsed;
        const shown = pickRandom(eligible, slotIndexes.length);
        setRolling(new Map(slotIndexes.map((slotIndex, i) => [slotIndex, shown[i]])));
      }
      draw.frame = requestAnimationFrame(tick);
    };
    tick();
  };

  // "Berhenti": show the final names right away, record them after a short pause.
  const stopDraw = () => {
    const draw = drawRef.current;
    if (!draw || draw.lockTimer) return;
    cancelAnimationFrame(draw.frame);
    setRolling(new Map(draw.picks.map((pick) => [pick.slotIndex, pick.person])));
    draw.lockTimer = setTimeout(finishDraw, LOCK_MS);
  };

  const startSpin = () => {
    if (!round) {
      toast.error('Tambahkan hadiah dulu di halaman Hadiah, lalu kembali ke layar ini.', { title: 'Belum ada hadiah' });
    } else if (notEnough) {
      toast.error(`Dibutuhkan ${pending.length} peserta, yang tersedia ${eligible.length}. Tambah peserta atau ubah statusnya menjadi hadir.`, { title: 'Peserta tidak cukup' });
    } else if (canDraw) {
      setIntroCount(INTRO_SECONDS);
      setPhase('intro');
      startDrumRoll();
    }
  };

  const startFromIntro = () => {
    if (canDraw) beginDraw(pending);
    else setPhase('idle');
  };
  const startFromIntroRef = useRef(startFromIntro);
  useEffect(() => { startFromIntroRef.current = startFromIntro; });

  useEffect(() => {
    if (phase !== 'intro') return undefined;
    const timer = setTimeout(() => {
      if (introCount > 1) setIntroCount(introCount - 1);
      else startFromIntroRef.current();
    }, 1000);
    return () => clearTimeout(timer);
  }, [phase, introCount]);

  const redrawAbsent = () => {
    if (eligible.length < absent.size) {
      toast.error(`Dibutuhkan ${absent.size} peserta pengganti, yang tersedia ${eligible.length}.`, { title: 'Peserta tidak cukup' });
      return;
    }
    beginDraw([...absent].sort((a, b) => a - b));
  };

  const toggleAbsent = (slotIndex) => {
    const next = new Set(absent);
    if (!next.delete(slotIndex)) next.add(slotIndex);
    setAbsent(next);
  };

  const slots = useMemo(() => {
    if (!round) return [{}];
    const labelled = round.prizes.length > 1;
    return round.slots.map(({ prize, record }, i) => {
      const person = rolling?.get(i) || record;
      return {
        name: person?.name,
        bibNumber: settings.useBib ? person?.bibNumber : '',
        label: labelled ? prize.name : '',
      };
    });
  }, [round, rolling, settings.useBib]);

  const interactive = phase === 'idle' && Boolean(round?.done);
  const slotFlags = (i) => {
    const isTarget = Boolean(rolling?.has(i));
    const filled = Boolean(round?.slots[i]?.record);
    return {
      spinning: spinning && isTarget,
      locked: spinning && !isTarget && filled,
      winner: !spinning && filled && !absent.has(i),
      absent: !spinning && absent.has(i),
      interactive,
    };
  };

  const confetti = useConfetti(Boolean(round?.done) && !spinning, round?.id);

  const sessions = [...new Set(rounds.map((r) => r.session))];
  const nextRound = rounds[index + 1];

  let warning = null;
  if (!round) warning = { severe: true, text: 'Belum ada hadiah untuk acara ini.' };
  else if (notEnough) warning = { text: `Butuh ${pending.length} peserta, tersedia ${eligible.length}.` };

  const renderControls = () => {
    if (spinning) {
      return (
        <>
          <SpinProgress progress={progress} variant={settings.progressStyle} />
          <button className="stage-btn stage-btn-stop" onClick={stopDraw}><Square /> Berhenti</button>
        </>
      );
    }
    if (!round || notEnough) {
      return (
        <button className="stage-btn stage-btn-warn" onClick={startSpin}>
          <AlertTriangle /> {round ? `Peserta kurang (${eligible.length}/${pending.length})` : 'Hadiah kosong'}
        </button>
      );
    }
    if (!round.done) {
      return (
        <button className="stage-btn stage-btn-start" style={{ backgroundColor: settings.btnColor || undefined }} onClick={startSpin}>
          <Shuffle /> Mulai acak
        </button>
      );
    }
    if (absent.size > 0) {
      return (
        <>
          <button className="stage-btn stage-btn-respin" onClick={redrawAbsent}><Shuffle /> Undi ulang {absent.size} orang</button>
          <button className="stage-btn stage-btn-ghost" onClick={() => setAbsent(NONE)}><Undo2 /> Batal</button>
        </>
      );
    }
    if (nextRound) {
      return (
        <button className="stage-btn stage-btn-next" onClick={() => goTo(nextRound.id)}>
          {nextRound.session === round.session
            ? <>Hadiah berikutnya <ChevronRight /></>
            : <>Lanjut ke {nextRound.session} <ArrowRight /></>}
        </button>
      );
    }
    return rounds.every((r) => r.done) && (
      <div className="spin-complete-msg"><Trophy /><span>Semua hadiah sudah diundi. Selamat kepada para pemenang!</span></div>
    );
  };

  return (
    <div className="spin-page">
      <SpinStage
        settings={settings}
        participants={participants}
        busy={spinning}
        round={round && {
          id: round.id,
          title: round.title,
          session: round.session,
          quota: round.slots.length,
          prizes: round.prizes.map((p) => ({ id: p.id, name: p.name, image: p.image, quota: quotaOf(p) })),
        }}
        rounds={rounds.filter((r) => r.session === round.session).map((r) => ({ id: r.id, name: r.title, done: r.done, active: r === round }))}
        sessions={sessions.map((name) => ({
          name,
          active: name === round.session,
          done: rounds.every((r) => r.session !== name || r.done),
        }))}
        eligibleCount={eligible.length}
        slots={slots}
        slotFlags={slotFlags}
        warning={warning}
        confetti={confetti}
        intro={phase === 'intro' || phase === 'showcase' ? {
          auto: phase === 'intro',
          count: introCount,
          canStart: canDraw,
          onStart: startFromIntro,
          onClose: () => { setPhase('idle'); stopDrumRoll(); },
        } : null}
        nav={rounds.length > 1 ? {
          prev: index > 0 ? () => goTo(rounds[index - 1].id) : undefined,
          next: nextRound ? () => goTo(nextRound.id) : undefined,
        } : null}
        onSelectRound={goTo}
        onSelectSession={(session) => goTo(rounds.find((r) => r.session === session).id)}
        onShowcase={() => setPhase('showcase')}
        onToggleSlot={toggleAbsent}
        controls={renderControls()}
      />
    </div>
  );
};

export default SpinScreen;
