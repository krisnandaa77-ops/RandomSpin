import React, { useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { eventData, useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { CLOUD, SITE } from '../../cloud/config';
import { download, makeBackup, readBackup } from '../../utils/backup';

const KINDS = ['settings', 'prizes', 'participants', 'winners'];

// All events in one file: to keep, or to move them from one address to the other.
const BackupBar = () => {
  const { events, looks, importBackup } = useStore();
  const { toast } = useToast();
  const [busy, setBusy] = useState(''); // what is happening

  const save = async () => {
    setBusy('Menyiapkan file');
    try {
      const data = events.map((event) => ({ event, ...Object.fromEntries(KINDS.map((kind) => [kind, eventData(event.id, kind)])) }));
      const day = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      download(await makeBackup(data, looks), `Cadangan undian ${day}.undian`);
    } catch (error) {
      console.error(error);
      toast.error('File cadangan belum bisa dibuat. Coba lagi.');
    } finally {
      setBusy('');
    }
  };

  const load = async (file) => {
    if (!file) return;
    setBusy('Membaca file');
    try {
      const backup = await readBackup(file, (done, total) => setBusy(`Mengirim gambar ${done + 1} dari ${total}`));
      importBackup(backup);
      toast.success(`${backup.events.length} acara ditambahkan ke daftar.`, { title: 'File cadangan dimuat' });
    } catch (error) {
      console.error(error);
      if (error.offline) toast.error('Koneksi internet terputus. Belum ada yang ditambahkan, coba lagi.');
      else toast.error('Pilih file berakhiran .undian yang diunduh dari halaman ini.', { title: 'Bukan file cadangan' });
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="panel backup">
      <div>
        <h2>Cadangan data</h2>
        <p className="muted">
          {CLOUD
            ? 'Simpan semua acara dalam satu file, atau muat file dari alamat lama untuk memindahkan acaranya ke sini.'
            : `Semua acara, gambar, dan template dalam satu file. Muat file ini di ${SITE} untuk memindahkan datanya ke sana.`}
        </p>
      </div>
      <div className="row-actions">
        {busy && <span className="muted backup-busy" role="status"><Loader2 size={16} className="spin" /> {busy}</span>}
        <label className={`btn ${busy ? 'is-disabled' : ''}`}>
          <Upload size={16} /> Muat file
          <input type="file" accept=".undian" disabled={Boolean(busy)} onChange={(e) => { load(e.target.files[0]); e.target.value = ''; }} />
        </label>
        {events.length > 0 && <button type="button" className="btn" onClick={save} disabled={Boolean(busy)}><Download size={16} /> Unduh semua data</button>}
      </div>
    </section>
  );
};

export default BackupBar;
