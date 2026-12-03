import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal.jsx';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Hapus data ini?',
  message,
  confirmLabel = 'Hapus',
  loading = false,
  danger = true,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Konfirmasi"
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="button button-ghost" onClick={onClose} disabled={loading}>
            Batal
          </button>
          <button
            type="button"
            className={`button ${danger ? 'button-danger' : 'button-primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-body">
        <span className={`confirm-icon ${danger ? 'is-danger' : ''}`}>
          <AlertTriangle size={24} />
        </span>
        <p>{message}</p>
      </div>
    </Modal>
  );
}
