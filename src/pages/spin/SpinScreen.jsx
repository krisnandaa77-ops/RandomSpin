import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Trophy, ArrowRight, Shuffle, Square, Undo2, AlertTriangle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { startDrumRoll, stopDrumRoll, playWinnerSound } from '../../utils/sounds';
import { buildRounds, pickRandom, quotaOf } from '../../utils/rounds';
import { resolveMedia } from '../../utils/mediaStore';
import { CLOUD } from '../../cloud/config';
import { endTurn, takeTurn, useSync } from '../../cloud/sync';
import SpinStage from './SpinStage';
import SpinProgress from './SpinProgress';

const SWAP_MS = 50; // how often the cycling names change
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
  const [fresh, setFresh] = useState(NONE); // slot indexes just drawn, revealed one after another
  const [progress, setProgress] = useState(0);
  const drawRef = useRef(null); // the draw in progress, see beginDraw

  // With several screens open, only one draws at a time.
  const { drawing, online } = useSync();
  const drawnElsewhere = Boolean(drawing) && !drawing.mine;
  const [asking, setAsking] = useState(false);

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
      drawRef.current = null;
    }
    stopDrumRoll();
  };
  useEffect(() => () => { cancelDraw(); endTurn(); }, []);

  // Fetch every picture now, so a lost connection later doesn't leave a prize without one.
  useEffect(() => {
    if (CLOUD) for (const { image } of prizes) if (image) resolveMedia(image).catch(() => {});
  }, [prizes]);

  const goTo = (id) => {
    if (spinning) return;
    endTurn();
    setPhase('idle');
    setAbsent(NONE);
    setFresh(NONE);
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
    setFresh(new Set(picks.map((pick) => pick.slotIndex)));
    setPhase('idle');
    endTurn();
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
    setFresh(NONE);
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

  const stopDraw = () => {
    if (drawRef.current) finishDraw();
  };

  const startSpin = () => {
    if (!round) {
      toast.error('Tambahkan hadiah dulu di halaman Hadiah, lalu kembali ke layar ini.', { title: 'Belum ada hadiah' });
    } else if (notEnough) {
      toast.error(`Dibutuhkan ${pending.length} peserta, yang tersedia ${eligible.length}. Tambah peserta atau ubah statusnya menjadi hadir.`, { title: 'Peserta tidak cukup' });
    } else if (canDraw) {
      inTurn('intro');
    }
  };

  const startFromIntro = () => {
    if (canDraw) {
      beginDraw(pending);
    } else {
      setPhase('idle');
      endTurn();
    }
  };

  // What to do once it is this screen's turn. Goes through a ref because the latest data, which
  // arrives together with the turn, may have changed what can still be drawn.
  const actions = {
    intro: () => {
      setIntroCount(INTRO_SECONDS);
      setPhase('intro');
      startDrumRoll();
    },
    now: startFromIntro,
    redraw: () => beginDraw([...absent].sort((a, b) => a - b)),
  };
  const possible = { intro: canDraw, now: canDraw, redraw: absent.size > 0 && eligible.length >= absent.size };
  const latest = useRef(null);
  useEffect(() => { latest.current = { actions, possible }; });

  const inTurn = async (action) => {
    if (!CLOUD) {
      actions[action]();
      return;
    }
    if (asking) return;
    setAsking(true);
    const turn = await takeTurn();
    await new Promise((resolve) => setTimeout(resolve)); // let the new data reach the screen
    setAsking(false);
    if (turn.busy) {
      toast.warning(`${turn.busy} sedang mengundi di layar lain. Tunggu sampai selesai.`);
      return;
    }
    if (!latest.current.possible[action]) {
      endTurn();
      setPhase('idle');
      toast.info('Hadiah ini baru saja diundi di layar lain.');
      return;
    }
    latest.current.actions[action]();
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
    inTurn('redraw');
  };

  const toggleAbsent = (slotIndex) => {
    const next = new Set(absent);
    if (!next.delete(slotIndex)) next.add(slotIndex);
    setFresh(NONE);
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
      fresh: !spinning && fresh.has(i),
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
    const waiting = <button className="stage-btn stage-btn-ghost" disabled><Shuffle /> Sedang diundi di layar lain</button>;
    if (round && !round.done && drawnElsewhere) return waiting;
    if (!round || notEnough) {
      return (
        <button className="stage-btn stage-btn-warn" onClick={startSpin}>
          <AlertTriangle /> {round ? `Peserta kurang (${eligible.length}/${pending.length})` : 'Hadiah kosong'}
        </button>
      );
    }
    if (!round.done) {
      return (
        <button className="stage-btn stage-btn-start" onClick={startSpin} disabled={asking}>
          <Shuffle /> Mulai acak
        </button>
      );
    }
    if (absent.size > 0) {
      if (drawnElsewhere) return waiting;
      return (
        <>
          <button className="stage-btn stage-btn-respin" onClick={redrawAbsent} disabled={asking}><Shuffle /> Undi ulang {absent.size} orang</button>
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
          done: round.done,
          prizes: round.prizes.map((p) => ({ id: p.id, name: p.name, image: p.image, quota: quotaOf(p) })),
        }}
        rounds={rounds.filter((r) => r.session === round.session).map((r) => ({ id: r.id, name: r.title, done: r.done, active: r === round }))}
        sessions={sessions.map((name) => ({
          name,
          active: name === round.session,
          done: rounds.every((r) => r.session !== name || r.done),
        }))}
        eligibleCount={eligible.length}
        offline={CLOUD && !online}
        slots={slots}
        slotFlags={slotFlags}
        warning={warning}
        confetti={confetti}
        intro={phase === 'intro' || phase === 'showcase' ? {
          auto: phase === 'intro',
          count: introCount,
          canStart: canDraw,
          onStart: phase === 'intro' ? startFromIntro : () => inTurn('now'),
          onClose: () => { setPhase('idle'); stopDrumRoll(); endTurn(); },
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
