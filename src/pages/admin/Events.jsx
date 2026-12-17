import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Copy, Trash2, Users } from 'lucide-react';
import DrawMeter from '../../components/DrawMeter';
import { getEventStatus } from '../../utils/eventStatus';
import { useStore, eventData, useEventData } from '../../context/StoreContext';
import { useToast } from '../../components/Toast';
import NameDialog from '../../components/NameDialog';
import { TEMPLATES, getTemplate } from '../../config/templates';
import { themeLook } from '../../config/looks';
import { STAGE_THEMES } from '../../config/stageThemes';
import LookGallery from './LookGallery';
import SampleStage from './SampleStage';
import { CLOUD } from '../../cloud/config';
import BackupBar from './BackupBar';

const SCREEN = { width: 1280, height: 800 };

const today = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

// One saved event: its spin screen as it looks now, and how far it is.
const EventCard = ({ event, opened, onOpen, onCopy, onRemove }) => {
  const data = useEventData(event.id);
  const status = useMemo(() => getEventStatus(data), [data]);
  const template = getTemplate(event.template);

  return (
    <li className={`event-row ${opened ? 'is-open' : ''}`}>
      <SampleStage still {...data} eligibleCount={status.available} count={template.sampleCount} screen={SCREEN} maxHeight={240} />
      <div className="event-body">
        <button type="button" className="event-open" onClick={onOpen}>{event.name}</button>
        <p className="event-meta">
          <span>{template.name}</span>
          {opened && <span className="tag">Sedang dibuka</span>}
        </p>
        <div className="event-progress">
          <span>{data.participants.length} peserta, {data.prizes.length} hadiah</span>
          {status.slots > 0 && <span>{status.finished ? 'Selesai' : `${status.drawn}/${status.slots} diundi`}</span>}
        </div>
        <DrawMeter rounds={status.rounds} drawn={status.drawn} slots={status.slots} />
        <div className="event-actions">
          <button type="button" className="btn btn-quiet" onClick={onCopy}><Copy size={16} /> Salin</button>
          <button type="button" className="btn btn-icon" onClick={onRemove} aria-label={`Hapus ${event.name}`} title="Hapus acara"><Trash2 size={18} /></button>
        </div>
      </div>
    </li>
  );
};

const Events = () => {
  const { events, currentEvent, looks, selectEvent, createEvent, duplicateEvent, deleteEvent } = useStore();
  const { toast, confirm } = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null); // { template } | { copyOf }
  const [lookId, setLookId] = useState(''); // theme id or id of a saved look

  const open = (id) => {
    selectEvent(id);
    navigate('/admin/dashboard');
  };

  const submit = (name) => {
    if (dialog.template) {
      createEvent(dialog.template.id, name, STAGE_THEMES[lookId] ? themeLook(lookId) : looks.find((l) => l.id === lookId).look);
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
            {[...events].reverse().map((event) => (
              <EventCard
                key={event.id}
                event={event}
                opened={event.id === currentEvent?.id}
                onOpen={() => open(event.id)}
                onCopy={() => setDialog({ copyOf: event })}
                onRemove={() => remove(event)}
              />
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <header className="page-head">
          {events.length > 0 ? <h2>Buat acara baru</h2> : <h1>Pilih jenis undian</h1>}
          <p>Pilih jenis undiannya dulu. Template layarnya dipilih setelah ini, dan semuanya masih bisa diubah nanti.</p>
        </header>
        <div className={`template-grid ${events.length > 0 ? 'is-compact' : ''}`}>
          {TEMPLATES.map((template) => (
            <div key={template.id} className="template">
              <SampleStage still settings={template.settings} count={template.sampleCount} screen={SCREEN} />
              <div className="template-text">
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <p className="template-data">Data: {template.data}</p>
                <button type="button" className="btn template-go" onClick={() => { setLookId(template.settings.theme); setDialog({ template }); }} aria-label={`Pakai template ${template.name}`}>
                  Pakai template ini <ArrowRight size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {CLOUD && (
        <section className="panel backup">
          <div>
            <h2>Akun tim</h2>
            <p className="muted">Orang yang boleh membuat acara. Operator tidak butuh akun, cukup link dan PIN acaranya.</p>
          </div>
          <Link to="/admin/team" className="btn"><Users size={16} /> Kelola akun</Link>
        </section>
      )}
      <BackupBar />

      {dialog && (
        <NameDialog
          title={dialog.template ? `Acara ${dialog.template.name}` : `Salin "${dialog.copyOf.name}"`}
          initial={dialog.template ? `${dialog.template.name} ${today()}` : `${getTemplate(dialog.copyOf.template).name} ${today()}`}
          label="Nama acara"
          hint="Hanya tampil di panel admin. Judul di layar undian diatur terpisah."
          action={dialog.template ? 'Buat acara' : 'Salin acara'}
          wide={Boolean(dialog.template)}
          onSubmit={submit}
          onClose={() => setDialog(null)}
        >
          {dialog.template && (
            <div className="field">
              <span className="field-label">Template layar undian</span>
              <LookGallery settings={dialog.template.settings} looks={looks} selected={lookId} onPick={setLookId} />
            </div>
          )}
        </NameDialog>
      )}
    </>
  );
};

export default Events;
