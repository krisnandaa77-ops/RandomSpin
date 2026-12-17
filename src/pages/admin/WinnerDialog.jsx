import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Modal from '../../components/Modal';
import { Field } from '../../components/controls';

// Corrects one winner by hand: a wrong name, or a prize handed to someone else at the last minute.
const WinnerDialog = ({ winner, prizes, participants, useBib, onSave, onRemove, onClose }) => {
  const [name, setName] = useState(winner.name);
  const [bibNumber, setBibNumber] = useState(winner.bibNumber || '');
  const [prizeId, setPrizeId] = useState(String(winner.prizeId));
  const known = prizes.some((p) => String(p.id) === String(winner.prizeId));

  const changeName = (value) => {
    setName(value);
    const person = participants.find((p) => p.name === value);
    if (person) setBibNumber(person.bibNumber || '');
  };

  const submit = (e) => {
    e.preventDefault();
    const typed = name.trim();
    if (!typed) return;
    const prize = prizes.find((p) => String(p.id) === prizeId);
    const samePerson = typed === winner.name;
    const person = samePerson ? null : participants.find((p) => p.name === typed);
    onSave({
      ...winner,
      name: typed,
      bibNumber: bibNumber.trim(),
      // Someone who isn't on the list wins without taking a participant out of the draw.
      participantId: samePerson ? winner.participantId : person?.id ?? `luar-${winner.id}`,
      ...(prize && { prizeId: prize.id, prizeName: prize.name, session: prize.session }),
    });
  };

  return (
    <Modal title="Ubah pemenang" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Nama pemenang" hint="Pilih dari daftar peserta, atau ketik nama lain.">
          {(props) => (
            <>
              <input {...props} type="text" autoFocus list="daftar-peserta" value={name} onChange={(e) => changeName(e.target.value)} />
              <datalist id="daftar-peserta">{participants.slice(0, 1000).map((p) => <option key={p.id} value={p.name}>{useBib ? p.bibNumber : ''}</option>)}</datalist>
            </>
          )}
        </Field>
        {useBib && (
          <Field label="Nomor BIB">
            {(props) => <input {...props} type="text" value={bibNumber} onChange={(e) => setBibNumber(e.target.value)} />}
          </Field>
        )}
        <Field label="Hadiah">
          {(props) => (
            <select {...props} value={prizeId} onChange={(e) => setPrizeId(e.target.value)}>
              {!known && <option value={String(winner.prizeId)}>{winner.prizeName} (sudah dihapus)</option>}
              {prizes.map((p) => <option key={p.id} value={String(p.id)}>{p.name} ({p.session})</option>)}
            </select>
          )}
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet modal-side" onClick={onRemove}><Trash2 size={16} /> Batalkan kemenangan</button>
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>Simpan</button>
        </div>
      </form>
    </Modal>
  );
};

export default WinnerDialog;
