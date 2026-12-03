export function Logo({ subtitle = true }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        <span>S</span>
      </div>
      <div className="brand-text">
        <strong>SIKANCIL</strong>
        {subtitle && <span>ADMINISTRASI PEMBAYARAN</span>}
      </div>
    </div>
  );
}
