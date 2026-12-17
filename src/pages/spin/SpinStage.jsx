import React, { useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, Trophy, AlertTriangle, Gift, Check, Shuffle, SkipForward, X } from 'lucide-react';
import { useMedia } from '../../hooks/useMedia';
import { useElementSize } from '../../hooks/useElementSize';
import { useFontsReady } from '../../hooks/useFontsReady';
import { computeStage, solveGrid, fitHeading } from '../../utils/stageLayout';
import { lineWidths, measureEntries } from '../../utils/textMeasure';
import { getTheme } from '../../config/stageThemes';
import StoredImage from '../../components/StoredImage';
import Confetti from './Confetti';
import '../../styles/spin.css';

const px = (value) => `${value}px`;

const Background = ({ media, settings }) => {
  if (!media) return null;
  const style = { objectFit: settings.backgroundFit, objectPosition: settings.backgroundPosition };
  return media.isVideo
    ? <video key={media.url} src={media.url} className="spin-bg" style={style} autoPlay loop muted playsInline />
    : <img src={media.url} alt="" className="spin-bg" style={style} />;
};

// Keeps the active tab/dot visible when the row is too long and scrolls sideways.
const ScrollRow = ({ className, activeKey, children }) => {
  const ref = useRef(null);
  useEffect(() => {
    const row = ref.current;
    const active = row?.querySelector('.active');
    if (active) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.clientWidth) / 2;
  }, [activeKey]);
  return <div ref={ref} className={className}>{children}</div>;
};

const Slot = ({ slot, index, grid, flags, numbered, colors, onToggle }) => {
  const { spinning, winner, absent, locked, interactive } = flags;
  const classes = ['winner-slot', spinning && 'spinning', winner && 'winner', absent && 'absent', locked && 'locked', interactive && 'interactive'];
  const toggle = () => onToggle(index);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: Math.min(index * 0.03, 0.4), duration: 0.25 }}
      className={classes.filter(Boolean).join(' ')}
      style={colors}
      {...(interactive && {
        onClick: toggle,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } },
        role: 'button',
        tabIndex: 0,
        'aria-pressed': Boolean(absent),
        title: absent ? 'Klik untuk membatalkan tanda tidak hadir' : 'Klik jika pemenang tidak hadir, lalu undi ulang',
      })}
    >
      <div className="slot-shine" />
      {absent && <span className="slot-badge slot-badge-absent">Tidak hadir</span>}
      {locked && <span className="slot-badge slot-badge-locked">Tetap menang</span>}
      {interactive && !absent && <span className="slot-badge slot-badge-hint">Tandai tidak hadir</span>}
      {numbered && <span className="slot-number">{index + 1}</span>}
      <div className="slot-text">
        {slot.bibNumber && <span className="slot-bib">{slot.bibNumber}</span>}
        <div className="slot-who">
          {slot.name
            ? <span className="slot-name" style={{ WebkitLineClamp: grid.lines }}>{slot.name}</span>
            : <span className="slot-placeholder">?</span>}
          {slot.label && <span className="slot-label">{slot.label}</span>}
        </div>
      </div>
    </motion.div>
  );
};

const MAX_INTRO_PRIZES = 6;

const PrizeIntro = ({ round, intro, settings, media }) => {
  const single = round.prizes.length === 1;
  const images = round.prizes.filter((p) => p.image).slice(0, 4);
  const listed = round.prizes.length > MAX_INTRO_PRIZES ? round.prizes.slice(0, MAX_INTRO_PRIZES - 1) : round.prizes;
  const hidden = round.prizes.length - listed.length;

  return (
    <div className="intro-overlay">
      <div className="intro-card">
        {media && !media.isVideo && <img src={media.url} alt="" className="intro-card-bg" />}
        <div className="intro-card-shade" />
        <div className="intro-prize">
          {images.length > 0
            ? images.map((p) => (
              <div key={p.id} className="intro-prize-cell"><StoredImage src={p.image} alt={p.name} className="intro-prize-image" /></div>
            ))
            : <Gift className="intro-prize-fallback" />}
        </div>
        <div className="intro-info">
          {single && round.session && <div className="intro-session">{round.session}</div>}
          <h1 className="intro-heading" style={{ color: settings.titleColor || undefined }}>{single ? round.title : round.session}</h1>
          {single ? (
            <div className="intro-quota"><strong>{round.quota}</strong> pemenang</div>
          ) : (
            <ul className="intro-list">
              {listed.map((p) => <li key={p.id}><span>{p.name}</span><strong>{p.quota} orang</strong></li>)}
              {hidden > 0 && <li><span>dan {hidden} hadiah lainnya</span></li>}
            </ul>
          )}
          {intro.auto ? (
            <>
              <div className="intro-timer">
                <span className="intro-timer-num">{intro.count}</span>
                <span>Undian segera dimulai</span>
              </div>
              <button className="stage-btn stage-btn-ghost" onClick={intro.onStart}><SkipForward /> Mulai sekarang</button>
            </>
          ) : intro.canStart && (
            <button className="stage-btn stage-btn-start" style={{ backgroundColor: settings.btnColor || undefined }} onClick={intro.onStart}>
              <Shuffle /> Mulai acak
            </button>
          )}
        </div>
        <button className="intro-close" onClick={intro.onClose} title="Tutup" aria-label="Tutup"><X /></button>
      </div>
    </div>
  );
};

/*
 * Purely presentational spin screen, used by both the real /spin page and the admin previews,
 * so what the admin sees is what the audience gets. It fills its parent element.
 */
const SpinStage = ({
  settings,
  preview = false,
  screen, // size 'auto' mode refers to; defaults to the parent element
  participants = [],
  busy = false, // a spin is running: navigation is locked
  round, // { id, title, session, quota, prizes: [{ id, name, image, quota }] }
  rounds = [], // rounds of the current session: { id, name, done, active }
  sessions = [], // { name, done, active }
  eligibleCount = 0,
  slots, // { name, bibNumber, label }; name is empty until something is drawn
  slotFlags, // (index) => { spinning, winner, absent, locked, interactive }
  warning,
  confetti, // { phase, cycle } | null
  intro, // { auto, count, canStart, onStart, onClose } | null
  nav, // { prev, next } - undefined at the ends
  onSelectRound,
  onSelectSession,
  onShowcase,
  onToggleSlot,
  controls,
}) => {
  const [viewportRef, viewport] = useElementSize();
  const [gridRef, gridSize] = useElementSize();
  const fontsVersion = useFontsReady();
  const uploadedBackground = useMedia(settings.backgroundUrl);
  const uploadedLogo = useMedia(settings.logoUrl === 'none' ? '' : settings.logoUrl);

  const ready = viewport.width > 0 && viewport.height > 0;
  const stage = useMemo(
    () => (ready ? computeStage(settings, viewport, { screen, preview, dpr: window.devicePixelRatio || 1 }) : null),
    [ready, settings, viewport, screen, preview],
  );

  const theme = getTheme(settings.theme);
  const background = uploadedBackground === null
    ? { url: theme.background[stage?.portrait ? 'portrait' : 'landscape'], isVideo: false }
    : uploadedBackground;
  const logo = settings.logoUrl === 'none' ? null : uploadedLogo === null ? { url: theme.logo } : uploadedLogo;

  // Measured over all participants (not just the visible names) so sizes don't jump mid-spin.
  const poolText = useMemo(() => {
    void fontsVersion;
    return measureEntries(participants.map((p) => ({ name: p.name, bibNumber: settings.useBib ? p.bibNumber : '' })));
  }, [participants, settings.useBib, fontsVersion]);
  const text = useMemo(() => {
    void fontsVersion;
    const visible = measureEntries(slots);
    return {
      bib: Math.max(poolText.bib, visible.bib),
      name: poolText.name.map((w, i) => Math.max(w, visible.name[i])),
      label: visible.label,
    };
  }, [poolText, slots, fontsVersion]);

  const grid = useMemo(() => {
    if (!stage || !gridSize.width || !gridSize.height) return null;
    // clientWidth/Height are rounded, so leave a pixel spare or the last column could wrap.
    return solveGrid({
      width: (gridSize.width - 1) / stage.unit,
      height: (gridSize.height - 1) / stage.unit,
      count: slots.length,
      columns: Number(settings.gridColumns) || 0,
      numbered: settings.numbered,
      text,
    });
  }, [stage, gridSize, slots.length, settings.gridColumns, settings.numbered, text]);

  const titleFont = useMemo(() => {
    void fontsVersion;
    if (!stage || !settings.title) return 0;
    const panel = stage.side ? Math.min(480, stage.unitWidth * 0.4) : stage.unitWidth - 40;
    return fitHeading(lineWidths(settings.title, 'title', 0.08), panel - 8, stage.side ? 34 : 52, 16);
  }, [stage, settings.title, fontsVersion]);

  const u = stage?.unit ?? 1;
  const narrow = stage && (stage.side || stage.unitWidth < 720);
  const prizeImage = round?.prizes.length === 1 && round.prizes[0].image;
  const slotColors = {
    color: settings.slotText || undefined,
    background: settings.slotBg || undefined,
    borderColor: settings.slotBorder || undefined,
  };

  return (
    <div ref={viewportRef} className={`spin-viewport ${stage?.native ? 'spin-viewport-native' : ''}`}>
      {stage && (
        <div
          data-theme={settings.theme}
          className={`spin-container ${stage.side ? 'layout-side' : 'layout-stack'} ${narrow ? 'is-narrow' : ''}`}
          style={{
            width: stage.width,
            height: stage.height,
            '--u': px(u),
            ...(settings.spinShadowColor && { '--slot-shadow': settings.spinShadowColor }),
          }}
        >
          <Background media={background} settings={settings} />
          <div
            className="spin-overlay"
            style={{ backdropFilter: settings.backgroundBlur > 0 ? `blur(${settings.backgroundBlur * u * 0.7}px)` : undefined }}
          >
            <div className="spin-veil" style={{ opacity: settings.overlayOpacity }} />
          </div>

          {confetti && <Confetti key={`${confetti.phase}-${confetti.cycle}`} phase={confetti.phase} />}

          <div className="spin-content">
            <div className="spin-top">
              <div className="spin-header">
                {logo && <img src={logo.url} alt="" className="spin-logo" />}
                {settings.title && (
                  <h1 className="spin-title" style={{ color: settings.titleColor || undefined, fontSize: titleFont * u }}>{settings.title}</h1>
                )}
              </div>

              {round && (
                <div className="prize-row">
                  {nav && (
                    <button className="btn-nav" onClick={nav.prev} disabled={busy || !nav.prev} aria-label="Hadiah sebelumnya">
                      <ChevronLeft />
                    </button>
                  )}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={round.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`prize-bar ${prizeImage ? '' : 'no-image'}`}
                    >
                      {prizeImage && <div className="prize-image"><StoredImage src={prizeImage} /></div>}
                      <h2 className="prize-name" style={{ color: settings.prizeTextColor || undefined }}>{round.title}</h2>
                      <div className="prize-meta">
                        <span className="prize-eligible"><strong>{eligibleCount}</strong> peserta</span>
                        <button className="btn-showcase" onClick={onShowcase} disabled={busy} title="Tampilkan hadiah besar di layar">
                          <Gift /> Lihat hadiah
                        </button>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                  {nav && (
                    <button className="btn-nav" onClick={nav.next} disabled={busy || !nav.next} aria-label="Hadiah berikutnya">
                      <ChevronRight />
                    </button>
                  )}
                </div>
              )}

              {(rounds.length > 1 || sessions.length > 1) && (
                <div className="spin-nav">
                  {sessions.length > 1 && (
                    <ScrollRow className="session-tabs" activeKey={sessions.find((s) => s.active)?.name}>
                      {sessions.map((s) => (
                        <button
                          key={s.name}
                          className={`session-tab ${s.active ? 'active' : ''} ${s.done ? 'done' : ''}`}
                          onClick={() => onSelectSession(s.name)}
                          disabled={busy}
                        >
                          {s.done && <Trophy />}{s.name}
                        </button>
                      ))}
                    </ScrollRow>
                  )}
                  {rounds.length > 1 && (
                    <ScrollRow className="prize-dots" activeKey={round?.id}>
                      {rounds.map((r, i) => (
                        <button
                          key={r.id}
                          className={`prize-dot ${r.active ? 'active' : ''} ${r.done ? 'done' : ''}`}
                          onClick={() => onSelectRound(r.id)}
                          disabled={busy}
                          title={r.name}
                          aria-label={`Hadiah ${i + 1}: ${r.name}`}
                        >
                          {r.done ? <Check /> : i + 1}
                        </button>
                      ))}
                    </ScrollRow>
                  )}
                </div>
              )}
            </div>

            <div className="spin-main">
              {warning && (
                <div className={`spin-warning ${warning.severe ? 'severe' : ''}`}><AlertTriangle /><span>{warning.text}</span></div>
              )}
              <div ref={gridRef} className="spin-grid-area">
                {grid && (
                  <div
                    className={`spin-grid ${grid.scroll ? 'is-scroll' : ''} ${grid.inline ? 'is-inline' : ''} ${settings.numbered ? 'is-numbered' : ''}`}
                    style={{
                      '--gap': px(grid.gap * u),
                      '--slot-w': px(grid.slotWidth * u),
                      '--slot-h': px(grid.slotHeight * u),
                      '--pad-x': px(grid.padX * u),
                      '--name-size': px(grid.font * u),
                      '--bib-size': px(grid.bibFont * u),
                      '--label-size': px(grid.labelFont * u),
                      '--number-w': px(grid.numberWidth * u),
                      '--placeholder-size': px(grid.placeholderFont * u),
                    }}
                  >
                    <div className="spin-grid-rows" style={{ maxWidth: (grid.cols * (grid.slotWidth + grid.gap) - grid.gap) * u + 0.9 }}>
                      {slots.map((slot, index) => (
                        <Slot
                          key={index}
                          slot={slot}
                          index={index}
                          grid={grid}
                          flags={slotFlags(index)}
                          numbered={settings.numbered}
                          colors={slotColors}
                          onToggle={onToggleSlot}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="spin-controls">{controls}</div>
          </div>

          {intro && round && <PrizeIntro round={round} intro={intro} settings={settings} media={background} />}
        </div>
      )}
    </div>
  );
};

export default SpinStage;
