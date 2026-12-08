export function Loading({ label = 'Memuat data...' }) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" />
      <p>{label}</p>
    </div>
  );
}

export function FullPageLoading() {
  return (
    <div className="full-page-loading">
      <div className="brand-mark" aria-hidden="true">
        <img src="/logo.png" alt="" />
      </div>
      <span className="spinner" />
      <p>Menyiapkan ADIMAS Aplikasi Digital Madrasah...</p>
    </div>
  );
}
