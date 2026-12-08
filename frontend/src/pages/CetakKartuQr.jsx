import { useEffect, useMemo, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Printer, QrCode } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../contexts/ToastContext.jsx';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';

const CARDS_PER_SHEET = 8; // 8 kartu = 1 lembar A4 (2 kolom x 4 baris)

async function fetchAllStudents() {
  const first = await api.get('/students', { page: 1, limit: 100 });
  let items = first.items || [];
  const totalPages = first.meta?.totalPages || 1;
  for (let p = 2; p <= totalPages; p += 1) {
    const next = await api.get('/students', { page: p, limit: 100 });
    items = items.concat(next.items || []);
  }
  return items;
}

export function CetakKartuQr() {
  const toast = useToast();
  const { settings } = useSettings();
  const [siswa, setSiswa] = useState([]);
  const [loading, setLoading] = useState(true);
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [printMode, setPrintMode] = useState('all'); // 'all' | 'current'
  const [page, setPage] = useState(1);
  const schoolName = settings?.name || 'ADIMAS Aplikasi Digital Madrasah';

  useEffect(() => {
    let active = true;
    fetchAllStudents()
      .then((rows) => { if (active) setSiswa(rows); })
      .catch((err) => { if (active) toast.error(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [toast]);

  // Setelah dialog cetak ditutup, kembalikan mode ke "semua"
  useEffect(() => {
    const reset = () => {
      setPrintMode('all');
      document.body.classList.remove('printing-cards');
      document.documentElement.classList.remove('printing-cards');
    };
    window.addEventListener('afterprint', reset);
    return () => window.removeEventListener('afterprint', reset);
  }, []);

  const kelasList = useMemo(
    () => [...new Set(siswa.map((s) => s.className).filter(Boolean))].sort(),
    [siswa],
  );

  const filteredSiswa = useMemo(
    () => (kelasFilter === 'Semua' ? siswa : siswa.filter((s) => s.className === kelasFilter)),
    [siswa, kelasFilter],
  );

  const pages = useMemo(() => {
    const out = [];
    for (let i = 0; i < filteredSiswa.length; i += CARDS_PER_SHEET) {
      out.push(filteredSiswa.slice(i, i + CARDS_PER_SHEET));
    }
    return out;
  }, [filteredSiswa]);

  const totalPages = Math.max(1, pages.length);
  const currentPage = Math.min(page, totalPages);

  function handleFilterChange(value) {
    setKelasFilter(value);
    setPage(1);
  }

  function handlePrint(mode) {
    setPrintMode(mode);
    document.body.classList.add('printing-cards');
    document.documentElement.classList.add('printing-cards');
    setTimeout(() => window.print(), 100);
  }

  if (loading) return <Loading label="Memuat data siswa..." />;

  return (
    <div className={`page-stack print-root ${printMode === 'current' ? 'print-current' : ''}`}>
      <div className="panel toolbar no-print print-toolbar">
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <div>
            <h2>Cetak Kartu QR Code Siswa</h2>
            <p>8 kartu per lembar A4 · QR berisi NISN</p>
          </div>
          <QrCode size={20} />
        </div>
        <div className="form-actions">
          <label className="field">
            <span>Filter Kelas</span>
            <select value={kelasFilter} onChange={(e) => handleFilterChange(e.target.value)}>
              <option value="Semua">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="button button-ghost"
            onClick={() => handlePrint('current')}
            disabled={filteredSiswa.length === 0}
          >
            <Printer size={18} />
            Cetak Halaman Ini
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => handlePrint('all')}
            disabled={filteredSiswa.length === 0}
          >
            <Printer size={18} />
            Cetak {filteredSiswa.length} Kartu
          </button>
        </div>
      </div>

      {filteredSiswa.length === 0 ? (
        <div className="panel">
          <EmptyState title="Belum ada data siswa" message="Belum ada data siswa untuk dicetak." />
        </div>
      ) : (
        <>
          <div className="card-pages">
            {pages.map((sheet, pageIndex) => (
              <div
                key={pageIndex}
                className={`card-page ${pageIndex + 1 === currentPage ? 'is-current' : ''}`}
              >
                {sheet.map((item) => (
                  <div key={item.id} className="card-item">
                    <div className="card-header">
                      <h3>KARTU PRESENSI SISWA</h3>
                      <p>{schoolName}</p>
                    </div>
                    <div className="card-body">
                      <div className="qr-box">
                        <QRCodeCanvas value={item.nisn} size={100} />
                      </div>
                      <div className="bio-box">
                        <p className="nama"><strong>{item.name}</strong></p>
                        <p>NISN: {item.nisn}</p>
                        <p>Kelas: {item.className}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="pagination no-print">
            <span>Lembar {currentPage} dari {totalPages} · {filteredSiswa.length} kartu</span>
            <div className="pagination-controls">
              <button type="button" className="icon-button" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} aria-label="Halaman sebelumnya">‹</button>
              <button type="button" className="icon-button" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)} aria-label="Halaman berikutnya">›</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
