import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

// Native <dialog>: focus stays inside, Esc closes it. Pressing on the backdrop closes it too.
const Modal = ({ title, onClose, wide = false, children }) => {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      aria-labelledby={titleId}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="modal-body">
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

export default Modal;
