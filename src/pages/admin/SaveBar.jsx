import React from 'react';

const SaveBar = ({ dirty, busy = false, onSave, onDiscard }) => (
  <div className={`save-bar ${dirty ? 'is-dirty' : ''}`}>
    <span>Ada perubahan yang belum disimpan</span>
    <button type="button" className="btn" onClick={onDiscard} disabled={!dirty}>Batalkan</button>
    <button type="button" className="btn btn-primary" onClick={onSave} disabled={!dirty || busy}>Simpan</button>
  </div>
);

export default SaveBar;
