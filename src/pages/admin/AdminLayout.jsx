import React, { useMemo } from 'react';
import { Outlet, NavLink, Link } from 'react-router-dom';
import { SlidersHorizontal, Palette, Gift, Users, Trophy, MonitorPlay, LayoutDashboard, ChevronsUpDown, LogOut, Check } from 'lucide-react';
import PageTransition from '../../components/PageTransition';
import { useStore } from '../../context/StoreContext';
import { getTemplate } from '../../config/templates';
import { getEventStatus } from '../../utils/eventStatus';
import logo from '../../assets/logo-cw-light.png';
import { clearAuth } from './LoginGate';

const logout = () => {
  clearAuth();
  window.location.reload();
};

const RailLink = ({ to, icon: Icon, label, count, missing, step, done }) => (
  <NavLink to={to} className={`rail-link ${step ? 'is-step' : ''} ${done ? 'is-done' : ''}`}>
    {step && <span className="rail-mark" aria-hidden="true">{done ? <Check size={14} strokeWidth={3} /> : step}</span>}
    <Icon size={20} className="rail-icon" />
    <span className="rail-label">{label}</span>
    {missing ? <span className="rail-missing">Kosong</span> : count > 0 && <span className="rail-count">{count}</span>}
  </NavLink>
);

const AdminLayout = () => {
  const { currentEvent, participants, prizes, winners, settings } = useStore();
  const status = useMemo(
    () => getEventStatus({ participants, prizes, winners, settings }),
    [participants, prizes, winners, settings],
  );

  return (
    <div className={`admin ${currentEvent ? '' : 'no-event'}`}>
      <aside className="rail">
        <Link to="/admin/events" className="rail-brand"><img src={logo} alt="Cellular World" /></Link>

        {currentEvent && (
          <>
            <Link to="/admin/events" className="event-switch" title="Ganti acara">
              <span>
                <strong>{currentEvent.name}</strong>
                <small>{getTemplate(currentEvent.template).name}</small>
              </span>
              <ChevronsUpDown size={16} />
            </Link>

            <nav className="rail-nav" aria-label="Menu acara">
              <RailLink to="/admin/dashboard" icon={LayoutDashboard} label="Ringkasan" />
              <span className="rail-group">Persiapan</span>
              <RailLink to="/admin/participants" icon={Users} label="Peserta" count={participants.length} missing={!status.hasPeople} step={1} done={status.peopleDone} />
              <RailLink to="/admin/prizes" icon={Gift} label="Hadiah" count={prizes.length} missing={!status.hasPrizes} step={2} done={status.hasPrizes} />
              <RailLink to="/admin/settings" icon={SlidersHorizontal} label="Aturan" step={3} done={status.ready} />
              <RailLink to="/admin/design" icon={Palette} label="Tampilan" step={4} done={status.ready} />
              <span className="rail-group">Hasil</span>
              <RailLink to="/admin/winners" icon={Trophy} label="Pemenang" count={winners.length} />
            </nav>

            <a href={`/spin/${currentEvent.id}`} target="_blank" rel="noopener noreferrer" className="btn rail-open">
              <MonitorPlay size={18} /> <span>Buka layar undian</span>
            </a>
          </>
        )}

        <button type="button" className="btn rail-logout" onClick={logout}><LogOut size={16} /> <span>Keluar</span></button>
      </aside>

      <main className="content">
        <PageTransition><Outlet /></PageTransition>
      </main>
    </div>
  );
};

export default AdminLayout;
