import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, messageFor } from '../../cloud/api';
import { ACTIVE_KEY } from '../../context/storage';
import { Field } from '../../components/controls';
import Standalone from './Standalone';

const PIN_LENGTH = 6;

const enter = (eventId) => {
  window.localStorage.setItem(ACTIVE_KEY, eventId);
  window.location.replace('/admin/dashboard');
};

// What an operator sees when opening the link of an event, for example /merdeka-run.
const JoinPage = () => {
  const { slug } = useParams();
  const [event, setEvent] = useState(null); // { name }
  const [problem, setProblem] = useState(''); // 'gone' | 'offline'
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('GET', `link/${encodeURIComponent(slug.toLowerCase())}`).then(
      (found) => { if (found.eventId) enter(found.eventId); else setEvent(found); },
      (failure) => setProblem(failure.offline ? 'offline' : 'gone'),
    );
  }, [slug]);

  const submit = async () => {
    setBusy(true);
    try {
      const { eventId } = await api('POST', 'join', { slug: slug.toLowerCase(), pin, name });
      enter(eventId);
    } catch (failure) {
      setError(messageFor(failure));
      if (failure.reason === 'bad-pin') setPin('');
      setBusy(false);
    }
  };

  if (problem === 'gone') return <Standalone title="Link tidak aktif" text="Alamatnya salah ketik, atau panitia sudah mematikan link ini. Minta link terbaru ke panitia." />;
  if (problem === 'offline') {
    return (
      <Standalone title="Tidak ada koneksi" text="Periksa internet di laptop ini, lalu coba lagi.">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => window.location.reload()}>Coba lagi</button>
      </Standalone>
    );
  }
  if (!event) return <Standalone title="Membuka acara" />;

  return (
    <Standalone title={event.name} text="Masuk sebagai operator untuk mengundi dan mengubah data acara ini." error={error} onSubmit={submit}>
      <div className="login-fields">
        <Field label="Nama Anda" hint="Dicatat di riwayat perubahan acara.">
          {(props) => <input {...props} type="text" autoComplete="name" autoFocus maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} />}
        </Field>
        <Field label="PIN acara">
          {(props) => (
            <input
              {...props}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="input-pin"
              maxLength={PIN_LENGTH}
              value={pin}
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError(''); }}
            />
          )}
        </Field>
        <button type="submit" className="btn btn-primary btn-lg" disabled={!name.trim() || pin.length !== PIN_LENGTH || busy}>{busy ? 'Memeriksa' : 'Masuk ke acara'}</button>
      </div>
    </Standalone>
  );
};

export default JoinPage;
