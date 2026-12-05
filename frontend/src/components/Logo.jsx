export function Logo({ subtitle = true }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        <img src="/logo.png" alt="" />
      </div>
      <div className="brand-text">
        <strong>APP-PEMBAYARAN</strong>
        {subtitle && <span>ADMINISTRASI PEMBAYARAN</span>}
      </div>
    </div>
  );
}
