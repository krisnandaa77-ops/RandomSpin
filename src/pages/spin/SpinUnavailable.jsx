import React from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState';

const SpinUnavailable = () => (
  <main className="standalone">
    <EmptyState
      title="Acara tidak ditemukan"
      message="Data acara tersimpan di browser tempat acara itu dibuat. Buka halaman undian dari komputer dan browser yang sama."
      action={<Link to="/admin/events" className="btn btn-primary">Buka daftar acara</Link>}
    />
  </main>
);

export default SpinUnavailable;
