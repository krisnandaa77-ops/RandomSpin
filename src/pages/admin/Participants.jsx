import React, { useMemo, useState } from 'react';
import { Eraser, FileSpreadsheet, Loader2, Trash2, UserPlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { Field, Switch } from '../../components/controls';
import EmptyState from '../../components/EmptyState';
import NextStep from '../../components/NextStep';
import { parseNameList, readSheets, splitDuplicates, stripLabel, toParticipants } from '../../utils/people';
import ImportDialog from './ImportDialog';

const PAGE = 50;
const PRESENCE = {
  all: () => true,
  present: (p) => p.isPresent,
  absent: (p) => !p.isPresent,
};

const AddPeople = ({ useBib, existing, onAdd, onFile, reading }) => {
  const [text, setText] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [dragging, setDragging] = useState(false);

  const people = useMemo(() => parseNameList(text, useBib), [text, useBib]);
  const { fresh, duplicates } = useMemo(() => splitDuplicates(people, existing), [people, existing]);
  const result = skipDuplicates ? fresh : people;
  const withoutBib = useBib ? result.filter((p) => !p.bibNumber).length : 0;

  const submit = (e) => {
    e.preventDefault();
    if (result.length === 0) return;
    onAdd(result);
    setText('');
  };

  const hint = people.length === 0
    ? 'Satu orang per baris. Bisa ditempel langsung dari WhatsApp atau Excel.'
    : `${people.length} orang terbaca${withoutBib ? `, ${withoutBib} tanpa nomor BIB` : ''}.`;

  return (
    <div className="add-people">
      <form onSubmit={submit}>
        <Field label={useBib ? 'Tempel nomor BIB dan nama' : 'Tempel daftar nama'} hint={hint}>
          {(props) => (
            <textarea
              {...props}
              rows={6}
              value={text}
              placeholder={useBib ? '1001 Budi Santoso\n1002 Dewi Lestari' : 'Budi Santoso\nDewi Lestari'}
              onChange={(e) => setText(e.target.value)}
            />
          )}
        </Field>
        {duplicates.length > 0 && (
          <label className="check">
            <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
            Lewati {duplicates.length} data yang sama
          </label>
        )}
        <button type="submit" className="btn btn-primary" disabled={result.length === 0}>
          <UserPlus size={18} /> {result.length > 0 ? `Tambahkan ${result.length} peserta` : 'Tambahkan peserta'}
        </button>
      </form>

      <label
        className={`file-drop ${dragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files[0]); }}
      >
        {reading ? <Loader2 size={24} className="spin" /> : <FileSpreadsheet size={24} />}
        <strong>{reading ? 'Membaca file' : 'Ambil dari file Excel atau CSV'}</strong>
        <span>Klik, atau seret filenya ke sini</span>
        <input type="file" accept=".csv,.xlsx,.xls" disabled={reading} onChange={(e) => { onFile(e.target.files[0]); e.target.value = ''; }} />
      </label>
    </div>
  );
};

const Participants = () => {
  const { participants, setParticipants, prizes, settings } = useStore();
  const { useBib } = settings;
  const { toast, confirm } = useToast();
  const [search, setSearch] = useState('');
  const [presence, setPresence] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  const [reading, setReading] = useState(false);
  const [file, setFile] = useState(null); // { name, sheets }

  const add = (people) => {
    setParticipants((prev) => [...prev, ...toParticipants(people)]);
    toast.success(people.length === 1 ? `${people[0].name} ditambahkan` : `${people.length} peserta ditambahkan`);
  };

  const openFile = async (picked) => {
    if (!picked || reading) return;
    if (!/\.(csv|xlsx|xls)$/i.test(picked.name)) {
      toast.error('Gunakan file Excel (.xlsx, .xls) atau .csv.', { title: 'Jenis file tidak didukung' });
      return;
    }
    setReading(true);
    try {
      const sheets = await readSheets(picked);
      if (sheets.length === 0) toast.warning('File ini kosong.');
      else setFile({ name: picked.name, sheets });
    } catch (error) {
      console.error(error);
      toast.error('File tidak bisa dibaca. Coba simpan ulang dari Excel sebagai .xlsx.', { title: 'Gagal membuka file' });
    } finally {
      setReading(false);
    }
  };

  const remove = (person) => {
    const index = participants.indexOf(person);
    setParticipants((prev) => prev.filter((p) => p.id !== person.id));
    toast.info(`${person.name} dihapus`, {
      action: { label: 'Urungkan', onClick: () => setParticipants((prev) => [...prev.slice(0, index), person, ...prev.slice(index)]) },
    });
  };

  const removeAll = async () => {
    const yes = await confirm({
      title: 'Hapus semua peserta?',
      message: `${participants.length} peserta akan dihapus dan tidak bisa dikembalikan. Daftar pemenang tidak berubah.`,
      type: 'danger',
      confirmText: 'Hapus semua',
    });
    if (yes) setParticipants([]);
  };

  const setPresent = (id, isPresent) => setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, isPresent } : p)));

  // Older imports could contain labels such as "Nama BIB: Budi". Offered only when there are any.
  const labelled = useMemo(
    () => participants.filter((p) => stripLabel(p.name) !== p.name || stripLabel(p.bibNumber) !== (p.bibNumber || '')).length,
    [participants],
  );
  const cleanLabels = () => {
    setParticipants((prev) => prev.map((p) => ({ ...p, name: stripLabel(p.name), bibNumber: stripLabel(p.bibNumber) })));
    toast.success(`${labelled} data dirapikan`);
  };

  const present = participants.filter((p) => p.isPresent).length;
  const query = search.trim().toLowerCase();
  const found = useMemo(
    () => participants.filter((p) => PRESENCE[presence](p)
      && (!query || p.name.toLowerCase().includes(query) || (useBib && (p.bibNumber || '').toLowerCase().includes(query)))),
    [participants, query, presence, useBib],
  );

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Peserta</h1>
          <p>{participants.length > 0 ? 'Hanya yang hadir yang ikut diundi.' : 'Siapa saja yang ikut diundi?'}</p>
        </div>
        {participants.length > 0 && <NextStep to="/admin/prizes" label="Hadiah" urgent={prizes.length === 0} />}
      </header>

      <div className={`split ${participants.length === 0 ? 'is-empty' : ''}`}>
        <section className="panel panel-pad split-side">
          <AddPeople useBib={useBib} existing={participants} onAdd={add} onFile={openFile} reading={reading} />
        </section>

        {participants.length > 0 && (
          <section className="panel">
            <div className="toolbar">
              <div className="chips" role="group" aria-label="Saring kehadiran">
                {[['all', 'Semua', participants.length], ['present', 'Hadir', present], ['absent', 'Absen', participants.length - present]].map(([id, label, count]) => (
                  <button key={id} type="button" aria-pressed={presence === id} onClick={() => { setPresence(id); setLimit(PAGE); }}>{label} <span>{count}</span></button>
                ))}
              </div>
              <input
                type="search"
                className="toolbar-search"
                aria-label="Cari peserta"
                placeholder={useBib ? 'Cari nama atau nomor BIB' : 'Cari nama'}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }}
              />
              {labelled > 0 && <button type="button" className="btn" onClick={cleanLabels} title='Menghapus tulisan seperti "Nama BIB:" di depan nama'><Eraser size={16} /> Rapikan {labelled} nama</button>}
            </div>

            {found.length === 0 ? (
              query
                ? <EmptyState title={`"${search}" tidak ditemukan`} message="Coba ketik sebagian namanya saja." />
                : <EmptyState title={presence === 'absent' ? 'Tidak ada yang absen' : 'Tidak ada yang hadir'} />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th className="col-no">No</th>
                      {useBib && <th className="col-bib">BIB</th>}
                      <th>Nama</th>
                      <th className="col-presence">Kehadiran</th>
                      <th className="col-action"><span className="sr-only">Hapus</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {found.slice(0, limit).map((p, i) => (
                      <tr key={p.id} className={p.isPresent ? '' : 'is-off'}>
                        <td className="col-no">{i + 1}</td>
                        {useBib && <td className="col-bib">{p.bibNumber || '-'}</td>}
                        <td className="col-name">{p.name}</td>
                        <td className="col-presence">
                          <Switch checked={p.isPresent} onChange={(value) => setPresent(p.id, value)} label={`${p.name} hadir`}>{p.isPresent ? 'Hadir' : 'Absen'}</Switch>
                        </td>
                        <td className="col-action">
                          <button type="button" className="btn btn-icon" onClick={() => remove(p)} aria-label={`Hapus ${p.name}`}><Trash2 size={18} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="panel-foot">
              <span className="muted">Menampilkan {Math.min(limit, found.length)} dari {found.length}</span>
              {found.length > limit && <button type="button" className="btn" onClick={() => setLimit((n) => n + PAGE * 2)}>Tampilkan lagi</button>}
              <button type="button" className="btn btn-quiet" onClick={removeAll}><Trash2 size={16} /> Hapus semua</button>
            </div>
          </section>
        )}
      </div>

      {file && (
        <ImportDialog
          fileName={file.name}
          sheets={file.sheets}
          useBib={useBib}
          existing={participants}
          onImport={(people) => { add(people); setFile(null); }}
          onClose={() => setFile(null)}
        />
      )}
    </>
  );
};

export default Participants;
