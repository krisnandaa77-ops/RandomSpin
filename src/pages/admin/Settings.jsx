import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { ChoiceList, Field, Segmented, SwitchRow } from '../../components/controls';
import { DEFAULT_SETTINGS, SCREEN_PRESETS, MIN_SCREEN, MAX_SCREEN, isValidScreenSide } from '../../config/settings';
import { STAGE_THEMES, getTheme } from '../../config/stageThemes';
import { getTemplate } from '../../config/templates';
import { saveMedia, checkPlayable } from '../../utils/mediaStore';
import NextStep from '../../components/NextStep';
import StagePreview from './StagePreview';

const MB = 1024 * 1024;
const MAX_IMAGE = 25 * MB;
const MAX_VIDEO = 200 * MB;
const UPLOAD_VEIL = 0.4; // keeps text readable on an unknown picture

const TABS = [
  { id: 'undian', label: 'Undian' },
  { id: 'layar', label: 'Layar' },
  { id: 'tema', label: 'Tema' },
];

const FIT_OPTIONS = [
  { value: 'cover', label: 'Penuhi layar' },
  { value: 'contain', label: 'Utuh' },
  { value: 'fill', label: 'Tarik' },
];
const FIT_HINTS = {
  cover: 'Tepi gambar bisa terpotong bila bentuknya beda dengan layar.',
  contain: 'Gambar terlihat utuh, sisa layar menjadi hitam.',
  fill: 'Gambar ditarik mengikuti layar, bisa terlihat gepeng.',
};
const POSITION_OPTIONS = [
  { value: 'center', label: 'Tengah' },
  { value: 'top', label: 'Atas' },
  { value: 'bottom', label: 'Bawah' },
  { value: 'left', label: 'Kiri' },
  { value: 'right', label: 'Kanan' },
];

const COLOR_FIELDS = [
  ['titleColor', 'Judul'],
  ['prizeTextColor', 'Nama hadiah'],
  ['slotText', 'Nama pemenang'],
  ['slotBg', 'Kotak pemenang'],
  ['slotBorder', 'Garis kotak'],
  ['spinShadowColor', 'Bayangan kotak'],
  ['btnColor', 'Tombol mulai'],
];

const ColorInput = ({ label, value, themeColor, onChange }) => (
  <div className="color-field">
    <Field label={label}>
      {/* The picker only understands #rrggbb; older saves may contain any CSS colour. */}
      {(props) => <input {...props} type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : themeColor} onChange={(e) => onChange(e.target.value)} />}
    </Field>
    {value
      ? <button type="button" className="btn btn-link" onClick={() => onChange('')}>Ikut tema</button>
      : <span className="muted">Ikut tema</span>}
  </div>
);

const UploadBox = ({ accept, busy, title, hint, onFile }) => {
  const [dragging, setDragging] = useState(false);
  const pick = (file) => { if (file && !busy) onFile(file); };
  return (
    <label
      className={`file-drop ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
    >
      {busy ? <Loader2 size={24} className="spin" /> : <Upload size={24} />}
      <strong>{busy ? 'Memproses file' : title}</strong>
      <span>{hint}</span>
      <input type="file" accept={accept} disabled={busy} onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
    </label>
  );
};

const PresetShape = ({ width, height }) => {
  const scale = 28 / Math.max(width, height);
  return <span className="preset-shape"><span style={{ width: Math.max(6, width * scale), height: Math.max(6, height * scale) }} /></span>;
};

const Preset = ({ label, detail, width, height, active, onClick }) => (
  <button type="button" className="preset" aria-pressed={active} onClick={onClick}>
    <PresetShape width={width} height={height} />
    <span><strong>{label}</strong><small>{detail}</small></span>
  </button>
);

const DrawTab = ({ draft, update, name, setName }) => (
  <>
    <Field label="Nama acara" hint="Hanya tampil di panel admin.">
      {(props) => <input {...props} type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />}
    </Field>
    <Field label="Judul di layar undian" hint="Boleh dikosongkan.">
      {(props) => <input {...props} type="text" value={draft.title} onChange={(e) => update({ title: e.target.value })} placeholder="Contoh: UNDIAN DOORPRIZE" />}
    </Field>
    <ChoiceList
      label="Cara mengundi"
      value={draft.drawMode}
      onChange={(drawMode) => update({ drawMode })}
      options={[
        { value: 'prize', label: 'Satu per satu hadiah', hint: 'Setiap hadiah punya putarannya sendiri.' },
        { value: 'session', label: 'Semua hadiah dalam satu sesi sekaligus', hint: 'Satu putaran langsung mengeluarkan semua pemenang sesi itu.' },
      ]}
    />
    <Field label="Lama mengacak (detik)">
      {(props) => <input {...props} type="number" min="1" max="120" value={draft.spinDuration} className="input-short" onChange={(e) => update({ spinDuration: e.target.value === '' ? '' : Number(e.target.value) })} />}
    </Field>
    <SwitchRow
      title="Pakai nomor BIB"
      hint={draft.useBib ? 'Nomor BIB tampil di peserta, layar undian, dan daftar pemenang.' : 'Hanya nama yang dipakai. Nomor BIB yang sudah tersimpan tidak terhapus.'}
      checked={draft.useBib}
      onChange={(useBib) => update({ useBib })}
    />
    <SwitchRow
      title="Boleh menang lebih dari sekali"
      hint={draft.allowDuplicate ? 'Pemenang masih bisa menang di hadiah lain.' : 'Yang sudah menang tidak ikut diundi lagi.'}
      checked={draft.allowDuplicate}
      onChange={(allowDuplicate) => update({ allowDuplicate })}
    />
  </>
);

const ScreenTab = ({ draft, update, sizeValid }) => {
  const custom = draft.screenMode === 'custom';
  const setSide = (key) => (e) => update({ screenMode: 'custom', [key]: e.target.value === '' ? '' : Number(e.target.value) });
  return (
    <>
      <div className="field">
        <span className="field-label">Ukuran layar</span>
        <div className="preset-grid">
          <Preset label="Otomatis" detail="Ikuti layar" width={16} height={10} active={!custom} onClick={() => update({ screenMode: 'auto' })} />
          {SCREEN_PRESETS.map((p) => (
            <Preset
              key={p.label}
              {...p}
              detail={`${p.width} × ${p.height}`}
              active={custom && draft.screenWidth === p.width && draft.screenHeight === p.height}
              onClick={() => update({ screenMode: 'custom', screenWidth: p.width, screenHeight: p.height })}
            />
          ))}
        </div>
      </div>
      <div className="form-grid">
        <Field label="Lebar (piksel)" error={custom && !isValidScreenSide(draft.screenWidth) ? `Isi angka ${MIN_SCREEN} sampai ${MAX_SCREEN}.` : ''}>
          {(props) => <input {...props} type="number" name="screenWidth" value={draft.screenWidth} onChange={setSide('screenWidth')} min={MIN_SCREEN} max={MAX_SCREEN} />}
        </Field>
        <Field label="Tinggi (piksel)" error={custom && !isValidScreenSide(draft.screenHeight) ? `Isi angka ${MIN_SCREEN} sampai ${MAX_SCREEN}.` : ''}>
          {(props) => <input {...props} type="number" name="screenHeight" value={draft.screenHeight} onChange={setSide('screenHeight')} min={MIN_SCREEN} max={MAX_SCREEN} />}
        </Field>
      </div>
      {custom && sizeValid && (
        <ChoiceList
          label="Penempatan di monitor"
          value={draft.screenFit}
          onChange={(screenFit) => update({ screenFit })}
          options={[
            { value: 'fit', label: 'Skala otomatis', hint: 'Diperbesar atau diperkecil sampai pas di monitor.' },
            { value: 'native', label: 'Piksel asli 1:1', hint: 'Mulai dari pojok kiri atas, untuk videotron yang mengambil sebagian monitor. Tekan F11.' },
          ]}
        />
      )}
      <Segmented
        label="Jumlah kolom pemenang"
        value={Number(draft.gridColumns) || 0}
        onChange={(gridColumns) => update({ gridColumns })}
        options={[{ value: 0, label: 'Otomatis' }, ...[1, 2, 3, 4, 5, 6, 8, 10].map((n) => ({ value: n, label: String(n) }))]}
      />
      <SwitchRow
        title="Nomor urut pemenang"
        hint="Angka 1, 2, 3 di depan nama. Membantu saat pemenangnya banyak."
        checked={draft.numbered}
        onChange={(numbered) => update({ numbered })}
      />
    </>
  );
};

const ThemeTab = ({ draft, update, busy, upload }) => {
  const theme = getTheme(draft.theme);
  return (
    <>
      <Segmented
        label="Tema dasar"
        value={draft.theme}
        onChange={(id) => update({ theme: id, ...(draft.backgroundUrl ? {} : STAGE_THEMES[id].veil) })}
        options={Object.entries(STAGE_THEMES).map(([value, { label }]) => ({ value, label }))}
      />
      <Segmented
        label="Animasi saat mengacak"
        value={draft.progressStyle}
        onChange={(progressStyle) => update({ progressStyle })}
        options={[{ value: 'bar', label: 'Garis berjalan' }, { value: 'runner', label: 'Pelari ke garis finis' }]}
      />

      <section className="subsection">
        <h3>Background</h3>
        <UploadBox
          accept="image/*,video/*"
          busy={busy === 'backgroundUrl'}
          title={draft.backgroundUrl ? 'Ganti background' : 'Upload background sendiri'}
          hint={`Gambar maks. ${MAX_IMAGE / MB} MB, video maks. ${MAX_VIDEO / MB} MB`}
          onFile={(file) => upload('backgroundUrl', file)}
        />
        {draft.backgroundUrl && (
          <>
            <button type="button" className="btn" onClick={() => update({ backgroundUrl: '', ...theme.veil })}><Trash2 size={16} /> Pakai background tema</button>
            <Segmented label="Cara mengisi layar" value={draft.backgroundFit} onChange={(backgroundFit) => update({ backgroundFit })} options={FIT_OPTIONS} />
            <small className="field-note">{FIT_HINTS[draft.backgroundFit]}</small>
            {draft.backgroundFit !== 'fill' && (
              <Segmented label="Posisi gambar" value={draft.backgroundPosition} onChange={(backgroundPosition) => update({ backgroundPosition })} options={POSITION_OPTIONS} />
            )}
          </>
        )}
        <div className="form-grid">
          <Field label={`${theme.light ? 'Cerahkan' : 'Gelapkan'} background: ${Math.round(draft.overlayOpacity * 100)}%`}>
            {(props) => <input {...props} type="range" name="overlayOpacity" min="0" max="0.9" step="0.05" value={draft.overlayOpacity} onChange={(e) => update({ overlayOpacity: Number(e.target.value) })} />}
          </Field>
          <Field label={`Buramkan background: ${draft.backgroundBlur}`}>
            {(props) => <input {...props} type="range" name="backgroundBlur" min="0" max="20" step="1" value={draft.backgroundBlur} onChange={(e) => update({ backgroundBlur: Number(e.target.value) })} />}
          </Field>
        </div>
      </section>

      <section className="subsection">
        <h3>Logo</h3>
        <Segmented
          label="Logo di layar"
          value={draft.logoUrl === '' || draft.logoUrl === 'none' ? draft.logoUrl : 'upload'}
          onChange={(value) => { if (value !== 'upload') update({ logoUrl: value }); }}
          options={[
            { value: '', label: 'Cellular World' },
            { value: 'none', label: 'Tanpa logo' },
            ...(draft.logoUrl && draft.logoUrl !== 'none' ? [{ value: 'upload', label: 'Logo sendiri' }] : []),
          ]}
        />
        <UploadBox accept="image/*" busy={busy === 'logoUrl'} title="Upload logo sendiri" hint="Paling rapi dengan PNG transparan" onFile={(file) => upload('logoUrl', file)} />
      </section>

      <section className="subsection">
        <h3>Warna</h3>
        <div className="color-grid">
          {COLOR_FIELDS.map(([key, label]) => (
            <ColorInput key={key} label={label} value={draft[key]} themeColor={theme.colors[key]} onChange={(value) => update({ [key]: value })} />
          ))}
        </div>
      </section>
    </>
  );
};

// Unsaved edits per event, so they survive a visit to another page.
const drafts = new Map();

const Settings = () => {
  const { currentEvent, renameEvent, settings: saved, setSettings: setSaved, prizes, participants, cleanUpMedia } = useStore();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(''); // field being uploaded

  const [edits, setEdits] = useState(() => drafts.get(currentEvent.id) || {});
  const [name, setName] = useState(currentEvent.name);
  const draft = { ...saved, ...edits };

  const dirtyKeys = Object.keys(edits).filter((key) => edits[key] !== saved[key]);
  const dirty = dirtyKeys.length > 0 || (name.trim() && name.trim() !== currentEvent.name);

  useEffect(() => { drafts.set(currentEvent.id, edits); }, [currentEvent.id, edits]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (patch) => setEdits((prev) => ({ ...prev, ...patch }));

  const sizeValid = isValidScreenSide(draft.screenWidth) && isValidScreenSide(draft.screenHeight);
  const tab = TABS.some((t) => t.id === params.get('bagian')) ? params.get('bagian') : TABS[0].id;

  const save = () => {
    if (draft.screenMode === 'custom' && !sizeValid) {
      setParams({ bagian: 'layar' }, { replace: true });
      toast.error(`Lebar dan tinggi layar harus angka bulat ${MIN_SCREEN} sampai ${MAX_SCREEN}.`, { title: 'Ukuran layar belum benar' });
      return;
    }
    const next = {
      ...draft,
      spinDuration: Math.max(1, Number(draft.spinDuration) || DEFAULT_SETTINGS.spinDuration),
      screenWidth: isValidScreenSide(draft.screenWidth) ? draft.screenWidth : saved.screenWidth,
      screenHeight: isValidScreenSide(draft.screenHeight) ? draft.screenHeight : saved.screenHeight,
    };
    if (!setSaved(next)) return; // the storage error is reported globally
    if (name.trim()) renameEvent(currentEvent.id, name.trim());
    setEdits({});
    cleanUpMedia();
    toast.success('Pengaturan disimpan');
  };

  const discard = () => {
    setEdits({});
    setName(currentEvent.name);
  };

  const upload = async (field, file) => {
    const isVideo = file.type.startsWith('video/');
    if (!file.type.startsWith('image/') && !(field === 'backgroundUrl' && isVideo)) {
      toast.error(field === 'logoUrl' ? 'Logo harus berupa gambar.' : 'File harus berupa gambar atau video.');
      return;
    }
    const limit = isVideo ? MAX_VIDEO : MAX_IMAGE;
    if (file.size > limit) {
      toast.error(`Ukurannya ${(file.size / MB).toFixed(1)} MB, maksimal ${limit / MB} MB untuk ${isVideo ? 'video' : 'gambar'}.`, { title: 'File terlalu besar' });
      return;
    }
    setBusy(field);
    try {
      await checkPlayable(file);
      const ref = await saveMedia(file);
      update({
        [field]: ref,
        ...(field === 'backgroundUrl' && !draft.backgroundUrl && { overlayOpacity: Math.max(UPLOAD_VEIL, draft.overlayOpacity) }),
      });
    } catch (error) {
      console.error(error);
      if (error.message === 'unsupported') {
        toast.error('Gunakan JPG, PNG, WEBP, MP4 (H.264), atau WEBM.', { title: 'File tidak bisa ditampilkan' });
      } else {
        toast.error('Pastikan ruang disk cukup dan browser tidak dalam mode penyamaran.', { title: 'File tidak bisa disimpan' });
      }
    } finally {
      setBusy('');
    }
  };

  // While a size is being typed it can be briefly invalid; keep previewing the last saved one.
  const previewSettings = sizeValid ? draft : { ...draft, screenWidth: saved.screenWidth, screenHeight: saved.screenHeight };

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Pengaturan</h1>
          <p>Perubahan terlihat di contoh, dan dipakai di layar undian setelah disimpan.</p>
        </div>
        <NextStep to="/admin/dashboard" label="Ringkasan" />
      </header>

      <div className="settings">
        <div className="settings-form panel">
          <div className="tabs" role="tablist" aria-label="Bagian pengaturan">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-controls="panel-pengaturan"
                aria-selected={tab === t.id}
                onClick={() => setParams({ bagian: t.id }, { replace: true })}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="panel-pengaturan" aria-labelledby={`tab-${tab}`} className="tab-panel">
            {tab === 'undian' && <DrawTab draft={draft} update={update} name={name} setName={setName} />}
            {tab === 'layar' && <ScreenTab draft={draft} update={update} sizeValid={sizeValid} />}
            {tab === 'tema' && <ThemeTab draft={draft} update={update} busy={busy} upload={upload} />}
          </div>
        </div>

        <div className="settings-preview deck-dark">
          <StagePreview
            settings={previewSettings}
            prizes={prizes}
            participants={participants}
            defaultCount={getTemplate(currentEvent.template).sampleCount}
          />
        </div>
      </div>

      <div className={`save-bar ${dirty ? 'is-dirty' : ''}`}>
        <span>Ada perubahan yang belum disimpan</span>
        <button type="button" className="btn" onClick={discard} disabled={!dirty}>Batalkan</button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty || Boolean(busy)}>Simpan</button>
      </div>
    </>
  );
};

export default Settings;
