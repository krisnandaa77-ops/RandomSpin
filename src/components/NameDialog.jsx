import React, { useState } from 'react';
import Modal from './Modal';
import { Field } from './controls';

export const MAX_NAME = 60;

// Asks for a name. `children` can add more to the form; `hint` may depend on what is typed.
const NameDialog = ({ title, label, hint, initial = '', action, wide, onSubmit, onClose, children }) => {
  const [name, setName] = useState(initial);
  return (
    <Modal title={title} wide={wide} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSubmit(name.trim()); }}>
        <Field label={label} hint={typeof hint === 'function' ? hint(name.trim()) : hint}>
          {(props) => <input {...props} type="text" value={name} maxLength={MAX_NAME} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} />}
        </Field>
        {children}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>{action}</button>
        </div>
      </form>
    </Modal>
  );
};

export default NameDialog;
