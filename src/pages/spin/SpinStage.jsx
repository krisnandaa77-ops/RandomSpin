import React, { useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, Trophy, AlertTriangle, Gift, Sparkles, X } from 'lucide-react';
import { useMedia } from '../../hooks/useMedia';
import { useElementSize } from '../../hooks/useElementSize';
import { useFontsReady } from '../../hooks/useFontsReady';
import { computeStage, solveGrid, fitHeading } from '../../utils/stageLayout';
import { lineWidths, measureEntries } from '../../utils/textMeasure';
import { DEFAULT_SETTINGS } from '../../config/settings';
import Confetti from './Confetti';
import bgLandscapeDefault from '../../assets/bg-landscape.png';
import bgPortraitDefault from '../../assets/bg-potrait.png';
import logoDefault from '../../assets/logo-cellular-world.png';
import '../../styles/spin.css';

const px = (value) => `${value}px`;
const customColor = (settings, key) => (settings[key] && settings[key] !== DEFAULT_SETTINGS[key] ? settings[key] : undefined);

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

const Slot = ({ item, index, grid, flags, colors, onToggle }) => {
  const { spinning, winner, absent, locked, interactive } = flags;
  const hasName = item && typeof item === 'object';
  const classes = ['winner-slot', spinning && 'spinning', winner && 'winner', absent && 'absent', locked && 'locked', interactive && 'interactive'];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6, rotateX: 90 }}
      animate={{ opacity: 1, scale: 1, rotateX: 0 }}
      transition={{ delay: Math.min(index * 0.05, 0.8), duration: 0.8, type: 'spring', bounce: 0.3 }}
      className={classes.filter(Boolean).join(' ')}
      style={colors}
      onClick={interactive ? () => onToggle(index) : undefined}
      title={interactive ? (absent ? 'Klik untuk membatalkan status tidak hadir' : 'Klik jika pemenang tidak hadir untuk diundi ulang') : undefined}
    >
      <div className="slot-shine" />
      {absent && <span className="slot-badge slot-badge-absent">❌ Tidak Hadir</span>}
      {locked && <span className="slot-badge slot-badge-locked">🔒 Sah</span>}
      {interactive && !absent && <span className="slot-badge slot-badge-hint">❌ Tandai Tidak Hadir</span>}
      {hasName ? (
        <>
          {item.bibNumber && <span className="slot-bib">{item.bibNumber}</span>}
          <span className="slot-name" style={{ WebkitLineClamp: grid.lines }}>{item.name}</span>
        </>
      ) : (
        <span className="slot-placeholder">{item}</span>
      )}
    </motion.div>
  );
};

const PrizeIntro = ({ prize, intro, settings, media }) => (
  <div className="intro-overlay">
    <div className="intro-card">
      {media && !media.isVideo && <img src={media.url} alt="" className="intro-card-bg" />}
      <div className="intro-card-shade" />
      <div className="intro-prize">
        {prize.image
          ? <img src={prize.image} alt={prize.name} className="intro-prize-image" />
          : <Gift className="intro-prize-image intro-prize-fallback" />}
      </div>
      <div className="intro-info">
        <div className="intro-session">★ {prize.session || 'GRAND PRIZE'} ★</div>
        <h1 className="intro-heading" style={{ color: settings.titleColor }}>{prize.name}</h1>
        <div className="intro-quota">MEMPEREBUTKAN <strong>{prize.quota} PEMENANG</strong></div>
        {intro.auto ? (
          <>
            <div className="intro-timer">
              <span className="intro-timer-num">{intro.count}</span>
              <span>MENGUNDI DALAM {intro.count} DETIK...</span>
            </div>
            <button className="stage-btn stage-btn-ghost" onClick={intro.onStart}>⚡ Lewatkan & Undi Sekarang</button>
          </>
        ) : intro.canStart && (
          <button className="stage-btn stage-btn-start" style={{ backgroundColor: settings.btnColor }} onClick={intro.onStart}>
            🎲 Mulai Acak Sekarang
          </button>
        )}
      </div>
      <button className="intro-close" onClick={intro.onClose} title="Tutup" aria-label="Tutup"><X /></button>
    </div>
  </div>
);

/*
 * Purely presentational spin screen, used by both the real /spin page and the admin preview,
 * so what the admin sees is what the audience gets. It fills its parent element.
 */
const SpinStage = ({
  settings,
  preview = false,
  screen, // size 'auto' mode refers to; defaults to the parent element
  participants = [],
  prize,
  prizes = [], // prizes of the current session: { id, name, done, active }
  sessions = [], // { name, done, active }
  eligibleCount = 0,
  names,
  slotFlags, // (index) => { spinning, winner, absent, locked, interactive }
  warning,
  confetti, // { phase, cycle } | null
  intro, // { auto, count, canStart, onStart, onClose } | null
  nav, // { prev, next, disabled } - prev/next are undefined at the ends
  onSelectPrize,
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

  const background = uploadedBackground === null
    ? { url: stage?.portrait ? bgPortraitDefault : bgLandscapeDefault, isVideo: false }
    : uploadedBackground;
  const logo = settings.logoUrl === 'none' ? null : uploadedLogo === null ? { url: logoDefault } : uploadedLogo;

  // Measured over all participants (not just the visible names) so sizes don't jump mid-spin.
  const poolText = useMemo(() => {
    void fontsVersion;
    return measureEntries(participants);
  }, [participants, fontsVersion]);
  const text = useMemo(() => {
    void fontsVersion;
    const visible = measureEntries(names);
    return {
      bib: Math.max(poolText.bib, visible.bib),
      name: poolText.name.map((w, i) => Math.max(w, visible.name[i])),
    };
  }, [poolText, names, fontsVersion]);

  const grid = useMemo(() => {
    if (!stage || !gridSize.width || !gridSize.height) return null;
    // clientWidth/Height are rounded, so leave a pixel spare or the last column could wrap.
    return solveGrid({
      width: (gridSize.width - 1) / stage.unit,
      height: (gridSize.height - 1) / stage.unit,
      count: names.length,
      columns: Number(settings.gridColumns) || 0,
      text,
    });
  }, [stage, gridSize, names.length, settings.gridColumns, text]);

  const titleFont = useMemo(() => {
    void fontsVersion;
    if (!stage || !settings.title) return 0;
    const panel = stage.side ? Math.min(480, stage.unitWidth * 0.4) : stage.unitWidth - 40;
    return fitHeading(lineWidths(settings.title, 'title', 0.08), panel - 8, stage.side ? 34 : 52, 16);
  }, [stage, settings.title, fontsVersion]);

  const u = stage?.unit ?? 1;
  const narrow = stage && (stage.side || stage.unitWidth < 720);
  const shadow = customColor(settings, 'spinShadowColor');
  const slotColors = {
    color: settings.slotText,
    background: customColor(settings, 'slotBg'),
    borderColor: customColor(settings, 'slotBorder'),
  };

  return (
    <div ref={viewportRef} className={`spin-viewport ${stage?.native ? 'spin-viewport-native' : ''}`}>
      {stage && (
        <div
          className={`spin-container ${stage.side ? 'layout-side' : 'layout-stack'} ${narrow ? 'is-narrow' : ''}`}
          style={{ width: stage.width, height: stage.height, '--u': px(u), ...(shadow && { '--slot-shadow': shadow }) }}
        >
          <Background media={background} settings={settings} />
          <div
            className="spin-overlay"
            style={{
              backgroundColor: `rgba(0, 0, 0, ${settings.overlayOpacity})`,
              backdropFilter: settings.backgroundBlur > 0 ? `blur(${settings.backgroundBlur * u * 0.7}px)` : undefined,
            }}
          />

          {confetti && <Confetti key={`${confetti.phase}-${confetti.cycle}`} phase={confetti.phase} />}

          <div className="spin-content">
            <div className="spin-top">
              <div className="spin-header">
                {logo && <img src={logo.url} alt="" className="spin-logo" />}
                {settings.title && (
                  <h1 className="spin-title" style={{ color: settings.titleColor, fontSize: titleFont * u }}>{settings.title}</h1>
                )}
              </div>

              {prize && (
                <div className="prize-row">
                  {nav && (
                    <button className="btn-nav" onClick={nav.prev} disabled={nav.disabled || !nav.prev} aria-label="Hadiah sebelumnya">
                      <ChevronLeft />
                    </button>
                  )}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={prize.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`prize-bar ${prize.image ? '' : 'no-image'}`}
                    >
                      {prize.image && <img src={prize.image} alt="" className="prize-image" />}
                      <h2 className="prize-name" style={{ color: settings.prizeTextColor }}>{prize.name}</h2>
                      <div className="prize-meta">
                        <span className="prize-eligible">Peserta: <strong>{eligibleCount}</strong></span>
                        <button className="btn-showcase" onClick={onShowcase} title="Tampilkan popup intro hadiah">
                          <Sparkles /> Intro Hadiah
                        </button>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                  {nav && (
                    <button className="btn-nav" onClick={nav.next} disabled={nav.disabled || !nav.next} aria-label="Hadiah berikutnya">
                      <ChevronRight />
                    </button>
                  )}
                </div>
              )}

              {(prizes.length > 1 || sessions.length > 1) && (
                <div className="spin-nav">
                  {sessions.length > 1 && (
                    <ScrollRow className="session-tabs" activeKey={sessions.find((s) => s.active)?.name}>
                      {sessions.map((s) => (
                        <button
                          key={s.name}
                          className={`session-tab ${s.active ? 'active' : ''} ${s.done ? 'done' : ''}`}
                          onClick={() => onSelectSession(s.name)}
                          disabled={nav?.disabled}
                        >
                          {s.done && <Trophy />}{s.name}
                        </button>
                      ))}
                    </ScrollRow>
                  )}
                  {prizes.length > 1 && (
                    <ScrollRow className="prize-dots" activeKey={prize?.id}>
                      {prizes.map((p, i) => (
                        <button
                          key={p.id}
                          className={`prize-dot ${p.active ? 'active' : ''} ${p.done ? 'done' : ''}`}
                          onClick={() => onSelectPrize(p.id)}
                          disabled={nav?.disabled}
                          title={p.name}
                        >
                          {p.done ? '✓' : i + 1}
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
                    className={`spin-grid ${grid.scroll ? 'is-scroll' : ''} ${grid.inline ? 'is-inline' : ''}`}
                    style={{
                      '--gap': px(grid.gap * u),
                      '--slot-w': px(grid.slotWidth * u),
                      '--slot-h': px(grid.slotHeight * u),
                      '--pad-x': px(grid.padX * u),
                      '--name-size': px(grid.font * u),
                      '--bib-size': px(grid.bibFont * u),
                      '--placeholder-size': px(grid.placeholderFont * u),
                    }}
                  >
                    <div className="spin-grid-rows" style={{ maxWidth: (grid.cols * (grid.slotWidth + grid.gap) - grid.gap) * u + 0.9 }}>
                      {names.map((item, index) => (
                        <Slot
                          key={index}
                          item={item}
                          index={index}
                          grid={grid}
                          flags={slotFlags(index)}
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

          {intro && prize && <PrizeIntro prize={prize} intro={intro} settings={settings} media={background} />}
        </div>
      )}
    </div>
  );
};

export default SpinStage;
