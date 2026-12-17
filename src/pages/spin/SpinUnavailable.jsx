import React from 'react';
import EmptyState from '../../components/EmptyState';
import { CLOUD } from '../../cloud/config';

const SpinUnavailable = () => (
  <main className="standalone">
    <EmptyState
      title="Acara tidak ditemukan"
      message={CLOUD
        ? 'Acara ini sudah dihapus, atau Anda tidak punya akses ke sana.'
        : 'Data acara tersimpan di browser tempat acara itu dibuat. Buka halaman undian dari komputer dan browser yang sama.'}
      action={<a href="/admin" className="btn btn-primary">Buka panel acara</a>}
    />
  </main>
);

export default SpinUnavailable;
