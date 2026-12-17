import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Link2, Link2Off, MessageSquareText, Pencil, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import { api, messageFor } from '../../cloud/api';
import { useIsTeam } from '../../cloud/session';
import { Field } from '../../components/controls';
import Modal from '../../components/Modal';

const REFRESH_MS = 4000;
const PIN_LENGTH = 6;
const HOST = window.location.host;

const randomPin = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10 ** PIN_LENGTH).padStart(PIN_LENGTH, '0');

const cleanSlug = (text) => text.normalize('NFKD').toLowerCase().replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40);
const suggestSlug = (name) => cleanSlug(name).replace(/^-+|-+$/g, '').padEnd(3, '0');

const dayOf = (at) => new Date(at * 1000).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
const timeOf = (at) => new Date(at * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

const CopyButton = ({ text, icon: Icon, label, primary }) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () => navigator.clipboard.writeText(text).then(
    () => setCopied(true),
    () => toast.error('Browser tidak mengizinkan. Blok tulisannya, lalu salin dengan Ctrl+C.'),
  );
  return (
    <button type="button" className={`btn ${primary ? 'btn-primary' : ''}`} onClick={copy}>
      {copied ? <Check size={16} /> : <Icon size={16} />} <span aria-live="polite">{copied ? 'Tersalin' : label}</span>
    </button>
  );
};

const ShareDialog = ({ share, suggestion, onSave, onClose }) => {
  const [slug, setSlug] = useState(share.slug || suggestion);
  const [pin, setPin] = useState(share.pin || randomPin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave({ slug, pin, shared: true });
      onClose();
    } catch (failure) {
      setError(messageFor(failure));
      setBusy(false);
    }
  };

  return (
    <Modal title={share.shared ? 'Ubah link atau PIN' : 'Aktifkan link'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Alamat link" hint="Huruf kecil, angka, dan tanda hubung." error={error}>
          {(props) => (
            <div className="input-prefix">
              <span>{HOST}/</span>
              <input {...props} type="text" autoFocus spellCheck={false} autoCapitalize="none" value={slug} onChange={(e) => { setSlug(cleanSlug(e.target.value)); setError(''); }} />
            </div>
          )}
        </Field>
        <Field label="PIN 6 angka" hint={share.shared ? 'Kalau PIN diganti, operator yang sedang masuk harus memasukkan PIN baru.' : 'Operator butuh link dan PIN ini.'}>
          {(props) => (
            <div className="input-action">
              <input {...props} type="text" inputMode="numeric" className="input-pin" maxLength={PIN_LENGTH} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
              <button type="button" className="btn" onClick={() => setPin(randomPin())}><RefreshCw size={16} /> Acak</button>
            </div>
          )}
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy || slug.length < 3 || pin.length !== PIN_LENGTH}>{share.shared ? 'Simpan' : 'Aktifkan link'}</button>
        </div>
      </form>
    </Modal>
  );
};

const History = ({ entries }) => {
  const days = [];
  for (const entry of entries) {
    const day = dayOf(entry.at);
    if (days.at(-1)?.day !== day) days.push({ day, entries: [] });
    days.at(-1).entries.push(entry);
  }
  return days.map(({ day, entries: list }) => (
    <section key={day} className="history-day">
      <h3>{day}</h3>
      <ol className="history">
        {list.map((entry) => (
          <li key={entry.id}>
            <time>{timeOf(entry.at)}</time>
            <span><strong>{entry.actor}</strong> {entry.note}</span>
          </li>
        ))}
      </ol>
    </section>
  ));
};

// Hands an event to an operator, and shows who is working on it and what they changed.
const Share = () => {
  const { currentEvent } = useStore();
  const { toast, confirm } = useToast();
  const isTeam = useIsTeam();
  const [data, setData] = useState(null); // { share, online, history }
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => api('GET', `activity?event=${currentEvent.id}`).then(
    (next) => { setData(next); setFailed(false); },
    () => setFailed(true),
  ), [currentEvent.id]);
  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const save = async (patch) => {
    await api('POST', 'share', { event: currentEvent.id, slug: data.share.slug, pin: data.share.pin, ...patch });
    await load();
  };

  const turnOff = async () => {
    const yes = await confirm({
      title: 'Matikan link?',
      message: 'Operator yang sedang masuk langsung keluar dari acara ini. Data acara tidak berubah, dan link bisa diaktifkan lagi kapan saja.',
      type: 'danger',
      confirmText: 'Matikan link',
    });
    if (!yes) return;
    try {
      await save({ shared: false });
    } catch (error) {
      toast.error(messageFor(error));
    }
  };

  const share = data?.share;
  const url = share?.slug ? `${window.location.origin}/${share.slug}` : '';
  const invitation = `Undian ${currentEvent.name}\n${url}\nPIN: ${share?.pin}\n\nBuka link di laptop yang tersambung ke layar, isi nama dan PIN, lalu klik "Buka layar undian".`;

  return (
    <>
      <header className="page-head">
        <h1>Bagikan</h1>
        <p>Operator membuka link ini dari laptop mana pun. Peserta, hadiah, dan tampilannya sudah siap, tinggal mengundi.</p>
      </header>

      {!data && <p className="muted">{failed ? 'Belum bisa mengambil data. Mencoba lagi.' : 'Mengambil data'}</p>}

      {share && (
        <section className="panel section">
          {share.shared ? (
            <>
              <div className="share">
                <div>
                  <span className="field-label">Link acara</span>
                  <a className="share-link" href={url} target="_blank" rel="noopener noreferrer">{HOST}/<wbr />{share.slug}</a>
                </div>
                {share.pin && (
                  <div>
                    <span className="field-label">PIN</span>
                    <strong className="share-pin">{share.pin}</strong>
                  </div>
                )}
              </div>
              <div className="share-actions">
                {share.pin && <CopyButton primary icon={MessageSquareText} label="Salin pesan untuk operator" text={invitation} />}
                <CopyButton icon={Copy} label="Salin link" text={url} />
              </div>
              {isTeam && (
                <div className="panel-foot">
                  <span className="muted">Operator bisa mengubah peserta, hadiah, dan tampilan acara ini.</span>
                  <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}><Pencil size={16} /> Ubah</button>
                  <button type="button" className="btn btn-quiet" onClick={turnOff}><Link2Off size={16} /> Matikan link</button>
                </div>
              )}
            </>
          ) : (
            <div className="share-off">
              <h2>Link belum aktif</h2>
              <p className="muted">Pilih sendiri alamatnya, misalnya {HOST}/{suggestSlug(currentEvent.name)}. Hanya yang tahu PIN yang bisa masuk.</p>
              {isTeam && <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}><Link2 size={18} /> Aktifkan link</button>}
            </div>
          )}
        </section>
      )}

      {data && (
        <div className="split">
          <section className="panel split-side">
            <h2 className="panel-head">Sedang membuka acara ini</h2>
            {data.online.length === 0 ? <p className="panel-empty">Belum ada.</p> : (
              <ul className="plain-list">
                {data.online.map((person) => (
                  <li key={person.name}>
                    <span className="online-dot" aria-hidden="true" />
                    <span className="list-main"><strong>{person.name}</strong></span>
                    <span className="muted">{Number(person.team) ? 'Tim' : 'Operator'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel">
            <h2 className="panel-head">Riwayat perubahan</h2>
            {data.history.length === 0 ? <p className="panel-empty">Setiap perubahan dicatat di sini, lengkap dengan nama dan jamnya.</p> : <History entries={data.history} />}
          </section>
        </div>
      )}

      {editing && <ShareDialog share={share} suggestion={suggestSlug(currentEvent.name)} onSave={save} onClose={() => setEditing(false)} />}
    </>
  );
};

export default Share;
