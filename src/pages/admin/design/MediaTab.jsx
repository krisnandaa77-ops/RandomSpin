import React, { useState } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';
import { Field, Segmented } from '../../../components/controls';
import { useToast } from '../../../components/Toast';
import { getTheme } from '../../../config/stageThemes';
import { shownColors } from '../../../config/looks';
import { saveMedia, checkPlayable } from '../../../utils/mediaStore';
import { isLight } from '../../../utils/color';

const MB = 1024 * 1024;
const MAX_IMAGE = 25 * MB;
const MAX_VIDEO = 200 * MB;
const UPLOAD_VEIL = 0.4; // keeps text readable on an unknown picture

const FIT_OPTIONS = [
  { value: 'cover', label: 'Penuhi layar' },
  { value: 'contain', label: 'Utuh' },
  { value: 'fill', label: 'Tarik' },
];
const FIT_HINTS = {
  cover: 'Tepi gambar bisa terpotong bila bentuknya beda dengan layar.',
  contain: 'Gambar terlihat utuh, sisa layar diisi warna latar.',
  fill: 'Gambar ditarik mengikuti layar, bisa terlihat gepeng.',
};
const POSITION_OPTIONS = [
  { value: 'center', label: 'Tengah' },
  { value: 'top', label: 'Atas' },
  { value: 'bottom', label: 'Bawah' },
  { value: 'left', label: 'Kiri' },
  { value: 'right', label: 'Kanan' },
];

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

// `busy` is the field being uploaded; the page needs it too, to hold back saving.
const MediaTab = ({ draft, update, busy, setBusy }) => {
  const { toast } = useToast();
  const theme = getTheme(draft.theme);
  const ownLogo = draft.logoUrl !== '' && draft.logoUrl !== 'none';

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
      } else if (error.offline) {
        toast.error('Koneksi internet terputus. Coba lagi sebentar lagi.', { title: 'File belum terkirim' });
      } else {
        toast.error('Pastikan ruang disk cukup dan browser tidak dalam mode penyamaran.', { title: 'File tidak bisa disimpan' });
      }
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <section className="form-stack">
        <h3>Gambar latar</h3>
        <UploadBox
          accept="image/*,video/*"
          busy={busy === 'backgroundUrl'}
          title={draft.backgroundUrl ? 'Ganti gambar latar' : 'Upload gambar atau video sendiri'}
          hint={`Gambar maks. ${MAX_IMAGE / MB} MB, video maks. ${MAX_VIDEO / MB} MB`}
          onFile={(file) => upload('backgroundUrl', file)}
        />
        {draft.backgroundUrl && (
          <>
            <button type="button" className="btn" onClick={() => update({ backgroundUrl: '', ...theme.veil })}><Trash2 size={16} /> Pakai latar bawaan</button>
            <div>
              <Segmented label="Cara mengisi layar" value={draft.backgroundFit} onChange={(backgroundFit) => update({ backgroundFit })} options={FIT_OPTIONS} />
              <small className="field-note">{FIT_HINTS[draft.backgroundFit]}</small>
            </div>
            {draft.backgroundFit !== 'fill' && (
              <Segmented label="Posisi gambar" value={draft.backgroundPosition} onChange={(backgroundPosition) => update({ backgroundPosition })} options={POSITION_OPTIONS} />
            )}
            <Field label={`${isLight(shownColors(draft).colorBase) ? 'Cerahkan' : 'Gelapkan'} gambar: ${Math.round(draft.overlayOpacity * 100)}%`} hint="Supaya nama tetap terbaca di atas gambar.">
              {(props) => <input {...props} type="range" name="overlayOpacity" min="0" max="0.9" step="0.05" value={draft.overlayOpacity} onChange={(e) => update({ overlayOpacity: Number(e.target.value) })} />}
            </Field>
            <Field label={`Buramkan gambar: ${draft.backgroundBlur}`}>
              {(props) => <input {...props} type="range" name="backgroundBlur" min="0" max="20" step="1" value={draft.backgroundBlur} onChange={(e) => update({ backgroundBlur: Number(e.target.value) })} />}
            </Field>
          </>
        )}
      </section>

      <section className="subsection">
        <h3>Logo</h3>
        <Segmented
          label="Logo di layar"
          value={ownLogo ? 'upload' : draft.logoUrl}
          onChange={(value) => { if (value !== 'upload') update({ logoUrl: value }); }}
          options={[
            { value: '', label: 'Cellular World' },
            { value: 'none', label: 'Tanpa logo' },
            ...(ownLogo ? [{ value: 'upload', label: 'Logo sendiri' }] : []),
          ]}
        />
        <UploadBox accept="image/*" busy={busy === 'logoUrl'} title="Upload logo sendiri" hint="Paling rapi dengan PNG transparan" onFile={(file) => upload('logoUrl', file)} />
      </section>
    </>
  );
};

export default MediaTab;
