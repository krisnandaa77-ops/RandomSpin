import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronRight, MonitorPlay, Share2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getTemplate } from '../../config/templates';
import { getTheme } from '../../config/stageThemes';
import { getEventStatus } from '../../utils/eventStatus';
import { CLOUD } from '../../cloud/config';
import DrawMeter from '../../components/DrawMeter';
import SampleStage from './SampleStage';

const RECENT = 6;
const SCREEN = { width: 1280, height: 720 };

const timeOf = (timestamp) => new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

// The one thing to do now.
const getFocus = (status) => {
  const { nextRound } = status;
  if (!status.hasPeople) {
    return { state: 'Persiapan', title: 'Mulai dari daftar peserta', text: 'Tempel nama dari WhatsApp, atau ambil dari file Excel.', to: '/admin/participants', action: 'Isi peserta' };
  }
  if (!status.hasPrizes) {
    return { state: 'Persiapan', title: 'Sekarang isi hadiahnya', text: 'Tulis nama hadiah dan jumlah pemenangnya.', to: '/admin/prizes', action: 'Isi hadiah' };
  }
  if (status.finished) {
    return { state: 'Selesai', done: true, title: 'Semua hadiah sudah diundi', text: 'Unduh atau cetak daftar pemenangnya sebelum menutup acara.', to: '/admin/winners', action: 'Lihat pemenang' };
  }
  if (!status.enoughPeople) {
    return { state: 'Persiapan', title: 'Peserta masih kurang', text: `Masih ada ${status.needed} pemenang yang harus diundi, pesertanya tinggal ${status.available}.`, to: '/admin/participants', action: 'Tambah peserta' };
  }
  const left = nextRound.slots.length - nextRound.drawn;
  return {
    state: status.drawn > 0 ? 'Sedang berjalan' : 'Siap diundi',
    done: true,
    title: nextRound.title,
    text: `${nextRound.session}, ${left} pemenang${left > 1 ? ' keluar sekaligus' : ''}. Buka di layar penonton, lalu tekan F11.`,
    spin: true,
  };
};

const Dashboard = () => {
  const { currentEvent, participants, prizes, winners, settings } = useStore();
  const status = useMemo(
    () => getEventStatus({ participants, prizes, winners, settings }),
    [participants, prizes, winners, settings],
  );
  const focus = getFocus(status);
  const absent = participants.length - status.present;

  const steps = [
    {
      title: 'Peserta',
      to: '/admin/participants',
      value: participants.length,
      text: status.hasPeople ? `${status.present} hadir${absent ? `, ${absent} absen` : ''}` : 'Belum diisi',
      done: status.peopleDone,
    },
    {
      title: 'Hadiah',
      to: '/admin/prizes',
      value: prizes.length,
      text: status.hasPrizes ? `untuk ${status.slots} pemenang` : 'Belum diisi',
      done: status.hasPrizes,
    },
    {
      title: 'Aturan',
      to: '/admin/settings',
      value: settings.drawMode === 'session' ? 'Per sesi' : 'Per hadiah',
      text: `Sekali putar ${settings.spinDuration} detik`,
      done: status.ready,
    },
    {
      title: 'Tampilan',
      to: '/admin/design',
      value: getTheme(settings.theme).label,
      text: settings.screenMode === 'custom' ? `Layar ${settings.screenWidth} × ${settings.screenHeight}` : 'Ukuran mengikuti layar',
      done: status.ready,
    },
  ];

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>{currentEvent.name}</h1>
          <p>Template {getTemplate(currentEvent.template).name}</p>
        </div>
        {CLOUD && <Link to="/admin/share" className="btn"><Share2 size={16} /> Bagikan ke operator</Link>}
      </header>

      <section className="deck" aria-label="Status undian">
        <figure className="deck-screen">
          <SampleStage settings={settings} prizes={prizes} participants={participants} winners={winners} eligibleCount={status.available} count={getTemplate(currentEvent.template).sampleCount} screen={SCREEN} maxHeight={400} />
          <figcaption>{status.hasPrizes ? 'Yang terlihat saat layar undian dibuka' : 'Contoh tampilan layar undian'}</figcaption>
        </figure>

        <div className="deck-info">
          <span className={`deck-state ${focus.done ? 'is-ok' : ''}`}>{focus.state}</span>
          <h2>{focus.title}</h2>
          <p>{focus.text}</p>
          {status.hasPrizes && (
            <div className="deck-progress">
              <p><strong>{status.drawn}</strong> dari {status.slots} pemenang sudah diundi</p>
              <DrawMeter rounds={status.rounds} drawn={status.drawn} slots={status.slots} />
            </div>
          )}
          {focus.spin ? (
            <a href={`/spin/${currentEvent.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg"><MonitorPlay size={20} /> Buka layar undian</a>
          ) : (
            <Link to={focus.to} className="btn btn-primary btn-lg">{focus.action} <ArrowRight size={18} /></Link>
          )}
        </div>
      </section>

      <ol className="flow" aria-label="Persiapan acara">
        {steps.map((step, i) => (
          <li key={step.title}>
            <Link to={step.to} className={`flow-step ${step.done ? 'is-done' : ''}`}>
              <span className="flow-mark" aria-hidden="true">{step.done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
              <span className="flow-text">
                <span className="flow-title">{step.title}</span>
                <strong>{step.value}</strong>
                <small>{step.text}</small>
              </span>
              <ChevronRight size={20} className="flow-arrow" />
            </Link>
          </li>
        ))}
      </ol>

      {status.hasPrizes && (
        <div className="columns">
          <section className="panel">
            <h2 className="panel-head">Urutan undian</h2>
            <ol className="timeline">
              {status.rounds.map((round, i) => (
                <li key={round.id} className={round.done ? 'is-done' : round === status.nextRound ? 'is-next' : ''}>
                  <span className="timeline-mark" aria-hidden="true">{round.done ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
                  <span className="list-main"><strong>{round.title}</strong><small>{round.session}</small></span>
                  <span className={round.done ? 'state-done' : 'muted'}>
                    {round.done ? 'Selesai' : round.drawn > 0 ? `${round.drawn} dari ${round.slots.length}` : `${round.slots.length} pemenang`}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Pemenang terbaru</h2>
              {winners.length > 0 && <Link to="/admin/winners" className="btn btn-link">Lihat semua</Link>}
            </div>
            {winners.length === 0 ? (
              <p className="panel-empty">Nama pemenang muncul di sini begitu undian selesai.</p>
            ) : (
              <ul className="plain-list">
                {winners.slice(-RECENT).reverse().map((w) => (
                  <li key={w.id}>
                    <span className="list-main"><strong>{w.name}</strong><small>{w.prizeName}</small></span>
                    <span className="muted">{timeOf(w.timestamp)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
};

export default Dashboard;
