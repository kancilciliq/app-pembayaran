import { Inbox } from 'lucide-react';

export function EmptyState({ title = 'Belum ada data', message, action, icon: Icon = Inbox }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={26} strokeWidth={1.6} />
      </span>
      <strong>{title}</strong>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}
