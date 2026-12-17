import React, { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import NameDialog from '../../components/NameDialog';
import NextStep from '../../components/NextStep';
import { useSettingsDraft } from '../../hooks/useSettingsDraft';
import { STAGE_THEMES } from '../../config/stageThemes';
import { COLOR_KEYS } from '../../config/settings';
import { getTemplate } from '../../config/templates';
import { sameLook, themeLook } from '../../config/looks';
import LookGallery from './LookGallery';
import StagePreview from './StagePreview';
import SaveBar from './SaveBar';
import StyleTab from './design/StyleTab';
import MediaTab from './design/MediaTab';
import ScreenTab from './design/ScreenTab';

const TABS = [
  { id: 'gaya', label: 'Gaya' },
  { id: 'latar', label: 'Latar & logo' },
  { id: 'layar', label: 'Layar' },
];

const STYLE_KEYS = ['theme', 'font', 'progressStyle', ...COLOR_KEYS];
const pickStyle = (settings) => Object.fromEntries(STYLE_KEYS.map((key) => [key, settings[key]]));

// Studio for the spin screen: pick a template, adjust it, try it, keep it as a template of your own.
const Design = () => {
  const { currentEvent, prizes, participants, looks, saveLook, deleteLook } = useStore();
  const { toast, confirm } = useToast();
  const { saved, draft, dirty, sizeValid, update, discard, save } = useSettingsDraft();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(''); // field being uploaded
  const [naming, setNaming] = useState(false);
  const preview = useRef(null);
  const visited = useRef({}); // adjustments per built-in template, so switching back and forth keeps them

  const tab = TABS.some((t) => t.id === params.get('bagian')) ? params.get('bagian') : TABS[0].id;
  const ownLook = looks.find(({ look }) => sameLook(look, draft));
  const selected = ownLook?.id ?? draft.theme;
  const original = themeLook(draft.theme, draft);
  const modified = !ownLook && STYLE_KEYS.some((key) => draft[key] !== original[key]);

  const pick = (id) => {
    if (!ownLook) visited.current[draft.theme] = pickStyle(draft);
    if (STAGE_THEMES[id]) {
      if (id === selected) return;
      update({ ...themeLook(id, draft), ...visited.current[id] });
    } else {
      update(looks.find((l) => l.id === id).look);
    }
  };

  const reset = () => {
    delete visited.current[draft.theme];
    update(original);
  };

  const submitLook = (name) => {
    if (!saveLook(name, draft)) return; // the storage error is reported globally
    setNaming(false);
    toast.success('Bisa dipakai di semua acara.', { title: `Template "${name}" disimpan` });
  };

  const removeLook = async (id) => {
    const { name } = looks.find((l) => l.id === id);
    const yes = await confirm({
      title: `Hapus template "${name}"?`,
      message: 'Acara yang sudah memakainya tidak berubah.',
      type: 'danger',
      confirmText: 'Hapus template',
    });
    if (yes) deleteLook(id);
  };

  // While a size is being typed it can be briefly invalid; keep previewing the last saved one.
  const previewSettings = sizeValid ? draft : { ...draft, screenWidth: saved.screenWidth, screenHeight: saved.screenHeight };

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Tampilan</h1>
          <p>Pilih template layar undian, sesuaikan, lalu coba putar.</p>
        </div>
        <NextStep to="/admin/dashboard" label="Ringkasan" />
      </header>

      <div className="studio">
        <LookGallery settings={draft} looks={looks} selected={selected} modified={modified} onPick={pick} onRemove={removeLook} />

        <div className="studio-desk">
          <div className="studio-preview">
            <StagePreview
              ref={preview}
              settings={previewSettings}
              prizes={prizes}
              participants={participants}
              defaultCount={getTemplate(currentEvent.template).sampleCount}
              onSaveLook={() => setNaming(true)}
            />
          </div>

          <div className="studio-form">
            <div className="tabs" role="tablist" aria-label="Bagian tampilan">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-controls="panel-tampilan"
                  aria-selected={tab === t.id}
                  onClick={() => setParams({ bagian: t.id }, { replace: true })}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div role="tabpanel" id="panel-tampilan" aria-labelledby={`tab-${tab}`} className="tab-panel">
              {tab === 'gaya' && <StyleTab draft={draft} update={update} />}
              {tab === 'latar' && <MediaTab draft={draft} update={update} busy={busy} setBusy={setBusy} />}
              {tab === 'layar' && <ScreenTab draft={draft} update={update} sizeValid={sizeValid} prizes={prizes} onColumns={(n) => preview.current.fillRow(n)} />}
              {tab === 'gaya' && modified && (
                <button type="button" className="btn studio-reset" onClick={reset}>Kembalikan ke {STAGE_THEMES[draft.theme].label} asli</button>
              )}
            </div>
          </div>
        </div>
      </div>

      <SaveBar dirty={dirty} busy={Boolean(busy)} onSave={save} onDiscard={discard} />

      {naming && (
        <NameDialog
          title="Simpan sebagai template"
          label="Nama template"
          hint={(name) => (looks.some((l) => l.name === name)
            ? 'Template dengan nama ini sudah ada dan akan diganti.'
            : 'Menyimpan warna, huruf, latar, dan logo. Peserta dan hadiah tidak ikut.')}
          initial={ownLook?.name ?? `${STAGE_THEMES[draft.theme].label} ${currentEvent.name}`.slice(0, 60)}
          action="Simpan template"
          onSubmit={submitLook}
          onClose={() => setNaming(false)}
        />
      )}
    </>
  );
};

export default Design;
