import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Palette, Eye, Save, Loader2, Upload, Monitor, Image as ImageIcon, BadgeCheck, LayoutGrid, Trash2 } from 'lucide-react';
import { useToast } from '../../components/Toast';
import { DEFAULT_SETTINGS, SCREEN_PRESETS, MIN_SCREEN, MAX_SCREEN, isValidScreenSide } from '../../config/settings';
import { saveMedia, pruneMedia, checkPlayable } from '../../utils/mediaStore';
import StagePreview from './StagePreview';

const MB = 1024 * 1024;
const MAX_IMAGE = 25 * MB;
const MAX_VIDEO = 200 * MB;

const NUMERIC_FIELDS = new Set(['spinDuration', 'gridColumns', 'overlayOpacity', 'backgroundBlur']);

const FIT_OPTIONS = [
  { value: 'cover', label: 'Penuhi layar' },
  { value: 'contain', label: 'Utuh' },
  { value: 'fill', label: 'Tarik' },
];
const FIT_HINTS = {
  cover: 'Background memenuhi layar. Bagian tepi bisa terpotong bila rasionya berbeda.',
  contain: 'Seluruh gambar terlihat. Sisa layar menjadi hitam bila rasionya berbeda.',
  fill: 'Gambar ditarik mengikuti ukuran layar. Bisa terlihat gepeng bila rasionya berbeda.',
};
const POSITION_OPTIONS = [
  { value: 'center', label: 'Tengah' },
  { value: 'top', label: 'Atas' },
  { value: 'bottom', label: 'Bawah' },
  { value: 'left', label: 'Kiri' },
  { value: 'right', label: 'Kanan' },
];

const COLOR_FIELDS = [
  ['titleColor', 'Warna Judul', '#ffffff'],
  ['prizeTextColor', 'Warna Teks Hadiah', '#ffffff'],
  ['slotText', 'Warna Teks Slot', '#ffffff'],
  ['slotBg', 'Warna Background Slot', '#1e293b'],
  ['slotBorder', 'Warna Border Slot', '#ffffff'],
  ['spinShadowColor', 'Warna Shadow Slot', '#000000'],
  ['btnColor', 'Warna Tombol Mulai', '#10b981'],
];

const ColorInput = ({ label, name, value, fallback, onChange }) => (
  <div className="color-field">
    <label className="form-label">{label}</label>
    <div className="color-input-row">
      {/* The native picker only understands #rrggbb, the text box accepts any CSS color. */}
      <input type="color" name={name} value={/^#[0-9a-f]{6}$/i.test(value) ? value : fallback} onChange={onChange} className="color-picker" />
      <input type="text" name={name} value={value} onChange={onChange} className="form-input color-text" />
    </div>
  </div>
);

const Segmented = ({ options, value, onChange }) => (
  <div className="segmented">
    {options.map((o) => (
      <button key={o.value} type="button" className={value === o.value ? 'active' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
    ))}
  </div>
);

const UploadBox = ({ accept, busy, title, hint, onFile }) => {
  const [dragging, setDragging] = useState(false);
  const pick = (file) => { if (file && !busy) onFile(file); };
  return (
    <label
      className={`upload-drop ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
    >
      {busy ? <Loader2 size={24} className="animate-spin" /> : <Upload size={24} />}
      <strong>{busy ? 'Memproses file...' : title}</strong>
      <span>{hint}</span>
      <input type="file" accept={accept} disabled={busy} onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
    </label>
  );
};

const PresetShape = ({ width, height }) => {
  const scale = 28 / Math.max(width, height);
  return <span className="preset-shape"><span style={{ width: Math.max(6, width * scale), height: Math.max(6, height * scale) }} /></span>;
};

const Settings = () => {
  const { settings: savedSettings, setSettings: setSavedSettings, prizes, participants } = useStore();
  const { toast } = useToast();

  const [settings, setSettings] = useState(savedSettings);
  const [busy, setBusy] = useState(''); // field being uploaded

  useEffect(() => { setSettings(savedSettings); }, [savedSettings]);

  const dirty = JSON.stringify(settings) !== JSON.stringify(savedSettings);
  const custom = settings.screenMode === 'custom';
  const sizeValid = isValidScreenSide(settings.screenWidth) && isValidScreenSide(settings.screenHeight);

  const update = (patch) => setSettings((prev) => ({ ...prev, ...patch }));

  const handleChange = (e) => {
    const { name, value } = e.target;
    update({ [name]: NUMERIC_FIELDS.has(name) ? Number(value) : value });
  };

  const handleSize = (e) => {
    const { name, value } = e.target;
    update({ screenMode: 'custom', [name]: value === '' ? '' : Number(value) });
  };

  const handleSave = () => {
    if (custom && !sizeValid) {
      toast.error(`Lebar dan tinggi layar harus berupa angka bulat ${MIN_SCREEN} sampai ${MAX_SCREEN} piksel.`, { title: 'Ukuran layar belum benar' });
      return;
    }
    const next = {
      ...settings,
      spinDuration: Math.max(1, settings.spinDuration || DEFAULT_SETTINGS.spinDuration),
      screenWidth: isValidScreenSide(settings.screenWidth) ? settings.screenWidth : savedSettings.screenWidth,
      screenHeight: isValidScreenSide(settings.screenHeight) ? settings.screenHeight : savedSettings.screenHeight,
    };
    try {
      // Write once up front so a full localStorage surfaces here instead of being lost silently.
      window.localStorage.setItem('spin_settings', JSON.stringify(next));
    } catch (error) {
      console.error(error);
      toast.error('Penyimpanan browser penuh. Kurangi jumlah atau ukuran gambar hadiah, lalu simpan lagi.', { title: 'Gagal menyimpan' });
      return;
    }
    setSavedSettings(next);
    pruneMedia([next.backgroundUrl, next.logoUrl]).catch(console.error);
    toast.success('Pengaturan berhasil disimpan!');
  };

  const handleUpload = async (field, file) => {
    const isVideo = file.type.startsWith('video/');
    const allowed = file.type.startsWith('image/') || (field === 'backgroundUrl' && isVideo);
    if (!allowed) {
      toast.error(field === 'logoUrl' ? 'Logo harus berupa file gambar.' : 'File harus berupa gambar atau video.');
      return;
    }
    const limit = isVideo ? MAX_VIDEO : MAX_IMAGE;
    if (file.size > limit) {
      toast.error(`Ukuran file ${(file.size / MB).toFixed(1)} MB. Maksimal ${limit / MB} MB untuk ${isVideo ? 'video' : 'gambar'}.`, { title: 'File terlalu besar' });
      return;
    }
    setBusy(field);
    try {
      await checkPlayable(file);
      update({ [field]: await saveMedia(file) });
    } catch (error) {
      console.error(error);
      if (error.message === 'unsupported') {
        toast.error('Browser tidak bisa menampilkan file ini. Gunakan JPG, PNG, WEBP, MP4 (H.264), atau WEBM.', { title: 'Format tidak didukung' });
      } else {
        toast.error('File tidak bisa disimpan di browser ini. Pastikan ruang disk cukup dan tidak memakai mode penyamaran.', { title: 'Upload gagal' });
      }
    } finally {
      setBusy('');
    }
  };

  // While a size is being typed it can be briefly invalid; keep previewing the last saved one.
  const previewSettings = sizeValid ? settings : { ...settings, screenWidth: savedSettings.screenWidth, screenHeight: savedSettings.screenHeight };

  return (
    <div>
      <div className="glass-card">
        <h2 style={{ marginBottom: 20 }}>Pengaturan Undian</h2>
        <div className="settings-two">
          <div className="form-group">
            <label className="form-label">Judul Undian</label>
            <input type="text" name="title" value={settings.title} onChange={handleChange} className="form-input" placeholder="Contoh: UNDIAN DOORPRIZE" />
          </div>
          <div className="form-group">
            <label className="form-label">Sesi Aktif</label>
            <input type="text" name="activeSession" value={settings.activeSession} onChange={handleChange} className="form-input" placeholder="Contoh: Sesi 1" />
          </div>
          <div className="form-group">
            <label className="form-label">Durasi Acak (Detik)</label>
            <input type="number" name="spinDuration" value={settings.spinDuration} onChange={handleChange} className="form-input" min="1" />
          </div>
          <div className="form-group">
            <label className="form-label">Validasi Pemenang Duplikat</label>
            <div className="toggle-row" onClick={() => update({ allowDuplicate: !settings.allowDuplicate })}>
              <div className={`toggle-switch ${settings.allowDuplicate ? 'active' : ''}`}><div className="toggle-knob" /></div>
              <span style={{ fontSize: 14 }}>{settings.allowDuplicate ? 'Boleh menang lebih dari 1x' : 'Hanya boleh menang 1x'}</span>
            </div>
            <small className="settings-hint">
              {settings.allowDuplicate
                ? 'Peserta yang sudah menang bisa menang lagi di hadiah lain.'
                : 'Peserta yang sudah menang otomatis dikeluarkan dari undian berikutnya.'}
            </small>
          </div>
        </div>
      </div>

      <div className="glass-card" style={{ marginTop: 24 }}>
        <h2 style={{ marginBottom: 20 }}>Tampilan Layar Undian</h2>
        <div className="display-grid">
          <div>
            <section className="settings-section">
              <h3 className="settings-section-title"><Monitor size={18} /> Ukuran Layar</h3>
              <div className="preset-grid">
                <button type="button" className={`preset-btn ${!custom ? 'active' : ''}`} onClick={() => update({ screenMode: 'auto' })}>
                  <PresetShape width={16} height={10} />
                  <span><span className="preset-label">Otomatis</span><span className="preset-size">Ikuti layar</span></span>
                </button>
                {SCREEN_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={`preset-btn ${custom && settings.screenWidth === p.width && settings.screenHeight === p.height ? 'active' : ''}`}
                    onClick={() => update({ screenMode: 'custom', screenWidth: p.width, screenHeight: p.height })}
                  >
                    <PresetShape width={p.width} height={p.height} />
                    <span><span className="preset-label">{p.label}</span><span className="preset-size">{p.width} × {p.height}</span></span>
                  </button>
                ))}
              </div>

              <div className="size-inputs">
                <div>
                  <label className="form-label" htmlFor="screenWidth">Lebar (piksel)</label>
                  <input id="screenWidth" type="number" name="screenWidth" value={settings.screenWidth} onChange={handleSize} min={MIN_SCREEN} max={MAX_SCREEN} className="form-input" />
                </div>
                <span>×</span>
                <div>
                  <label className="form-label" htmlFor="screenHeight">Tinggi (piksel)</label>
                  <input id="screenHeight" type="number" name="screenHeight" value={settings.screenHeight} onChange={handleSize} min={MIN_SCREEN} max={MAX_SCREEN} className="form-input" />
                </div>
              </div>
              {custom && !sizeValid && (
                <small className="settings-hint" style={{ color: 'var(--danger)' }}>Isi angka bulat {MIN_SCREEN} sampai {MAX_SCREEN}.</small>
              )}

              {custom ? (
                <div style={{ marginTop: 14 }}>
                  <span className="form-label">Penempatan di monitor</span>
                  <Segmented
                    value={settings.screenFit}
                    onChange={(screenFit) => update({ screenFit })}
                    options={[{ value: 'fit', label: 'Skala otomatis' }, { value: 'native', label: 'Piksel asli 1:1' }]}
                  />
                  <small className="settings-hint">
                    {settings.screenFit === 'native'
                      ? 'Ditampilkan sesuai jumlah piksel, mulai dari pojok kiri atas. Untuk videotron yang mengambil sebagian area monitor. Tekan F11 di halaman undian.'
                      : 'Diperbesar atau diperkecil sampai pas di monitor, rasionya tetap.'}
                  </small>
                </div>
              ) : (
                <small className="settings-hint">Tampilan mengikuti ukuran monitor, proyektor, atau HP yang membuka halaman undian.</small>
              )}
            </section>

            <section className="settings-section">
              <h3 className="settings-section-title"><ImageIcon size={18} /> Background</h3>
              <UploadBox
                accept="image/*,video/*"
                busy={busy === 'backgroundUrl'}
                title={settings.backgroundUrl ? 'Ganti background' : 'Upload background'}
                hint={`Klik atau seret file ke sini. Gambar maks. ${MAX_IMAGE / MB} MB, video maks. ${MAX_VIDEO / MB} MB.`}
                onFile={(file) => handleUpload('backgroundUrl', file)}
              />
              {settings.backgroundUrl && (
                <button type="button" className="btn btn-danger btn-sm" style={{ width: '100%', marginTop: 10 }} onClick={() => update({ backgroundUrl: '' })}>
                  <Trash2 size={15} /> Pakai background bawaan
                </button>
              )}
              <div style={{ marginTop: 16 }}>
                <span className="form-label">Cara mengisi layar</span>
                <Segmented value={settings.backgroundFit} onChange={(backgroundFit) => update({ backgroundFit })} options={FIT_OPTIONS} />
                <small className="settings-hint">{FIT_HINTS[settings.backgroundFit]}</small>
              </div>
              {settings.backgroundFit !== 'fill' && (
                <div style={{ marginTop: 16 }}>
                  <span className="form-label">Posisi</span>
                  <Segmented value={settings.backgroundPosition} onChange={(backgroundPosition) => update({ backgroundPosition })} options={POSITION_OPTIONS} />
                </div>
              )}
              <div className="settings-two" style={{ marginTop: 16 }}>
                <div>
                  <label className="form-label" htmlFor="overlayOpacity">Gelapkan</label>
                  <div className="range-row">
                    <input id="overlayOpacity" type="range" name="overlayOpacity" value={settings.overlayOpacity} onChange={handleChange} min="0" max="0.9" step="0.05" />
                    <span>{Math.round(settings.overlayOpacity * 100)}%</span>
                  </div>
                </div>
                <div>
                  <label className="form-label" htmlFor="backgroundBlur">Buramkan</label>
                  <div className="range-row">
                    <input id="backgroundBlur" type="range" name="backgroundBlur" value={settings.backgroundBlur} onChange={handleChange} min="0" max="20" step="1" />
                    <span>{settings.backgroundBlur}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="settings-section">
              <h3 className="settings-section-title"><BadgeCheck size={18} /> Logo</h3>
              <UploadBox
                accept="image/*"
                busy={busy === 'logoUrl'}
                title={settings.logoUrl && settings.logoUrl !== 'none' ? 'Ganti logo' : 'Upload logo'}
                hint="PNG transparan paling bagus hasilnya."
                onFile={(file) => handleUpload('logoUrl', file)}
              />
              <div className="settings-two" style={{ marginTop: 10 }}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={settings.logoUrl === ''} style={{ opacity: settings.logoUrl === '' ? 0.5 : 1 }} onClick={() => update({ logoUrl: '' })}>Logo bawaan</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={settings.logoUrl === 'none'} style={{ opacity: settings.logoUrl === 'none' ? 0.5 : 1 }} onClick={() => update({ logoUrl: 'none' })}>Tanpa logo</button>
              </div>
            </section>

            <section className="settings-section">
              <h3 className="settings-section-title"><LayoutGrid size={18} /> Kolom Pemenang</h3>
              <Segmented
                value={settings.gridColumns}
                onChange={(gridColumns) => update({ gridColumns })}
                options={[{ value: 0, label: 'Otomatis' }, ...[1, 2, 3, 4, 5, 6, 8, 10].map((n) => ({ value: n, label: String(n) }))]}
              />
              <small className="settings-hint">Otomatis memilih jumlah kolom yang membuat nama tampil paling besar di ukuran layar ini.</small>
            </section>

            <section className="settings-section">
              <h3 className="settings-section-title"><Palette size={18} /> Warna</h3>
              <div className="settings-two">
                {COLOR_FIELDS.map(([name, label, fallback]) => (
                  <ColorInput key={name} name={name} label={label} value={settings[name] ?? fallback} fallback={fallback} onChange={handleChange} />
                ))}
              </div>
            </section>
          </div>

          <div className="display-preview">
            <h3 className="settings-section-title" style={{ margin: 0 }}><Eye size={18} /> Live Preview</h3>
            <StagePreview settings={previewSettings} prizes={prizes} participants={participants} />
            <div className="save-bar">
              <span className={`save-bar-status ${dirty ? 'dirty' : ''}`}>{dirty ? 'Ada perubahan yang belum disimpan' : 'Semua perubahan tersimpan'}</span>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={Boolean(busy)}>
                <Save size={18} /> Simpan Pengaturan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
