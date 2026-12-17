import React, { useState } from 'react';
import { Gift, ImagePlus, Info, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { Field } from '../../components/controls';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import NextStep from '../../components/NextStep';
import StoredImage from '../../components/StoredImage';
import { saveMedia } from '../../utils/mediaStore';
import { quotaOf } from '../../utils/rounds';

const MAX_SIDE = 1000;

// Photos are scaled down; formats that can be transparent stay PNG so the prize can float on the
// background instead of sitting in a box.
const shrinkImage = async (file) => {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const type = /png|webp|gif/i.test(file.type) ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), type, 0.85);
  });
};

const PrizeDialog = ({ prize, sessions, together, onSave, onClose }) => {
  const [draft, setDraft] = useState(prize);
  const [busy, setBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const update = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const pickImage = async (file) => {
    if (!file) return;
    setBusy(true);
    setImageError('');
    try {
      update({ image: await saveMedia(await shrinkImage(file)) });
    } catch (error) {
      console.error(error);
      setImageError(error.offline ? 'Gambar belum terkirim, koneksi internet terputus. Coba lagi.' : 'Gambar tidak bisa dibuka. Gunakan JPG, PNG, atau WEBP.');
    } finally {
      setBusy(false);
    }
  };

  const quotaValid = Number.isInteger(Number(draft.quota)) && Number(draft.quota) >= 1;
  const valid = draft.name.trim() && draft.session.trim() && quotaValid;

  const submit = (e) => {
    e.preventDefault();
    if (valid && !busy) onSave({ ...draft, name: draft.name.trim(), session: draft.session.trim(), quota: Number(draft.quota) });
  };

  return (
    <Modal title={prize.id ? 'Ubah hadiah' : 'Tambah hadiah'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Nama hadiah">
          {(props) => <input {...props} type="text" autoFocus value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder="Contoh: Sepeda Motor" />}
        </Field>
        <div className="form-grid">
          <Field label="Jumlah pemenang" error={draft.quota !== '' && !quotaValid ? 'Isi angka bulat, minimal 1.' : ''}>
            {(props) => <input {...props} type="number" inputMode="numeric" min="1" step="1" value={draft.quota} onChange={(e) => update({ quota: e.target.value })} />}
          </Field>
          <Field label="Sesi" hint={together ? 'Hadiah dengan sesi yang sama diundi sekaligus.' : 'Untuk mengelompokkan hadiah.'}>
            {(props) => (
              <>
                <input {...props} type="text" list="daftar-sesi" value={draft.session} onChange={(e) => update({ session: e.target.value })} />
                <datalist id="daftar-sesi">{sessions.map((s) => <option key={s} value={s} />)}</datalist>
              </>
            )}
          </Field>
        </div>

        <div className={`field ${imageError ? 'has-error' : ''}`}>
          <span className="field-label">Gambar (boleh kosong)</span>
          <div className="image-row">
            <div className="thumb thumb-lg"><StoredImage src={draft.image} fallback={<Gift size={24} />} /></div>
            <label className="btn">
              {busy ? <Loader2 size={16} className="spin" /> : <ImagePlus size={16} />} {draft.image ? 'Ganti gambar' : 'Pilih gambar'}
              <input type="file" accept="image/*" disabled={busy} onChange={(e) => { pickImage(e.target.files[0]); e.target.value = ''; }} />
            </label>
            {draft.image && <button type="button" className="btn btn-link" onClick={() => update({ image: '' })}>Hapus gambar</button>}
          </div>
          {imageError && <small className="field-note">{imageError}</small>}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={!valid || busy}>Simpan hadiah</button>
        </div>
      </form>
    </Modal>
  );
};

const Prizes = () => {
  const { participants, prizes, setPrizes, winners, setWinners, settings, cleanUpMedia } = useStore();
  const { toast, confirm } = useToast();
  const [editing, setEditing] = useState(null);

  const together = settings.drawMode === 'session';
  const sessions = [...new Set(prizes.map((p) => p.session))];
  const total = prizes.reduce((sum, p) => sum + quotaOf(p), 0);

  const wonOf = (prize) => winners.filter((w) => w.prizeId === prize.id).length;

  const addTo = (session) => setEditing({ name: '', quota: 1, session, image: '' });
  const addNew = () => addTo(prizes.at(-1)?.session || 'Sesi 1');

  const save = (prize) => {
    if (prize.id) {
      setPrizes((prev) => prev.map((p) => (p.id === prize.id ? prize : p)));
      // Winners carry the name of their prize, so a correction has to reach them too.
      const outdated = (w) => w.prizeId === prize.id && (w.prizeName !== prize.name || w.session !== prize.session);
      if (winners.some(outdated)) setWinners((prev) => prev.map((w) => (outdated(w) ? { ...w, prizeName: prize.name, session: prize.session } : w)));
    } else setPrizes((prev) => [...prev, { ...prize, id: Date.now() }]);
    cleanUpMedia();
    setEditing(null);
  };

  const remove = async (prize) => {
    const won = wonOf(prize);
    const yes = await confirm({
      title: `Hapus "${prize.name}"?`,
      message: won > 0 ? `Hadiah ini sudah punya ${won} pemenang. Catatan pemenangnya tetap ada di halaman Pemenang.` : 'Hadiah ini belum diundi.',
      type: 'danger',
      confirmText: 'Hapus hadiah',
    });
    if (yes) {
      setPrizes((prev) => prev.filter((p) => p.id !== prize.id));
      cleanUpMedia();
      toast.success(`"${prize.name}" dihapus`);
    }
  };

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Hadiah</h1>
          <p>{prizes.length > 0 ? `${prizes.length} hadiah untuk ${total} pemenang.` : 'Apa yang diundi dan untuk berapa orang.'}</p>
        </div>
        {prizes.length > 0 && (
          <div className="row-actions">
            <button type="button" className={`btn ${participants.length > 0 ? 'btn-primary' : ''}`} onClick={addNew}><Plus size={18} /> Tambah hadiah</button>
            {participants.length > 0
              ? <NextStep to="/admin/settings" label="Aturan" />
              : <NextStep to="/admin/participants" label="Peserta" urgent />}
          </div>
        )}
      </header>

      {together && (
        <p className="note">
          <Info size={18} />
          <span>Di acara ini semua hadiah dalam satu sesi keluar <strong>sekaligus dalam satu putaran</strong>.
          Hadiahnya sama untuk semua? Cukup isi satu hadiah dengan jumlah pemenang 10 sampai 20.
          Hadiahnya berbeda? Tambahkan satu per satu di sesi yang sama.</span>
        </p>
      )}

      {prizes.length === 0 ? (
        <EmptyState
          title="Belum ada hadiah"
          message="Hadiah diundi sesuai urutan Anda menambahkannya."
          action={<button type="button" className="btn btn-primary" onClick={addNew}><Plus size={18} /> Tambah hadiah</button>}
        />
      ) : sessions.map((session) => {
        const group = prizes.filter((p) => p.session === session);
        const quota = group.reduce((sum, p) => sum + quotaOf(p), 0);
        const won = group.reduce((sum, p) => sum + Math.min(quotaOf(p), wonOf(p)), 0);
        return (
          <section key={session} className="panel section">
            <div className="panel-head">
              <h2>{session}</h2>
              <span className={won === quota ? 'state-done' : 'muted'}>{won === quota ? 'Selesai diundi' : won > 0 ? `${won} dari ${quota} pemenang diundi` : `${quota} pemenang`}</span>
              <button type="button" className="btn btn-quiet" onClick={() => addTo(session)} aria-label={`Tambah hadiah ke ${session}`}><Plus size={16} /> Tambah</button>
            </div>
            <ul className="prize-list">
              {group.map((prize) => (
                <li key={prize.id} className="prize">
                  <div className="thumb"><StoredImage src={prize.image} fallback={<Gift size={26} />} /></div>
                  <div className="prize-text">
                    <strong>{prize.name}</strong>
                    <span><b>{quotaOf(prize)}</b> pemenang{wonOf(prize) >= quotaOf(prize) ? ', selesai' : wonOf(prize) > 0 && `, ${wonOf(prize)} diundi`}</span>
                  </div>
                  <div className="prize-actions">
                    <button type="button" className="btn btn-icon" onClick={() => setEditing(prize)} aria-label={`Ubah ${prize.name}`} title="Ubah"><Pencil size={18} /></button>
                    <button type="button" className="btn btn-icon" onClick={() => remove(prize)} aria-label={`Hapus ${prize.name}`} title="Hapus"><Trash2 size={18} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {editing && <PrizeDialog prize={editing} sessions={sessions} together={together} onSave={save} onClose={() => setEditing(null)} />}
    </>
  );
};

export default Prizes;
