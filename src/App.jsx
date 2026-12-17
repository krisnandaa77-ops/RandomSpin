import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { StoreProvider, useStore } from './context/StoreContext';
import LoginGate from './pages/admin/LoginGate';
import AdminLayout from './pages/admin/AdminLayout';
import Events from './pages/admin/Events';
import Dashboard from './pages/admin/Dashboard';
import Settings from './pages/admin/Settings';
import Design from './pages/admin/Design';
import Prizes from './pages/admin/Prizes';
import Participants from './pages/admin/Participants';
import Winners from './pages/admin/Winners';
import SpinScreen from './pages/spin/SpinScreen';
import SpinUnavailable from './pages/spin/SpinUnavailable';
import { CLOUD } from './cloud/config';
import { useIsTeam } from './cloud/session';
import CloudGate from './pages/cloud/CloudGate';
import JoinPage from './pages/cloud/JoinPage';
import Share from './pages/cloud/Share';
import Team from './pages/cloud/Team';

const Gate = CLOUD ? CloudGate : LoginGate;
const OpenGate = CLOUD ? CloudGate : React.Fragment; // the spin screen only needs signing in when there are accounts

// Pages about more than one event; an operator has only their own.
const TeamPages = () => (useIsTeam() ? <Outlet /> : <Navigate to="/admin/dashboard" replace />);

// Pages that work on one event. The key resets their forms when another event is opened.
const EventPages = () => {
  const { currentEvent } = useStore();
  const isTeam = useIsTeam();
  if (currentEvent) return <Outlet key={currentEvent.id} />;
  return isTeam ? <Navigate to="/admin/events" replace /> : <SpinUnavailable />;
};

const OpenedEventSpin = () => {
  const { currentEvent } = useStore();
  return currentEvent ? <SpinScreen key={currentEvent.id} /> : <SpinUnavailable />;
};

// The spin screen belongs to the event in its address, so opening another event in the admin
// panel never changes what the audience sees.
const SpinRoute = () => {
  const { eventId } = useParams();
  const spin = <StoreProvider eventId={eventId}><OpenedEventSpin /></StoreProvider>;
  return CLOUD ? <CloudGate eventId={eventId}>{spin}</CloudGate> : spin;
};

// Plain /spin (old bookmarks) goes to the event opened last.
const LatestSpin = () => {
  const { currentEvent } = useStore();
  return currentEvent ? <Navigate to={`/spin/${currentEvent.id}`} replace /> : <SpinUnavailable />;
};

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/admin" element={<Gate><AdminLayout /></Gate>}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route element={<TeamPages />}>
              <Route path="events" element={<Events />} />
              {CLOUD && <Route path="team" element={<Team />} />}
            </Route>
            <Route element={<EventPages />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="participants" element={<Participants />} />
              <Route path="prizes" element={<Prizes />} />
              <Route path="settings" element={<Settings />} />
              <Route path="design" element={<Design />} />
              <Route path="winners" element={<Winners />} />
              {CLOUD && <Route path="share" element={<Share />} />}
            </Route>
          </Route>

          <Route path="/spin" element={<OpenGate><LatestSpin /></OpenGate>} />
          <Route path="/spin/:eventId" element={<SpinRoute />} />

          {CLOUD && <Route path="/:slug" element={<JoinPage />} />}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
