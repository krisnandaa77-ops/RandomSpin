import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { STAGE_THEMES } from '../../config/stageThemes';
import { themeLook } from '../../config/looks';
import SampleStage from './SampleStage';

const SCREEN = { width: 1280, height: 800 };
const SAMPLE_COUNT = { bib: 3, kupon: 12 }; // what each look is at its best with; others show one name

// A stage template as a live thumbnail that can be picked.
const LookCard = memo(({ id, name, settings, selected, note, onPick, onRemove }) => (
  <li className={`look ${selected ? 'is-selected' : ''}`}>
    <SampleStage still settings={settings} count={SAMPLE_COUNT[settings.theme] || 1} screen={SCREEN} />
    <div className="look-foot">
      <button type="button" className="look-pick" aria-pressed={selected} onClick={() => onPick(id)}>{name}</button>
      {note && <span className="look-note">{note}</span>}
      {onRemove && (
        <button type="button" className="btn btn-icon look-remove" onClick={() => onRemove(id)} aria-label={`Hapus template ${name}`} title="Hapus template"><Trash2 size={16} /></button>
      )}
    </div>
    {selected && <span className="look-check" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>}
  </li>
));

// Tickets are made for many winners at once, the other looks for a few.
const sampleRules = (theme) => ({ drawMode: theme === 'kupon' ? 'session' : 'prize', numbered: theme === 'kupon' });

const THEME_IDS = Object.keys(STAGE_THEMES);

// The four built-in looks and the saved ones. `settings` supplies what a look doesn't decide (title,
// BIB numbers); ids are theme ids or ids of saved looks.
const LookGallery = ({ settings, looks, selected, modified, onPick, onRemove }) => {
  const { title, useBib, backgroundUrl, backgroundFit, backgroundPosition, backgroundBlur, overlayOpacity, logoUrl } = settings;
  // Only what the thumbnails show, so dragging a colour doesn't redraw all of them.
  const base = useMemo(
    () => ({ title, useBib, screenMode: 'auto', gridColumns: 0, backgroundUrl, backgroundFit, backgroundPosition, backgroundBlur, overlayOpacity, logoUrl }),
    [title, useBib, backgroundUrl, backgroundFit, backgroundPosition, backgroundBlur, overlayOpacity, logoUrl],
  );
  const builtIn = useMemo(
    () => THEME_IDS.map((id) => ({ id, settings: { ...base, ...themeLook(id, base), ...sampleRules(id) } })),
    [base],
  );
  const own = useMemo(
    () => looks.map(({ id, name, look }) => ({ id, name, settings: { ...base, ...look, ...sampleRules(look.theme) } })),
    [base, looks],
  );
  // On phones the templates are a row to swipe through: start at the one in use.
  const rows = useRef(null);
  useEffect(() => {
    const card = rows.current?.querySelector('.is-selected');
    if (card) card.parentElement.scrollLeft = card.offsetLeft - card.parentElement.offsetLeft - 16;
  }, []);

  const note = (id) => (id === selected && modified ? 'Disesuaikan' : undefined);

  return (
    <div ref={rows}>
      <ul className="looks" aria-label="Template bawaan">
        {builtIn.map((item) => (
          <LookCard key={item.id} {...item} name={STAGE_THEMES[item.id].label} selected={item.id === selected} note={note(item.id)} onPick={onPick} />
        ))}
      </ul>
      {own.length > 0 && (
        <div className="looks-own">
          <h2>Template saya</h2>
          <ul className="looks" aria-label="Template saya">
            {own.map((item) => (
              <LookCard key={item.id} {...item} selected={item.id === selected} onPick={onPick} onRemove={onRemove} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default LookGallery;
