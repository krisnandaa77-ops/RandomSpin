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

// Pages that work on one event. The key resets their forms when another event is opened.
const EventPages = () => {
  const { currentEvent } = useStore();
  return currentEvent ? <Outlet key={currentEvent.id} /> : <Navigate to="/admin/events" replace />;
};

const OpenedEventSpin = () => {
  const { currentEvent } = useStore();
  return currentEvent ? <SpinScreen key={currentEvent.id} /> : <SpinUnavailable />;
};

// The spin screen belongs to the event in its address, so opening another event in the admin
// panel never changes what the audience sees.
const SpinRoute = () => {
  const { eventId } = useParams();
  return <StoreProvider eventId={eventId}><OpenedEventSpin /></StoreProvider>;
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
          <Route path="/admin" element={<LoginGate><AdminLayout /></LoginGate>}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="events" element={<Events />} />
            <Route element={<EventPages />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="participants" element={<Participants />} />
              <Route path="prizes" element={<Prizes />} />
              <Route path="settings" element={<Settings />} />
              <Route path="design" element={<Design />} />
              <Route path="winners" element={<Winners />} />
            </Route>
          </Route>

          <Route path="/spin" element={<LatestSpin />} />
          <Route path="/spin/:eventId" element={<SpinRoute />} />

          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
