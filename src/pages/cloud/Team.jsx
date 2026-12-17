import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Trash2, UserPlus } from 'lucide-react';
import { api, messageFor } from '../../cloud/api';
import { useSession } from '../../cloud/session';
import { useToast } from '../../components/Toast';
import { Field, PasswordInput } from '../../components/controls';
import Modal from '../../components/Modal';

const AccountDialog = ({ title, text, fields, action, onSubmit, onClose }) => {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit(form);
    } catch (failure) {
      setError(messageFor(failure));
      setBusy(false);
    }
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        {text && <p className="muted">{text}</p>}
        {fields.map(({ name, ...field }, i) => {
          const Input = field.type === 'password' ? PasswordInput : 'input';
          return (
            <Field key={name} label={field.label} hint={field.hint}>
              {(props) => (
                <Input {...props} type={field.type} autoComplete={field.autoComplete || 'off'} autoFocus={i === 0} maxLength={190} value={form[name] || ''} onChange={(e) => { setForm((prev) => ({ ...prev, [name]: e.target.value })); setError(''); }} />
              )}
            </Field>
          );
        })}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy || fields.some(({ name }) => !form[name]?.trim())}>{action}</button>
        </div>
      </form>
    </Modal>
  );
};

const NEW_PASSWORD = { name: 'password', label: 'Kata sandi baru', type: 'password', autoComplete: 'new-password', hint: 'Minimal 8 karakter.' };

// Accounts of the team. Operators don't need one, they use the link of an event.
const Team = () => {
  const session = useSession();
  const { toast, confirm } = useToast();
  const [users, setUsers] = useState(null);
  const [dialog, setDialog] = useState(null); // 'add' | a user whose password changes

  const load = useCallback(() => api('GET', 'team').then(
    (data) => setUsers(data.users),
    (error) => toast.error(messageFor(error)),
  ), [toast]);
  useEffect(() => { load(); }, [load]);

  const add = async (form) => {
    await api('POST', 'team/add', form);
    setDialog(null);
    toast.success('Beri tahu email dan kata sandinya, lalu minta kata sandinya diganti setelah masuk.', { title: `Akun ${form.name} dibuat` });
    load();
  };

  const changePassword = async (form) => {
    await api('POST', 'team/password', { id: dialog.id, ...form });
    setDialog(null);
    toast.success('Kata sandi diganti');
  };

  const remove = async (user) => {
    const yes = await confirm({
      title: `Hapus akun ${user.name}?`,
      message: 'Orang ini langsung keluar dan tidak bisa masuk lagi. Acara yang dibuatnya tetap ada.',
      type: 'danger',
      confirmText: 'Hapus akun',
    });
    if (!yes) return;
    try {
      await api('POST', 'team/remove', { id: user.id });
      load();
    } catch (error) {
      toast.error(messageFor(error));
    }
  };

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Akun tim</h1>
          <p>Akun tim bisa membuat dan membuka semua acara. Operator cukup memakai link acara, tanpa akun.</p>
        </div>
        <div className="row-actions">
          <Link to="/admin/events" className="btn"><ArrowLeft size={16} /> Daftar acara</Link>
          {session.owner && <button type="button" className="btn btn-primary" onClick={() => setDialog('add')}><UserPlus size={18} /> Tambah akun</button>}
        </div>
      </header>

      {users && (
        <section className="panel">
          <ul className="plain-list team-list">
            {users.map((user) => {
              const own = user.id === session.id;
              return (
                <li key={user.id}>
                  <span className="list-main"><strong>{user.name}{own && ' (Anda)'}</strong><small>{user.email}{Number(user.owner) ? ', pengelola' : ''}</small></span>
                  <span className="row-actions">
                    {(own || session.owner) && <button type="button" className="btn btn-quiet" onClick={() => setDialog(user)}><KeyRound size={16} /> Ganti kata sandi</button>}
                    {!own && session.owner && <button type="button" className="btn btn-icon" onClick={() => remove(user)} aria-label={`Hapus akun ${user.name}`} title="Hapus akun"><Trash2 size={18} /></button>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {dialog === 'add' && (
        <AccountDialog
          title="Tambah akun tim"
          fields={[
            { name: 'name', label: 'Nama', type: 'text' },
            { name: 'email', label: 'Email', type: 'email' },
            { ...NEW_PASSWORD, label: 'Kata sandi sementara' },
          ]}
          action="Buat akun"
          onSubmit={add}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.id && (
        <AccountDialog
          title={`Ganti kata sandi ${dialog.name}`}
          fields={dialog.id === session.id
            ? [{ name: 'current', label: 'Kata sandi sekarang', type: 'password', autoComplete: 'current-password' }, NEW_PASSWORD]
            : [NEW_PASSWORD]}
          action="Simpan"
          onSubmit={changePassword}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
};

export default Team;
