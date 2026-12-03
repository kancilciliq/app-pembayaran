export function StatCard({ label, value, hint, icon: Icon, variant = 'outline', className = '' }) {
  return (
    <div className={`stat-card stat-${variant} ${className}`}>
      <div className="stat-head">
        <span>{label}</span>
        {Icon && (
          <span className="stat-icon">
            <Icon size={18} strokeWidth={1.8} />
          </span>
        )}
      </div>
      <strong className="stat-value">{value}</strong>
      {hint && <p className="stat-hint">{hint}</p>}
    </div>
  );
}
