import React, { useEffect } from 'react';
import { loadSession, useSession } from '../../cloud/session';
import { startSync, useSync } from '../../cloud/sync';
import LoginPage from './LoginPage';
import Standalone from './Standalone';

// Lets signed-in people through, once the data has arrived. `eventId` limits the tab to one event.
const CloudGate = ({ eventId, children }) => {
  const session = useSession();
  const { loaded, online, signedOut } = useSync();

  useEffect(() => { loadSession(); }, []);
  useEffect(() => {
    if (session.role) startSync(session.role === 'operator' ? session.eventId : eventId);
  }, [session.role, session.eventId, eventId]);

  if (signedOut) return <LoginPage notice="Sesi ini sudah berakhir. Operator: buka lagi link acara dari panitia." />;
  if (session.state === 'offline' || (session.role && !loaded && !online)) {
    return (
      <Standalone title="Tidak ada koneksi" text="Data acara belum bisa diambil. Periksa internet di laptop ini.">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => window.location.reload()}>Coba lagi</button>
      </Standalone>
    );
  }
  if (session.state === 'ready' && !session.role) return <LoginPage fresh={session.fresh} />;
  if (!loaded) return <Standalone title="Mengambil data" />;
  return children;
};

export default CloudGate;
