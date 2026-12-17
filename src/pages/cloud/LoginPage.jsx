import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, messageFor } from '../../cloud/api';
import { Field, PasswordInput } from '../../components/controls';
import Standalone from './Standalone';

// Signing in for the team. Opened with ?kunci=... on a new installation, it makes the first account.
const LoginPage = ({ fresh, notice }) => {
  const [params] = useSearchParams();
  const key = fresh ? params.get('kunci') : null;
  const keyUsed = !fresh && params.has('kunci');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const set = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setError('');
  };

  const submit = async () => {
    setBusy(true);
    try {
      await api('POST', key ? 'first' : 'login', { ...form, key });
      window.location.replace(key ? '/admin/events' : window.location.href);
    } catch (failure) {
      setError(messageFor(failure));
      setBusy(false);
    }
  };

  const ready = form.email.trim() && form.password && (!key || form.name.trim());

  return (
    <Standalone
      title={key ? 'Buat akun pertama' : 'Masuk'}
      text={notice || (key ? 'Akun ini mengelola semua acara dan akun tim lainnya.' : keyUsed
        ? 'Akun pertama sudah dibuat, jadi link ini tidak berlaku lagi. Masuk dengan akun itu. Email lain didaftarkan dulu di menu Akun tim.'
        : 'Untuk tim Cellular World. Belum punya akun? Minta admin menambahkannya di menu Akun tim. Operator masuk lewat link acara.')}
      error={error}
      onSubmit={submit}
    >
      <div className="login-fields">
        {key && (
          <Field label="Nama">
            {(props) => <input {...props} type="text" autoComplete="name" autoFocus maxLength={60} value={form.name} onChange={set('name')} />}
          </Field>
        )}
        <Field label="Email">
          {(props) => <input {...props} type="email" autoComplete="username" autoFocus={!key} value={form.email} onChange={set('email')} />}
        </Field>
        <Field label="Kata sandi" hint={key ? 'Minimal 8 karakter. Jangan pakai kata sandi yang sama dengan akun lain.' : ''}>
          {(props) => <PasswordInput {...props} autoComplete={key ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />}
        </Field>
        <button type="submit" className="btn btn-primary btn-lg" disabled={!ready || busy}>{busy ? 'Memeriksa' : key ? 'Buat akun' : 'Masuk'}</button>
      </div>
    </Standalone>
  );
};

export default LoginPage;
