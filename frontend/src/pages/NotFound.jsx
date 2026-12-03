import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function NotFound() {
  return (
    <div className="notfound">
      <span className="empty-icon">
        <Compass size={30} />
      </span>
      <span className="eyebrow">404</span>
      <h1>Halaman tidak ditemukan</h1>
      <p>Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.</p>
      <Link to="/" className="button button-primary">
        Kembali ke dashboard
      </Link>
    </div>
  );
}
