import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight, MonitorPlay } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getTemplate } from '../../config/templates';
import { getTheme } from '../../config/stageThemes';
import { getEventStatus } from '../../utils/eventStatus';

const RECENT = 6;

const timeOf = (timestamp) => new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

const Dashboard = () => {
  const { currentEvent, participants, prizes, winners, settings } = useStore();
  const status = useMemo(
    () => getEventStatus({ participants, prizes, winners, settings }),
    [participants, prizes, winners, settings],
  );
  const { hasPeople, hasPrizes, enoughPeople, finished } = status;

  const peopleText = () => {
    if (!hasPeople) return 'Tempel daftar nama atau ambil dari file Excel.';
    if (hasPrizes && !enoughPeople) return `Masih butuh ${status.needed} pemenang, peserta yang bisa diundi ${status.available}.`;
    return `${participants.length} orang, ${status.present} hadir.`;
  };

  const steps = [
    { title: 'Isi peserta', text: peopleText(), to: '/admin/participants', action: 'Isi peserta', done: hasPeople && (enoughPeople || !hasPrizes) },
    {
      title: 'Isi hadiah',
      text: hasPrizes ? `${prizes.length} hadiah untuk ${status.slots} pemenang.` : 'Masukkan nama hadiah dan jumlah pemenangnya.',
      to: '/admin/prizes',
      action: 'Isi hadiah',
      done: hasPrizes,
    },
    {
      title: 'Cek tampilan',
      text: `Tema ${getTheme(settings.theme).label}, ${settings.screenMode === 'custom' ? `layar ${settings.screenWidth} × ${settings.screenHeight}` : 'ukuran mengikuti layar'}.`,
      to: '/admin/settings',
      done: true,
    },
    {
      title: finished ? 'Undian selesai' : 'Mulai undian',
      text: finished
        ? `${status.drawn} pemenang sudah tercatat.`
        : status.drawn > 0 ? `${status.drawn} dari ${status.slots} pemenang sudah diundi.` : 'Buka di layar yang menghadap penonton, lalu tekan F11.',
      spin: true,
      action: 'Buka layar undian',
      done: finished,
    },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <>
      <header className="page-head">
        <h1>{currentEvent.name}</h1>
        <p>Template {getTemplate(currentEvent.template).name}</p>
      </header>

      <ol className="steps">
        {steps.map((step, i) => (
          <li key={step.title} className={`step ${step.done ? 'is-done' : ''} ${i === current ? 'is-current' : ''}`}>
            <span className="step-mark">{step.done ? <Check size={18} aria-label="Selesai" /> : i + 1}</span>
            <div className="step-text">
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </div>
            {step.spin ? (
              <a href={`/spin/${currentEvent.id}`} target="_blank" rel="noopener noreferrer" className={`btn ${i === current ? 'btn-primary' : ''}`}>
                <MonitorPlay size={18} /> {step.action}
              </a>
            ) : (
              <Link to={step.to} className={`btn ${i === current ? 'btn-primary' : ''}`}>{i === current ? step.action : 'Ubah'}</Link>
            )}
          </li>
        ))}
      </ol>

      <div className="columns">
        <section>
          <h2>Urutan undian</h2>
          {status.rounds.length === 0 ? (
            <p className="muted">Hadiah yang Anda isi akan muncul di sini sesuai urutannya.</p>
          ) : (
            <ul className="plain-list">
              {status.rounds.map((round) => (
                <li key={round.id}>
                  <span className="list-main"><strong>{round.title}</strong><small>{round.session}</small></span>
                  <span className={round.done ? 'state-done' : 'muted'}>
                    {round.done ? 'Selesai' : round.drawn > 0 ? `${round.drawn} dari ${round.slots.length}` : `${round.slots.length} pemenang`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2>Pemenang terbaru</h2>
          {winners.length === 0 ? (
            <p className="muted">Belum ada yang diundi.</p>
          ) : (
            <>
              <ul className="plain-list">
                {winners.slice(-RECENT).reverse().map((w) => (
                  <li key={w.id}>
                    <span className="list-main"><strong>{w.name}</strong><small>{w.prizeName}</small></span>
                    <span className="muted">{timeOf(w.timestamp)}</span>
                  </li>
                ))}
              </ul>
              <Link to="/admin/winners" className="btn btn-link">Lihat semua {winners.length} pemenang <ArrowRight size={16} /></Link>
            </>
          )}
        </section>
      </div>
    </>
  );
};

export default Dashboard;
