import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, Pencil, Printer, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import EmptyState from '../../components/EmptyState';
import { findIssues } from '../../utils/rounds';
import WinnerDialog from './WinnerDialog';

const dateTime = (timestamp) => new Date(timestamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const PRINT_STYLES = `
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{padding:40px}
  header{margin-bottom:24px;border-bottom:2px solid #333;padding-bottom:12px}
  h1{font-size:22px;margin-bottom:4px} p{color:#555;font-size:13px}
  table{width:100%;border-collapse:collapse}
  th,td{border:1px solid #ccc;padding:8px 12px;text-align:left;font-size:13px}
  th{background:#f3f3f3} tr{break-inside:avoid}
  footer{margin-top:64px;display:flex;justify-content:space-between}
  footer div{width:220px;border-top:1px solid #333;padding-top:8px;text-align:center;font-size:13px}
  @media print{body{padding:0}}`;

const Winners = () => {
  const { currentEvent, participants, prizes, winners, setWinners, settings } = useStore();
  const { toast, confirm } = useToast();
  const [search, setSearch] = useState('');
  const [prize, setPrize] = useState(''); // '' = all
  const [editing, setEditing] = useState(null);
  const issues = useMemo(() => findIssues(prizes, winners, settings.allowDuplicate), [prizes, winners, settings.allowDuplicate]);

  const prizeNames = [...new Set(winners.map((w) => w.prizeName))];
  const query = search.trim().toLowerCase();
  const shown = winners
    .map((w, i) => ({ ...w, no: i + 1 }))
    .filter((w) => (!prize || w.prizeName === prize) && (!query || w.name.toLowerCase().includes(query) || (settings.useBib && (w.bibNumber || '').toLowerCase().includes(query))));

  const columns = [
    { title: 'Sesi', value: (w) => w.session },
    { title: 'Hadiah', value: (w) => w.prizeName },
    ...(settings.useBib ? [{ title: 'BIB', value: (w) => w.bibNumber || '-' }] : []),
    { title: 'Nama', value: (w) => w.name, main: true },
    { title: 'Waktu', value: (w) => dateTime(w.timestamp) },
  ];

  const reset = async () => {
    const yes = await confirm({
      title: 'Hapus semua pemenang?',
      message: `${winners.length} pemenang akan dihapus dan semua hadiah bisa diundi lagi dari awal. Unduh dulu datanya bila masih dibutuhkan.`,
      type: 'danger',
      confirmText: 'Hapus semua',
    });
    if (yes) setWinners([]);
  };

  const save = (winner) => {
    setWinners((prev) => prev.map((w) => (w.id === winner.id ? winner : w)));
    setEditing(null);
  };

  const remove = async () => {
    const yes = await confirm({
      title: `Batalkan kemenangan ${editing.name}?`,
      message: `"${editing.prizeName}" bisa diundi lagi di layar undian.`,
      type: 'danger',
      confirmText: 'Batalkan kemenangan',
    });
    if (!yes) return;
    setWinners((prev) => prev.filter((w) => w.id !== editing.id));
    setEditing(null);
  };

  const download = () => {
    const lines = [
      ['No', ...columns.map((c) => c.title)],
      ...winners.map((w, i) => [i + 1, ...columns.map((c) => c.value(w))]),
    ].map((row) => row.map(csvCell).join(','));
    const url = URL.createObjectURL(new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `Pemenang ${currentEvent.name}.csv`.replace(/[\\/:*?"<>|]/g, '-');
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const print = () => {
    const page = window.open('', '_blank');
    if (!page) {
      toast.error('Izinkan pop-up untuk situs ini, lalu coba lagi.', { title: 'Halaman cetak diblokir browser' });
      return;
    }
    const head = ['No', ...columns.map((c) => c.title)].map((t) => `<th>${t}</th>`).join('');
    const rows = winners.map((w, i) => `<tr><td>${i + 1}</td>${columns.map((c) => `<td>${escapeHtml(c.value(w))}</td>`).join('')}</tr>`).join('');
    page.document.write(`<!DOCTYPE html><html lang="id"><head><title>Pemenang ${escapeHtml(currentEvent.name)}</title><style>${PRINT_STYLES}</style></head><body>
      <header><h1>Daftar Pemenang ${escapeHtml(currentEvent.name)}</h1><p>${winners.length} pemenang. Dicetak ${dateTime(Date.now())}.</p></header>
      <table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>
      <footer><div>Panitia</div><div>Penanggung Jawab</div></footer></body></html>`);
    page.document.close();
    page.focus();
    setTimeout(() => page.print(), 300);
  };

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Pemenang</h1>
          <p>{winners.length > 0 ? `${winners.length} orang, tercatat otomatis setiap kali undian selesai.` : 'Tercatat otomatis setiap kali undian selesai.'}</p>
        </div>
        {winners.length > 0 && (
          <div className="row-actions">
            <button type="button" className="btn" onClick={print}><Printer size={16} /> Cetak</button>
            <button type="button" className="btn btn-primary" onClick={download}><Download size={16} /> Unduh Excel (CSV)</button>
          </div>
        )}
      </header>

      {winners.length === 0 ? (
        <EmptyState title="Belum ada pemenang" message="Buka layar undian untuk mulai mengundi." />
      ) : (
        <>
          {issues.size > 0 && (
            <p className="note note-warn">
              <AlertTriangle size={18} />
              <span>{issues.size} pemenang perlu dicek. Klik ikon pensil untuk mengubah nama atau membatalkannya.</span>
            </p>
          )}
          <section className="panel">
            <div className="toolbar">
              <input
                type="search"
                className="toolbar-search"
                aria-label="Cari pemenang"
                placeholder={settings.useBib ? 'Cari nama atau nomor BIB' : 'Cari nama'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {prizeNames.length > 1 && (
                <select className="toolbar-select" aria-label="Saring hadiah" value={prize} onChange={(e) => setPrize(e.target.value)}>
                  <option value="">Semua hadiah</option>
                  {prizeNames.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              )}
            </div>
            {shown.length === 0 ? <EmptyState title="Tidak ada yang cocok" message="Ubah pencarian atau pilihan hadiahnya." /> : (
              <div className="table-wrap">
                <table className="table-winners">
                  <thead>
                    <tr><th className="col-no">No</th>{columns.map((c) => <th key={c.title}>{c.title}</th>)}<th className="col-action"><span className="sr-only">Ubah</span></th></tr>
                  </thead>
                  <tbody>
                    {shown.map((w) => (
                      <tr key={w.id}>
                        <td className="col-no">{w.no}</td>
                        {columns.map((c) => <td key={c.title} data-label={c.title} className={c.main ? 'col-name' : ''}>{c.main ? <span>{c.value(w)}{issues.has(w.id) && <small className="issue">{issues.get(w.id)}</small>}</span> : c.value(w)}</td>)}
                        <td className="col-action">
                          <button type="button" className="btn btn-icon" onClick={() => setEditing(w)} aria-label={`Ubah pemenang ${w.name}`} title="Ubah"><Pencil size={18} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="panel-foot">
              <span className="muted">Mau mengulang dari awal?</span>
              <button type="button" className="btn btn-quiet" onClick={reset}><Trash2 size={16} /> Hapus semua pemenang</button>
            </div>
          </section>
        </>
      )}

      {editing && (
        <WinnerDialog
          winner={winners.find((w) => w.id === editing.id) || editing}
          prizes={prizes}
          participants={participants}
          useBib={settings.useBib}
          onSave={save}
          onRemove={remove}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
};

export default Winners;
