import { statusLabel } from '../utils/format.js';

export function Badge({ value, label }) {
  const key = String(value || '').replaceAll('_', '-');
  return (
    <span className={`badge badge-${key}`}>
      <span className="badge-dot" />
      {label || statusLabel(value)}
    </span>
  );
}
