import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { ChevronRight, Trophy, ArrowRight } from 'lucide-react';
import { startDrumRoll, stopDrumRoll, playWinnerSound } from '../../utils/sounds';
import SpinStage from './SpinStage';
import RunnerProgress from './RunnerProgress';

// Slot content: BIB number on top (large) and BIB name below (smaller), stacked in one column.
// Returns '?' placeholder when there's no participant to show yet.
const toSlotItem = (p) => {
  if (!p) return '?';
  return { bibNumber: p.bibNumber || '', name: p.name };
};

const SpinScreen = () => {
  const { participants, prizes, settings, winners, setWinners } = useStore();
  const { toast } = useToast();
  const [spinning, setSpinning] = useState(false);
  const [currentNames, setCurrentNames] = useState([]);
  const [showWinEffect, setShowWinEffect] = useState(false);
  const [prizeIndex, setPrizeIndex] = useState(0);
  const [countdownProgress, setCountdownProgress] = useState(0); // 0 to 1
  const [showCountdown, setShowCountdown] = useState(false);

  // Intro Showcase State
  const [showIntro, setShowIntro] = useState(false);
  const [introCount, setIntroCount] = useState(3);
  const [introAutoRun, setIntroAutoRun] = useState(true);

  // Confetti: cycles top-drop -> left/right side-burst -> loop, one phase at a time
  // (never both at once) so the two effects don't visually collide.
  const [confettiPhase, setConfettiPhase] = useState('top');
  const [confettiCycle, setConfettiCycle] = useState(0);
  const confettiTimerRef = useRef(null);

  // Respin state
  const [absentIndexes, setAbsentIndexes] = useState(new Set());
  const [respinning, setRespinning] = useState(false);
  const [respinTargets, setRespinTargets] = useState([]);

  const spinInterval = useRef(null);
  const spinTimeout = useRef(null);
  const spinningRef = useRef(false);
  const slowdownPhase = useRef(false);
  const countdownInterval = useRef(null);
  const spinStartTime = useRef(null);
  const rafRef = useRef(null);
  const finalWinnersRef = useRef([]);
  const respinningRef = useRef(false);
  const targetIndexesRef = useRef([]);
  const runActualSpinRef = useRef(null);

  const allPrizes = prizes;

  // Loop confetti phases one at a time: top-drop finishes fully, then the side
  // bursts finish fully, then it repeats — kept sequential so they never overlap.
  useEffect(() => {
    clearTimeout(confettiTimerRef.current);
    if (!showWinEffect) return;

    const TOP_PHASE_MS = 7200; // covers worst case: 2s delay + 5s fall duration
    const SIDE_PHASE_MS = 5200; // covers worst case: 1.2s delay + 3.8s burst duration

    setConfettiPhase('top');
    setConfettiCycle(c => c + 1);

    const runTopPhase = () => {
      setConfettiPhase('top');
      setConfettiCycle(c => c + 1);
      confettiTimerRef.current = setTimeout(runSidesPhase, TOP_PHASE_MS);
    };
    const runSidesPhase = () => {
      setConfettiPhase('sides');
      setConfettiCycle(c => c + 1);
      confettiTimerRef.current = setTimeout(runTopPhase, SIDE_PHASE_MS);
    };
    confettiTimerRef.current = setTimeout(runSidesPhase, TOP_PHASE_MS);

    return () => clearTimeout(confettiTimerRef.current);
  }, [showWinEffect]);

  const sessions = useMemo(() => {
    const seen = new Set();
    return allPrizes
      .map(p => p.session)
      .filter(s => { if (seen.has(s)) return false; seen.add(s); return true; });
  }, [allPrizes]);

  const activePrize = allPrizes.length > 0 && prizeIndex < allPrizes.length
    ? allPrizes[prizeIndex]
    : null;

  const currentSession = activePrize ? activePrize.session : sessions[0] || '';
  const prizesInSession = allPrizes.filter(p => p.session === currentSession);
  const prizeIndexInSession = activePrize ? prizesInSession.findIndex(p => p.id === activePrize.id) : 0;

  const drawnWinnersForPrize = activePrize
    ? winners.filter(w => w.prizeId === activePrize.id)
    : [];
  const isPrizeDrawn = activePrize
    ? drawnWinnersForPrize.length >= activePrize.quota
    : false;

  const isSessionComplete = prizesInSession.every(p =>
    winners.filter(w => w.prizeId === p.id).length >= p.quota
  );

  const isAllComplete = allPrizes.length > 0 && allPrizes.every(p =>
    winners.filter(w => w.prizeId === p.id).length >= p.quota
  );

  const eligibleParticipants = participants.filter(p => {
    if (!p.isPresent) return false;
    if (settings.allowDuplicate) {
      const winsForThisPrize = winners.filter(w => w.prizeId === activePrize?.id);
      return !winsForThisPrize.some(w => w.participantId === p.id);
    }
    return !winners.some(w => w.participantId === p.id);
  });

  const slotCount = activePrize ? Math.max(1, Number(activePrize.quota) || 1) : 1;

  const notEnoughParticipants = !isPrizeDrawn && activePrize && eligibleParticipants.length < slotCount;

  const goNextSession = () => {
    const currentSessionIdx = sessions.indexOf(currentSession);
    if (currentSessionIdx < sessions.length - 1) {
      const nextSession = sessions[currentSessionIdx + 1];
      const firstPrizeInNextSession = allPrizes.findIndex(p => p.session === nextSession);
      if (firstPrizeInNextSession >= 0) setPrizeIndex(firstPrizeInNextSession);
    }
  };

  const goToSession = (session) => {
    if (spinning || respinning) return;
    const idx = allPrizes.findIndex(p => p.session === session);
    if (idx >= 0) setPrizeIndex(idx);
  };

  const hasNextSession = sessions.indexOf(currentSession) < sessions.length - 1;
  const nextSessionName = hasNextSession ? sessions[sessions.indexOf(currentSession) + 1] : null;

  // Cleanup on prize change
  useEffect(() => {
    setSpinning(false);
    setShowWinEffect(false);
    setShowCountdown(false);
    setShowIntro(false);
    setCountdownProgress(0);
    setAbsentIndexes(new Set());
    setRespinning(false);
    spinningRef.current = false;
    respinningRef.current = false;
    slowdownPhase.current = false;
    clearInterval(spinInterval.current);
    clearTimeout(spinTimeout.current);
    clearInterval(countdownInterval.current);
    cancelAnimationFrame(rafRef.current);
    stopDrumRoll();

    if (activePrize) {
      const drawn = winners.filter(w => w.prizeId === activePrize.id);
      if (drawn.length > 0) {
        setCurrentNames(drawn.map(w => toSlotItem(w)));
        setShowWinEffect(true);
      } else {
        setCurrentNames(Array(slotCount).fill('?'));
      }
    } else {
      setCurrentNames(['?']);
    }
  }, [prizeIndex, allPrizes.length]);

  const getRandomNames = useCallback((count) => {
    const shuffled = [...eligibleParticipants].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count).map(p => toSlotItem(p));
  }, [eligibleParticipants]);

  const toggleAbsent = (index) => {
    if (spinning || !isPrizeDrawn) return;
    const next = new Set(absentIndexes);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    setAbsentIndexes(next);
  };

  // ========== INTRO SHOWCASE & SPIN LOGIC ==========
  const triggerShowcase = () => {
    if (!activePrize) return;
    setIntroCount(0);
    setIntroAutoRun(false);
    setShowIntro(true);
  };

  const startSpin = () => {
    if (isPrizeDrawn) {
      toast.warning("Hadiah ini sudah selesai diundi!", { title: "Undian Selesai" });
      return;
    }
    if (!activePrize) {
      toast.error("Belum ada data hadiah! Silakan tambahkan hadiah di panel Admin terlebih dahulu.", { title: "Data Hadiah Kosong" });
      return;
    }
    if (eligibleParticipants.length < slotCount) {
      toast.error(`Peserta tersedia (${eligibleParticipants.length}) tidak cukup untuk kuota (${slotCount}). Silakan tambahkan atau aktifkan peserta di panel Admin.`, { title: "Peserta Tidak Cukup" });
      return;
    }
    setIntroCount(3);
    setIntroAutoRun(true);
    setShowIntro(true);
    startDrumRoll();
  };

  const runActualSpin = () => {
    if (isPrizeDrawn || !activePrize || eligibleParticipants.length < slotCount) return;
    setShowIntro(false);
    setSpinning(true);
    setRespinning(false);
    setAbsentIndexes(new Set());
    spinningRef.current = true;
    respinningRef.current = false;
    targetIndexesRef.current = [];
    slowdownPhase.current = false;
    setShowWinEffect(false);
    setShowCountdown(true);
    setCountdownProgress(0);
    startDrumRoll();

    const duration = (settings.spinDuration || 5) * 1000;
    spinStartTime.current = Date.now();

    // ----------------------------------------------------------------------
    // LOGIKA PENENTUAN PEMENANG (DI SINI LOKASINYA)
    // ----------------------------------------------------------------------
    // Pemenang sebenarnya sudah ditentukan di awal ketika tombol spin ditekan.
    // Kita mengambil array peserta yang memenuhi syarat (eligibleParticipants), 
    // mengacaknya menggunakan fungsi sort dan Math.random(), 
    // lalu mengambil sejumlah elemen sesuai kuota (slotCount).
    // Array ini disimpan di finalWinnersRef untuk digunakan pada saat animasi selesai.
    // ----------------------------------------------------------------------
    finalWinnersRef.current = [...eligibleParticipants].sort(() => 0.5 - Math.random()).slice(0, slotCount);

    // Smooth countdown progress via requestAnimationFrame
    const animateCountdown = () => {
      if (!spinningRef.current) return;
      const elapsed = Date.now() - spinStartTime.current;
      const progress = Math.min(elapsed / duration, 1);
      setCountdownProgress(progress);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animateCountdown);
      }
    };
    rafRef.current = requestAnimationFrame(animateCountdown);

    // Easing-based spin: starts fast, then directly locks onto final winners during the blinking phase
    let lastSwapTime = 0;

    // ----------------------------------------------------------------------
    // LOGIKA ANIMASI SPIN
    // ----------------------------------------------------------------------
    const runSpin = () => {
      if (!spinningRef.current) return;
      const elapsed = Date.now() - spinStartTime.current;
      const progress = Math.min(elapsed / duration, 1);

      // Selama progress belum 100% (progress < 1), 
      // tampilkan nama acak dengan interval 50ms (agar terlihat berputar cepat)
      if (progress < 1) {
        if (elapsed - lastSwapTime >= 50) {
          lastSwapTime = elapsed;
          setCurrentNames(getRandomNames(slotCount));
        }
      }

      // Jika progress sudah 100%, hentikan animasi dan tampilkan pemenang sebenarnya
      if (progress >= 1) {
        doFinalStop();
        return;
      }
      spinInterval.current = requestAnimationFrame(runSpin);
    };
    spinInterval.current = requestAnimationFrame(runSpin);
  };
  runActualSpinRef.current = runActualSpin;

  // Handle Intro Showcase Auto Countdown
  useEffect(() => {
    let timer = null;
    if (showIntro && introAutoRun) {
      if (introCount > 0) {
        timer = setTimeout(() => {
          setIntroCount(prev => prev - 1);
        }, 1000);
      } else {
        setShowIntro(false);
        if (runActualSpinRef.current) runActualSpinRef.current();
      }
    }
    return () => clearTimeout(timer);
  }, [showIntro, introAutoRun, introCount]);

  const startRespin = () => {
    if (spinning || absentIndexes.size === 0 || !activePrize) return;

    const disqualifiedIds = Array.from(absentIndexes)
      .map(idx => drawnWinnersForPrize[idx]?.participantId)
      .filter(Boolean);

    const lockedWinnerIds = drawnWinnersForPrize
      .filter((_, idx) => !absentIndexes.has(idx))
      .map(w => w.participantId);

    const availablePool = participants.filter(p => {
      if (!p.isPresent) return false;
      if (disqualifiedIds.includes(p.id)) return false;
      if (settings.allowDuplicate) {
        return !lockedWinnerIds.includes(p.id);
      }
      const allOtherWinnerIds = winners
        .filter(w => !Array.from(absentIndexes).map(i => drawnWinnersForPrize[i]?.id).includes(w.id))
        .map(w => w.participantId);
      return !allOtherWinnerIds.includes(p.id) && !lockedWinnerIds.includes(p.id);
    });

    const countNeeded = absentIndexes.size;
    if (availablePool.length < countNeeded) {
      toast.error(`Peserta tersedia (${availablePool.length}) tidak cukup untuk mengundi ulang ${countNeeded} slot kosong.`, { title: 'Gagal Undi Ulang' });
      return;
    }

    setSpinning(true);
    setRespinning(true);
    spinningRef.current = true;
    respinningRef.current = true;
    slowdownPhase.current = false;
    setShowWinEffect(false);
    setShowCountdown(true);
    setCountdownProgress(0);
    startDrumRoll();

    const duration = (settings.spinDuration || 5) * 1000;
    spinStartTime.current = Date.now();

    finalWinnersRef.current = [...availablePool].sort(() => 0.5 - Math.random()).slice(0, countNeeded);
    targetIndexesRef.current = Array.from(absentIndexes);
    setRespinTargets(targetIndexesRef.current);

    const animateCountdown = () => {
      if (!spinningRef.current) return;
      const elapsed = Date.now() - spinStartTime.current;
      const progress = Math.min(elapsed / duration, 1);
      setCountdownProgress(progress);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animateCountdown);
      }
    };
    rafRef.current = requestAnimationFrame(animateCountdown);

    let lastSwapTime = 0;

    const runRespin = () => {
      if (!spinningRef.current) return;
      const elapsed = Date.now() - spinStartTime.current;
      const progress = Math.min(elapsed / duration, 1);

      // Keep rotating names rapidly until the very end
      if (progress < 1) {
        if (elapsed - lastSwapTime >= 50) {
          lastSwapTime = elapsed;
          const randomPool = [...availablePool].sort(() => 0.5 - Math.random());
          setCurrentNames(prevNames => {
            const nextNames = [...prevNames];
            targetIndexesRef.current.forEach((slotIdx, i) => {
              nextNames[slotIdx] = toSlotItem(randomPool[i % randomPool.length]);
            });
            return nextNames;
          });
        }
      }

      if (progress >= 1) {
        doFinalStop();
        return;
      }
      spinInterval.current = requestAnimationFrame(runRespin);
    };
    spinInterval.current = requestAnimationFrame(runRespin);
  };

  // ----------------------------------------------------------------------
  // LOGIKA PENYELESAIAN SPIN DAN PENYIMPANAN DATA
  // ----------------------------------------------------------------------
  const doFinalStop = () => {
    if (!spinningRef.current) return;
    spinningRef.current = false;
    slowdownPhase.current = false;

    // Hentikan semua animasi dan timer
    cancelAnimationFrame(spinInterval.current);
    cancelAnimationFrame(rafRef.current);
    clearTimeout(spinTimeout.current);
    clearInterval(countdownInterval.current);

    stopDrumRoll();
    playWinnerSound();

    const timestamp = new Date().toISOString();

    if (respinningRef.current) {
      const newWinners = finalWinnersRef.current;
      const targetIndices = targetIndexesRef.current;

      setCurrentNames(prevNames => {
        const updated = [...prevNames];
        targetIndices.forEach((slotIdx, i) => {
          if (newWinners[i]) {
            updated[slotIdx] = toSlotItem(newWinners[i]);
          }
        });
        return updated;
      });

      setWinners(prev => {
        const nextWinners = [...prev];
        targetIndices.forEach((slotIdx, i) => {
          const oldWinnerRecord = drawnWinnersForPrize[slotIdx];
          const replacementPerson = newWinners[i];
          if (!replacementPerson) return;

          const newRecord = {
            id: `win-${Date.now()}-${Math.random()}`,
            participantId: replacementPerson.id,
            bibNumber: replacementPerson.bibNumber,
            name: replacementPerson.name,
            prizeName: activePrize.name,
            prizeId: activePrize.id,
            session: activePrize.session,
            timestamp
          };

          if (oldWinnerRecord) {
            const indexInPrev = nextWinners.findIndex(w => w.id === oldWinnerRecord.id);
            if (indexInPrev !== -1) {
              nextWinners[indexInPrev] = newRecord;
            } else {
              nextWinners.push(newRecord);
            }
          } else {
            nextWinners.push(newRecord);
          }
        });
        return nextWinners;
      });

      setRespinning(false);
      respinningRef.current = false;
      setAbsentIndexes(new Set());
    } else {
      // ----------------------------------------------------------------------
      // PENENTUAN PEMENANG AKHIR (BUKAN RESPIN)
      // ----------------------------------------------------------------------
      // Mengambil pemenang yang sudah ditentukan di awal (finalWinnersRef)
      const finalWinners = finalWinnersRef.current;
      
      // Update UI untuk menampilkan nama pemenang asli
      setCurrentNames(finalWinners.map(p => toSlotItem(p)));

      // Bentuk data record pemenang untuk disimpan
      const newWinnerRecords = finalWinners.map(w => ({
        id: `win-${Date.now()}-${Math.random()}`,
        participantId: w.id,
        bibNumber: w.bibNumber,
        name: w.name,
        prizeName: activePrize.name,
        prizeId: activePrize.id,
        session: activePrize.session,
        timestamp
      }));
      
      // Tambahkan pemenang ke state global/context (setWinners)
      setWinners(prev => [...prev, ...newWinnerRecords]);
    }

    setSpinning(false);
    setShowWinEffect(true);
    setCountdownProgress(1);

    setTimeout(() => setShowCountdown(false), 800);
  };

  const stopSpin = () => {
    if (!spinningRef.current) return;

    cancelAnimationFrame(spinInterval.current);
    cancelAnimationFrame(rafRef.current);
    clearTimeout(spinTimeout.current);

    slowdownPhase.current = true;

    // Directly lock onto final winners without any further random name swaps during slowdown/blinking
    if (respinningRef.current) {
      setCurrentNames(prevNames => {
        const nextNames = [...prevNames];
        targetIndexesRef.current.forEach((slotIdx, i) => {
          nextNames[slotIdx] = toSlotItem(finalWinnersRef.current[i]);
        });
        return nextNames;
      });
    } else {
      const finals = finalWinnersRef.current.map(p => toSlotItem(p));
      setCurrentNames(finals);
    }

    // Allow the locked winning names to blink/pulse for 800ms before finalizing
    spinTimeout.current = setTimeout(() => {
      doFinalStop();
    }, 800);
  };

  const goNextPrize = () => {
    if (prizeIndex < allPrizes.length - 1) setPrizeIndex(prizeIndex + 1);
  };
  const goPrevPrize = () => {
    if (prizeIndex > 0) setPrizeIndex(prizeIndex - 1);
  };

  const isFirstPrize = prizeIndex === 0;
  const isLastPrize = prizeIndex >= allPrizes.length - 1;
  const interactive = Boolean(activePrize) && isPrizeDrawn && !spinning && !respinning;

  const slotFlags = (index) => {
    const absent = !spinning && !respinning && absentIndexes.has(index);
    const isTarget = respinning && respinTargets.includes(index);
    return {
      spinning: spinning && (!respinning || isTarget),
      winner: showWinEffect && !absent && !respinning,
      absent,
      locked: respinning && !isTarget,
      interactive,
    };
  };

  const startFromIntro = () => {
    setShowIntro(false);
    runActualSpinRef.current?.();
  };

  let warning = null;
  if (!activePrize) {
    warning = { severe: true, text: 'Belum ada data hadiah untuk diundi. Silakan tambahkan hadiah di panel Admin terlebih dahulu.' };
  } else if (notEnoughParticipants) {
    warning = { text: `Peserta tersedia (${eligibleParticipants.length}) kurang dari kuota (${slotCount}).` };
  }

  const renderControls = () => {
    if (spinning) {
      return (
        <>
          {showCountdown && <RunnerProgress progress={countdownProgress} />}
          <button className="stage-btn stage-btn-stop" onClick={stopSpin}>Berhenti</button>
        </>
      );
    }
    if (!activePrize) {
      return <button className="stage-btn stage-btn-error" onClick={startSpin}>⚠️ Hadiah Kosong</button>;
    }
    if (isPrizeDrawn) {
      if (absentIndexes.size > 0) {
        return (
          <>
            <button className="stage-btn stage-btn-respin" onClick={startRespin}>🎲 Undi Ulang ({absentIndexes.size} Slot)</button>
            <button className="stage-btn stage-btn-ghost" onClick={() => setAbsentIndexes(new Set())}>Batal Tandai</button>
          </>
        );
      }
      const toNextSession = isSessionComplete && hasNextSession;
      return (
        <>
          {isAllComplete && isLastPrize && (
            <div className="spin-complete-msg">
              <Trophy />
              <span>Semua hadiah sudah diundi! Selamat kepada para pemenang! 🎉</span>
            </div>
          )}
          {toNextSession && (
            <button className="stage-btn stage-btn-start" onClick={goNextSession}><ArrowRight /> Lanjut ke {nextSessionName}</button>
          )}
          {!isLastPrize && !toNextSession && (
            <button className="stage-btn stage-btn-next" onClick={goNextPrize}>Hadiah Selanjutnya <ChevronRight /></button>
          )}
        </>
      );
    }
    if (notEnoughParticipants) {
      return (
        <button className="stage-btn stage-btn-warn" onClick={startSpin}>
          ⚠️ Peserta Tidak Cukup ({eligibleParticipants.length}/{slotCount})
        </button>
      );
    }
    return (
      <button className="stage-btn stage-btn-start" style={{ backgroundColor: settings.btnColor }} onClick={startSpin}>Mulai Acak</button>
    );
  };

  const isDrawn = (p) => winners.filter(w => w.prizeId === p.id).length >= p.quota;

  return (
    <div className="spin-page">
      <SpinStage
        settings={settings}
        participants={participants}
        prize={activePrize}
        prizes={prizesInSession.map(p => ({ id: p.id, name: p.name, done: isDrawn(p), active: p.id === activePrize?.id }))}
        sessions={sessions.map(name => ({
          name,
          active: name === currentSession,
          done: allPrizes.filter(p => p.session === name).every(isDrawn),
        }))}
        eligibleCount={eligibleParticipants.length}
        names={currentNames}
        slotFlags={slotFlags}
        warning={warning}
        confetti={showWinEffect ? { phase: confettiPhase, cycle: confettiCycle } : null}
        intro={showIntro ? {
          auto: introAutoRun,
          count: introCount,
          canStart: !isPrizeDrawn && !notEnoughParticipants,
          onStart: startFromIntro,
          onClose: () => { setShowIntro(false); stopDrumRoll(); },
        } : null}
        nav={allPrizes.length > 1 ? {
          prev: isFirstPrize ? undefined : goPrevPrize,
          next: isLastPrize ? undefined : goNextPrize,
          disabled: spinning,
        } : null}
        onSelectPrize={(id) => setPrizeIndex(allPrizes.findIndex(p => p.id === id))}
        onSelectSession={goToSession}
        onShowcase={triggerShowcase}
        onToggleSlot={toggleAbsent}
        controls={renderControls()}
      />
    </div>
  );
};

export default SpinScreen;
