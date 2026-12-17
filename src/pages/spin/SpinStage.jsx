import React, { useEffect, useMemo, useRef } from 'react';
import { ChevronRight, ChevronLeft, Trophy, AlertTriangle, Gift, Check, Shuffle, SkipForward, Star, X } from 'lucide-react';
import { useMedia } from '../../hooks/useMedia';
import { useElementSize } from '../../hooks/useElementSize';
import { useFontsReady } from '../../hooks/useFontsReady';
import { computeStage, solveGrid, fitHeading, headingBoxes } from '../../utils/stageLayout';
import { lineWidths, measureEntries } from '../../utils/textMeasure';
import { inkOn, isLight } from '../../utils/color';
import { getTheme, LOGOS } from '../../config/stageThemes';
import { STAGE_FONTS, getFont } from '../../config/stageFonts';
import StoredImage from '../../components/StoredImage';
import Confetti from './Confetti';
import { Backdrop, Bulbs } from './StageDecor';
import '../../styles/spin.css';

const px = (value) => `${value}px`;

// Custom colours become CSS variables. Text on a custom surface gets a readable colour by itself,
// unless that was chosen too.
const colorVars = (s) => ({
  ...(s.colorMain && { '--main': s.colorMain, '--on-main': inkOn(s.colorMain) }),
  ...(s.colorBase && { '--base': s.colorBase, '--on-base': inkOn(s.colorBase) }),
  ...(s.slotBg && { '--slot-bg': s.slotBg, '--slot-ink': inkOn(s.slotBg) }),
  ...(s.slotText && { '--slot-ink': s.slotText }),
  ...(s.slotBorder && { '--slot-line': s.slotBorder }),
  ...(s.btnColor && { '--btn': s.btnColor, '--on-btn': inkOn(s.btnColor) }),
});

const Background = ({ media, settings }) => {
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

const REVEAL_STEP = 110; // ms between two winners
const REVEAL_SPREAD = 1500; // never longer than this in total

const Slot = ({ slot, index, count, grid, flags, theme, numbered, strip, onToggle }) => {
  const { spinning, winner, absent, locked, interactive, fresh } = flags;
  const classes = [
    'winner-slot', spinning && 'spinning', winner && 'winner', fresh && 'fresh', absent && 'absent', locked && 'locked',
    interactive && 'interactive', !slot.name && 'blank',
  ];
  const toggle = () => onToggle(index);

  return (
    <div
      className={classes.filter(Boolean).join(' ')}
      style={{ '--delay': `${Math.round(index * Math.min(REVEAL_STEP, REVEAL_SPREAD / count))}ms` }}
      {...(interactive && {
        onClick: toggle,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } },
        role: 'button',
        tabIndex: 0,
        'aria-pressed': Boolean(absent),
        title: absent ? 'Klik untuk membatalkan tanda tidak hadir' : 'Klik jika pemenang tidak hadir, lalu undi ulang',
      })}
    >
      {absent && <span className="slot-badge slot-badge-absent">Tidak hadir</span>}
      {locked && <span className="slot-badge slot-badge-locked">Tetap menang</span>}
      {interactive && !absent && <span className="slot-badge slot-badge-hint">Tandai tidak hadir</span>}
      <div className="slot-card">
        {theme === 'bib' && (
          <>
            <span className="bib-strip"><span>{strip}</span></span>
            <i className="bib-pin" /><i className="bib-pin" /><i className="bib-pin" /><i className="bib-pin" />
          </>
        )}
        {theme === 'kupon'
          ? <span className="slot-stub">{numbered ? <span className="slot-number">{index + 1}</span> : <Star />}</span>
          : numbered && <span className="slot-number">{index + 1}</span>}
        <div className="slot-text">
          {slot.bibNumber && <span className="slot-bib">{slot.bibNumber}</span>}
          <div className="slot-who">
            {slot.name
              ? <span className="slot-name" style={{ WebkitLineClamp: grid.lines }}>{slot.name}</span>
              : <span className="slot-placeholder">?</span>}
            {slot.label && <span className="slot-label">{slot.label}</span>}
          </div>
        </div>
      </div>
    </div>
  );
};

// Takes over the whole stage before a draw: which prize, for how many people, and the countdown.
const PrizeIntro = ({ round, intro, stage, font, lights }) => {
  const single = round.prizes.length === 1;
  const images = round.prizes.filter((p) => p.image).slice(0, 4);
  const title = single ? round.title : round.session;

  const row = stage.arrangement !== 'narrow';
  const stacked = images.length > 0 && !row; // images above the text
  const low = stage.unitHeight < 600;
  const width = stage.unitWidth * (row && images.length ? 0.54 : 1) - (row ? 140 : 72);
  // What is left for the prize name next to the session, quota, countdown and margins.
  const room = single
    ? Math.max(60, stage.unitHeight * (stacked ? 0.6 : 1) - (low ? 205 : row ? 370 : 320))
    : stage.unitHeight * 0.36;
  const lines = single ? 3 : 1;
  const maxListed = stacked && stage.unitHeight < 900 ? 4 : 6;
  const listed = round.prizes.length > maxListed ? round.prizes.slice(0, maxListed - 1) : round.prizes;
  const hidden = round.prizes.length - listed.length;
  const heading = fitHeading(lineWidths(title, font), { width, height: room / STAGE_FONTS[font].line, max: single ? 150 : 84, min: 22, lines });

  return (
    <div className={`intro-overlay ${row ? 'is-row' : ''} ${low ? 'is-low' : ''}`}>
      <div className={`intro-card ${images.length ? 'has-image' : ''}`}>
        {lights && <Bulbs unit={stage.unit} />}
        {images.length > 0 && (
          <div className="intro-prize">
            {images.map((p) => (
              <div key={p.id} className="intro-prize-cell"><StoredImage src={p.image} alt={p.name} className="intro-prize-image" /></div>
            ))}
          </div>
        )}
        <div className="intro-info">
          <div className="intro-main">
            {single && round.session && <div className="intro-session">{round.session}</div>}
            <h1 className="intro-heading" style={{ fontSize: heading.font * stage.unit, WebkitLineClamp: heading.lines }}>{title}</h1>
            {single ? (
              <div className="intro-quota">untuk {round.quota} pemenang</div>
            ) : (
              <ul className="intro-list">
                {listed.map((p) => <li key={p.id}><span>{p.name}</span><strong>{p.quota} orang</strong></li>)}
                {hidden > 0 && <li><span>dan {hidden} hadiah lainnya</span></li>}
              </ul>
            )}
          </div>
          {(intro.auto || intro.canStart) && (
            <div className="intro-foot">
              {intro.auto ? (
                <>
                  <span key={intro.count} className="intro-timer">{intro.count}</span>
                  <button className="stage-btn stage-btn-ghost" onClick={intro.onStart}><SkipForward /> Mulai sekarang</button>
                </>
              ) : (
                <button className="stage-btn stage-btn-start" onClick={intro.onStart}><Shuffle /> Mulai acak</button>
              )}
            </div>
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
  still = false, // no animations (thumbnails)
  screen, // size 'auto' mode refers to; defaults to the parent element
  participants = [],
  busy = false, // a spin is running: navigation is locked
  round, // { id, title, session, quota, prizes: [{ id, name, image, quota }] }
  rounds = [], // rounds of the current session: { id, name, done, active }
  sessions = [], // { name, done, active }
  eligibleCount = 0,
  offline = false,
  slots, // { name, bibNumber, label }; name is empty until something is drawn
  slotFlags, // (index) => { spinning, winner, fresh, absent, locked, interactive }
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

  const theme = getTheme(settings.theme);
  const font = getFont(settings.font, theme);
  const face = STAGE_FONTS[font];

  const ready = viewport.width > 0 && viewport.height > 0;
  const stage = useMemo(
    () => (ready ? computeStage(settings, viewport, { screen, preview, dpr: window.devicePixelRatio || 1, split: theme.split }) : null),
    [ready, settings, viewport, screen, preview, theme.split],
  );

  // The theme's own picture gives way to a custom base colour.
  const ownBackground = !settings.colorBase && theme.background?.[stage?.portrait ? 'portrait' : 'landscape'];
  const background = uploadedBackground === null ? ownBackground && { url: ownBackground } : uploadedBackground;

  const onLight = isLight(settings[theme.logoOn] || theme.colors[theme.logoOn]);
  const ownLogo = onLight ? LOGOS.dark : theme.logo || LOGOS.light;
  const logo = settings.logoUrl === 'none' ? null : uploadedLogo === null ? { url: ownLogo } : uploadedLogo;

  // Measured over all participants (not just the visible names) so sizes don't jump mid-spin.
  const poolText = useMemo(() => {
    void fontsVersion;
    return measureEntries(participants.map((p) => ({ name: p.name, bibNumber: settings.useBib ? p.bibNumber : '' })), font);
  }, [participants, settings.useBib, font, fontsVersion]);
  const text = useMemo(() => {
    void fontsVersion;
    const visible = measureEntries(slots, font);
    return {
      bib: Math.max(poolText.bib, visible.bib),
      name: poolText.name.map((w, i) => Math.max(w, visible.name[i])),
      label: visible.label,
    };
  }, [poolText, slots, font, fontsVersion]);

  const grid = useMemo(() => {
    void fontsVersion;
    if (!stage || !gridSize.width || !gridSize.height) return null;
    // clientWidth/Height are rounded, so leave a pixel spare or the last column could wrap.
    return solveGrid({
      width: (gridSize.width - 1) / stage.unit,
      height: (gridSize.height - 1) / stage.unit,
      count: slots.length,
      columns: Number(settings.gridColumns) || 0,
      numberEm: settings.numbered ? lineWidths('0'.repeat(String(slots.length).length), font)[0] + 0.55 : 0,
      text,
      line: face.line,
      shape: theme.shape,
    });
  }, [stage, gridSize, slots.length, settings.gridColumns, settings.numbered, text, font, face, theme, fontsVersion]);

  const prizeImage = round?.prizes.length === 1 && round.prizes[0].image;
  const headings = useMemo(() => {
    void fontsVersion;
    if (!stage) return null;
    const boxes = headingBoxes(settings.theme, stage, Boolean(prizeImage));
    return {
      title: settings.title && fitHeading(lineWidths(settings.title, font), boxes.title),
      prize: round?.title && fitHeading(lineWidths(round.title, font), boxes.prize),
    };
  }, [stage, settings.theme, settings.title, round?.title, prizeImage, font, fontsVersion]);

  const u = stage?.unit ?? 1;
  const hasPager = Boolean(nav) || rounds.length > 1;
  const hasNav = Boolean(round) && (hasPager || sessions.length > 1);
  // The part of the stage that sits on a panel in the main colour.
  const panel = settings.theme === 'bendera' ? 'on-panel' : '';

  return (
    <div ref={viewportRef} className={`spin-viewport ${stage?.native ? 'spin-viewport-native' : ''}`}>
      {stage && (
        <div
          data-theme={settings.theme}
          className={[
            'spin-container', `arr-${stage.arrangement}`, stage.unitHeight < 600 && 'is-low', hasNav && 'has-nav',
            busy && 'is-busy', round?.done && 'is-done', still && 'is-still',
          ].filter(Boolean).join(' ')}
          style={{
            width: stage.width,
            height: stage.height,
            '--u': px(u),
            '--panel-w': px(stage.panelWidth * u),
            '--font': `'${face.family}'`,
            '--weight': face.weight,
            '--lh': face.line,
            '--tracking': `${face.tracking}em`,
            ...colorVars(settings),
          }}
        >
          {background ? <Background media={background} settings={settings} /> : null}
          {!settings.backgroundUrl && <Backdrop theme={settings.theme} stage={stage} />}
          <div
            className="spin-overlay"
            style={{ backdropFilter: settings.backgroundBlur > 0 ? `blur(${settings.backgroundBlur * u * 0.7}px)` : undefined }}
          >
            <div className="spin-veil" style={{ opacity: settings.overlayOpacity }} />
          </div>

          {confetti && <Confetti key={`${confetti.phase}-${confetti.cycle}`} phase={confetti.phase} colors={theme.confetti} />}

          <div className="spin-content">
            <div className={`spin-top ${panel}`}>
              <div className="spin-header">
                {logo && <img src={logo.url} alt="" className={`spin-logo ${logo.url === theme.logo ? 'is-lockup' : ''}`} />}
                {headings.title && (
                  <h1
                    className="spin-title"
                    style={{ color: settings.titleColor || undefined, fontSize: headings.title.font * u, WebkitLineClamp: headings.title.lines }}
                  >
                    {settings.title}
                  </h1>
                )}
              </div>

              {round && (
                <div key={round.id} className={['prize-bar', !prizeImage && 'no-image', ['lampu', 'kupon'].includes(settings.theme) && 'on-sign'].filter(Boolean).join(' ')}>
                  {prizeImage && <div className="prize-image"><StoredImage src={prizeImage} /></div>}
                  <div className="prize-copy">
                    <h2
                      className="prize-name"
                      style={{ color: settings.prizeTextColor || undefined, fontSize: headings.prize.font * u, WebkitLineClamp: headings.prize.lines }}
                    >
                      {round.title}
                    </h2>
                    <div className="prize-meta">
                      <span className="prize-eligible"><strong>{eligibleCount}</strong> peserta</span>
                      {offline && <span className="spin-offline" role="status" title="Undian tetap jalan. Pemenangnya dikirim begitu tersambung lagi.">Offline</span>}
                      <button className="btn-showcase" onClick={onShowcase} disabled={busy} title="Tampilkan hadiah besar di layar">
                        <Gift /> Lihat hadiah
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {hasNav && (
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
                  {hasPager && (
                    <div className="prize-pager">
                      {nav && (
                        <button className="btn-nav" onClick={nav.prev} disabled={busy || !nav.prev} aria-label="Hadiah sebelumnya">
                          <ChevronLeft />
                        </button>
                      )}
                      {rounds.length > 1 && (
                        <ScrollRow className="prize-dots" activeKey={round.id}>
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
                      {nav && (
                        <button className="btn-nav" onClick={nav.next} disabled={busy || !nav.next} aria-label="Hadiah berikutnya">
                          <ChevronRight />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="spin-main">
              {settings.theme === 'lampu' && <Bulbs unit={u} />}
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
                      '--side': px(grid.side * u),
                      '--head': px(grid.head * u),
                      '--tail': px(grid.tail * u),
                      '--placeholder-size': px(grid.placeholderFont * u),
                    }}
                  >
                    <div className="spin-grid-rows" style={{ maxWidth: (grid.cols * (grid.slotWidth + grid.gap) - grid.gap) * u + 0.9 }}>
                      {slots.map((slot, index) => (
                        <Slot
                          key={index}
                          slot={slot}
                          index={index}
                          count={slots.length}
                          grid={grid}
                          flags={slotFlags(index)}
                          theme={settings.theme}
                          numbered={settings.numbered}
                          strip={settings.title || 'Undian'}
                          onToggle={onToggleSlot}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={`spin-controls ${stage.arrangement === 'split' ? panel : ''}`}>{controls}</div>
          </div>

          {intro && round && <PrizeIntro round={round} intro={intro} stage={stage} font={font} lights={settings.theme === 'lampu'} />}
        </div>
      )}
    </div>
  );
};

export default SpinStage;
