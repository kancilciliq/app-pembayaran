export function Logo({ subtitle = true }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        <img src="/logo.png" alt="" />
      </div>
      <div className="brand-text">
        <strong>ADIMAS</strong>
        {subtitle && <span>Aplikasi Digital Madrasah</span>}
      </div>
    </div>
  );
}
