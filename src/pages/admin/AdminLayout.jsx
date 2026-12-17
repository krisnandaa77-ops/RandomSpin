import React, { useMemo } from 'react';
import { Outlet, NavLink, Link } from 'react-router-dom';
import { Settings, Gift, Users, Trophy, MonitorPlay, ListChecks, ChevronsUpDown, LogOut } from 'lucide-react';
import PageTransition from '../../components/PageTransition';
import { useStore } from '../../context/StoreContext';
import { getTemplate } from '../../config/templates';
import { getEventStatus } from '../../utils/eventStatus';
import logo from '../../assets/logo-cw-dark.png';
import { clearAuth } from './LoginGate';

const logout = () => {
  clearAuth();
  window.location.reload();
};

const AdminLayout = () => {
  const { currentEvent, participants, prizes, winners, settings } = useStore();
  const status = useMemo(
    () => getEventStatus({ participants, prizes, winners, settings }),
    [participants, prizes, winners, settings],
  );

  const links = [
    { to: '/admin/dashboard', icon: ListChecks, label: 'Ringkasan' },
    { to: '/admin/participants', icon: Users, label: 'Peserta', count: participants.length, missing: !status.hasPeople },
    { to: '/admin/prizes', icon: Gift, label: 'Hadiah', count: prizes.length, missing: !status.hasPrizes },
    { to: '/admin/settings', icon: Settings, label: 'Pengaturan' },
    { to: '/admin/winners', icon: Trophy, label: 'Pemenang', count: winners.length },
  ];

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
              {links.map(({ to, icon: Icon, label, count, missing }) => (
                <NavLink key={to} to={to} className="rail-link">
                  <Icon size={20} />
                  <span className="rail-label">{label}</span>
                  {missing ? <span className="rail-missing">Kosong</span> : count > 0 && <span className="rail-count">{count}</span>}
                </NavLink>
              ))}
            </nav>

            <a href={`/spin/${currentEvent.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary rail-open">
              <MonitorPlay size={18} /> <span>Buka layar undian</span>
            </a>
          </>
        )}

        <button type="button" className="btn btn-link rail-logout" onClick={logout}><LogOut size={16} /> <span>Keluar</span></button>
      </aside>

      <main className="content">
        <PageTransition><Outlet /></PageTransition>
      </main>
    </div>
  );
};

export default AdminLayout;
