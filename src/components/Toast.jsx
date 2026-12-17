import React, { useState, useCallback, useEffect, useMemo, createContext, useContext } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { STORAGE_ERROR } from '../context/storage';
import Modal from './Modal';

const ToastContext = createContext();

export const useToast = () => useContext(ToastContext);

let toastId = 0;

const ICONS = { success: CheckCircle, error: XCircle, warning: AlertTriangle, info: Info };
const DURATION = { success: 3500, info: 4500, warning: 6000, error: 8000 };

// options: { title, duration, action: { label, onClick } }
const ToastItem = ({ toast, onRemove }) => {
  const { id, type, title, message, action, duration = action ? 8000 : DURATION[type] } = toast;
  const Icon = ICONS[type];

  useEffect(() => {
    const timer = setTimeout(() => onRemove(id), duration);
    return () => clearTimeout(timer);
  }, [id, duration, onRemove]);

  return (
    <div className={`toast toast-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={20} className="toast-icon" />
      <div className="toast-body">
        {title && <strong>{title}</strong>}
        <span>{message}</span>
      </div>
      {action && (
        <button type="button" className="btn btn-link" onClick={() => { action.onClick(); onRemove(id); }}>{action.label}</button>
      )}
      <button type="button" className="toast-close" onClick={() => onRemove(id)} aria-label="Tutup pesan"><X size={16} /></button>
    </div>
  );
};

const ConfirmDialog = ({ dialog, onResolve }) => (
  <Modal title={dialog.title || 'Konfirmasi'} onClose={() => onResolve(false)}>
    <p>{dialog.message}</p>
    <div className="modal-actions">
      <button type="button" className="btn" onClick={() => onResolve(false)}>{dialog.cancelText || 'Batal'}</button>
      <button type="button" className={`btn ${dialog.type === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={() => onResolve(true)}>
        {dialog.confirmText || 'Lanjutkan'}
      </button>
    </div>
  </Modal>
);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const removeToast = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const value = useMemo(() => {
    const add = (type) => (message, options = {}) => {
      setToasts((prev) => [...prev.slice(-2), { id: ++toastId, type, message, ...options }]);
    };
    return {
      toast: { success: add('success'), error: add('error'), warning: add('warning'), info: add('info') },
      // Resolves to true when confirmed.
      confirm: (options) => new Promise((resolve) => setDialog({ ...options, resolve })),
    };
  }, []);

  useEffect(() => {
    const onStorageError = () => value.toast.error(
      'Perubahan terakhir belum tersimpan. Hapus acara lama yang sudah tidak dipakai, lalu coba lagi.',
      { title: 'Penyimpanan browser penuh' },
    );
    window.addEventListener(STORAGE_ERROR, onStorageError);
    return () => window.removeEventListener(STORAGE_ERROR, onStorageError);
  }, [value]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts">
        {toasts.map((t) => <ToastItem key={t.id} toast={t} onRemove={removeToast} />)}
      </div>
      {dialog && (
        <ConfirmDialog dialog={dialog} onResolve={(result) => { dialog.resolve(result); setDialog(null); }} />
      )}
    </ToastContext.Provider>
  );
};
