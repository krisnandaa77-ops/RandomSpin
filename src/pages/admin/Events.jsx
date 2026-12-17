import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Copy, Trash2 } from 'lucide-react';
import { useStore, eventData } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import Modal from '../../components/Modal';
import { Field } from '../../components/controls';
import { TEMPLATES, getTemplate } from '../../config/templates';
import SampleStage from './SampleStage';

const SCREEN = { width: 1280, height: 800 };
const MAX_NAME = 60;

const NameDialog = ({ title, initial, action, onSubmit, onClose }) => {
  const [name, setName] = useState(initial);
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSubmit(name.trim()); }}>
        <Field label="Nama acara" hint="Hanya tampil di panel admin. Judul di layar undian diatur terpisah.">
          {(props) => <input {...props} type="text" value={name} maxLength={MAX_NAME} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>{action}</button>
        </div>
      </form>
    </Modal>
  );
};

const today = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const Events = () => {
  const { events, currentEvent, selectEvent, createEvent, duplicateEvent, deleteEvent } = useStore();
  const { toast, confirm } = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null); // { template } | { copyOf }

  const open = (id) => {
    selectEvent(id);
    navigate('/admin/dashboard');
  };

  const submit = (name) => {
    if (dialog.template) {
      createEvent(dialog.template.id, name);
      navigate('/admin/dashboard');
      return;
    }
    duplicateEvent(dialog.copyOf, name);
    toast.success('Hadiah dan pengaturan ikut disalin. Daftar peserta dan pemenang dimulai kosong.', { title: `"${name}" dibuat` });
    setDialog(null);
  };

  const remove = async (event) => {
    const people = eventData(event.id, 'participants').length;
    const won = eventData(event.id, 'winners').length;
    const yes = await confirm({
      title: `Hapus "${event.name}"?`,
      message: `${people} peserta, ${won} pemenang, hadiah, dan pengaturan acara ini ikut terhapus dan tidak bisa dikembalikan.`,
      type: 'danger',
      confirmText: 'Hapus acara',
    });
    if (yes) {
      deleteEvent(event.id);
      toast.success(`"${event.name}" dihapus`);
    }
  };

  return (
    <>
      {events.length > 0 && (
        <section className="section">
          <header className="page-head">
            <h1>Acara</h1>
            <p>Peserta, hadiah, dan pemenang tiap acara tersimpan terpisah.</p>
          </header>
          <ul className="event-list">
            {[...events].reverse().map((event) => {
              const people = eventData(event.id, 'participants').length;
              const prizes = eventData(event.id, 'prizes').length;
              const won = eventData(event.id, 'winners').length;
              return (
                <li key={event.id} className="event-row">
                  <button type="button" className="event-open" onClick={() => open(event.id)}>
                    <span className="event-title">
                      <strong>{event.name}</strong>
                      {event.id === currentEvent?.id && <span className="tag">Sedang dibuka</span>}
                    </span>
                    <span className="event-meta">
                      {getTemplate(event.template).name} · {people} peserta · {prizes} hadiah · {won} pemenang
                    </span>
                  </button>
                  <div className="row-actions">
                    <button type="button" className="btn" onClick={() => setDialog({ copyOf: event })}><Copy size={16} /> Salin</button>
                    <button type="button" className="btn btn-icon" onClick={() => remove(event)} aria-label={`Hapus ${event.name}`} title="Hapus acara"><Trash2 size={18} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="section">
        <header className="page-head">
          {events.length > 0 ? <h2>Buat acara baru</h2> : <h1>Pilih jenis undian</h1>}
          <p>Pilih tampilan yang paling mendekati. Semua pengaturannya masih bisa diubah nanti.</p>
        </header>
        <div className="template-grid">
          {TEMPLATES.map((template) => (
            <div key={template.id} className="template">
              <SampleStage settings={template.settings} count={template.sampleCount} screen={SCREEN} />
              <div className="template-text">
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <p className="template-data">Data peserta: {template.data}</p>
                <button type="button" className="btn template-go" onClick={() => setDialog({ template })} aria-label={`Pakai template ${template.name}`}>
                  Pakai template ini <ArrowRight size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {dialog && (
        <NameDialog
          title={dialog.template ? `Acara ${dialog.template.name}` : `Salin "${dialog.copyOf.name}"`}
          initial={dialog.template ? `${dialog.template.name} ${today()}` : `${getTemplate(dialog.copyOf.template).name} ${today()}`}
          action={dialog.template ? 'Buat acara' : 'Salin acara'}
          onSubmit={submit}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
};

export default Events;
