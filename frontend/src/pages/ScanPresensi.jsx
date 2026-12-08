import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, ScanLine, XCircle } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../contexts/ToastContext.jsx';

function jamWib(value) {
  if (!value) return '-';
  return new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function ScanPresensi() {
  const toast = useToast();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(null);
  const loopRef = useRef(null);
  const busyRef = useRef(false);
  const terakhirRef = useRef({ nisn: '', at: 0 });

  const [manual, setManual] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [riwayat, setRiwayat] = useState([]);
  const [cameraAktif, setCameraAktif] = useState(false);
  const [cameraPesan, setCameraPesan] = useState('');
  const [memuat, setMemuat] = useState(true);

  const muatRiwayat = useCallback(async () => {
    try {
      const res = await api.get('/presensi/hari-ini');
      setRiwayat(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Gagal memuat riwayat presensi.');
    } finally {
      setMemuat(false);
    }
  }, [toast]);

  useEffect(() => { muatRiwayat(); }, [muatRiwayat]);

  const prosesScan = useCallback(async (nilai) => {
    const nisn = String(nilai || '').trim();
    if (!nisn || busyRef.current) return;
    const now = Date.now();
    if (terakhirRef.current.nisn === nisn && now - terakhirRef.current.at < 4000) return;
    terakhirRef.current = { nisn, at: now };
    busyRef.current = true;

    try {
      const res = await api.post('/presensi/scan', { nisn });
      const data = res.data;
      setFeedback({
        jenis: 'sukses',
        judul: data.jenis === 'pulang' ? 'Presensi Pulang Berhasil' : 'Presensi Masuk Berhasil',
        nama: data.nama,
        kelas: data.kelas,
        nisn: data.nisn,
        status: data.jenis === 'pulang' ? 'Pulang' : data.status,
        waktu: data.jenis === 'pulang' ? data.waktu_pulang : data.waktu_masuk,
      });
      muatRiwayat();
    } catch (err) {
      const detail = err.errors || {};
      setFeedback({
        jenis: err.status === 409 ? 'ulang' : 'gagal',
        judul: detail.title || 'Presensi Gagal',
        nama: detail.data?.nama,
        kelas: detail.data?.kelas,
        nisn: detail.data?.nisn,
        status: detail.data?.status,
        waktu: detail.data?.waktu,
        pesan: err.message,
      });
    } finally {
      busyRef.current = false;
    }
  }, [muatRiwayat]);

  // Kamera + BarcodeDetector bawaan browser (tanpa pustaka tambahan).
  useEffect(() => {
    let cancelled = false;

    async function mulai() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraPesan('Browser ini tidak mendukung kamera. Gunakan pemindai QR USB atau isi NISN manual.');
        return;
      }
      if (typeof window.BarcodeDetector === 'undefined') {
        setCameraPesan('Pemindaian kamera otomatis tidak didukung browser ini. Gunakan pemindai QR USB atau isi NISN manual di bawah.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        detectorRef.current = new window.BarcodeDetector({ formats: ['qr_code'] });
        setCameraAktif(true);

        const loop = async () => {
          if (cancelled) return;
          try {
            if (videoRef.current && videoRef.current.readyState >= 2) {
              const hasil = await detectorRef.current.detect(videoRef.current);
              if (hasil?.length) await prosesScan(hasil[0].rawValue);
            }
          } catch {
            /* frame belum siap */
          }
          if (!cancelled) loopRef.current = setTimeout(loop, 350);
        };
        loop();
      } catch {
        setCameraPesan('Kamera tidak dapat dibuka. Izinkan akses kamera di browser, atau gunakan pemindai QR USB / isi NISN manual.');
      }
    }

    mulai();

    return () => {
      cancelled = true;
      clearTimeout(loopRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [prosesScan]);

  function submitManual(e) {
    e.preventDefault();
    prosesScan(manual);
    setManual('');
  }

  return (
    <div className="page-stack">
      <section className="panel scan-panel">
        <div className="panel-head">
          <div>
            <h2>Scan Presensi</h2>
            <p>Arahkan QR kartu siswa ke kamera. Nilai QR adalah NISN siswa.</p>
          </div>
          <ScanLine size={20} />
        </div>

        <div className="scan-layout">
          <div className="scan-camera">
            <video ref={videoRef} muted playsInline />
            {!cameraAktif && (
              <div className="scan-camera-empty">
                <Camera size={28} />
                <span>{cameraPesan || 'Menyiapkan kamera...'}</span>
              </div>
            )}
          </div>

          <div className="scan-side">
            {feedback ? (
              <div className={`scan-feedback is-${feedback.jenis}`} role="alert">
                <div className="scan-feedback-icon">
                  {feedback.jenis === 'gagal' ? <XCircle size={22} /> : <CheckCircle2 size={22} />}
                </div>
                <div>
                  <strong>{feedback.judul}</strong>
                  {feedback.nama && <p>{feedback.nama} · {feedback.kelas} · NISN {feedback.nisn}</p>}
                  {feedback.status && <p>Status: {feedback.status}{feedback.waktu ? ` · ${jamWib(feedback.waktu)} WIB` : ''}</p>}
                  {feedback.pesan && <p>{feedback.pesan}</p>}
                </div>
                <button type="button" className="button button-ghost button-sm" onClick={() => setFeedback(null)}>Tutup</button>
              </div>
            ) : (
              <div className="scan-hint">
                <strong>Belum ada scan pada sesi ini.</strong>
                <p>Presensi masuk dan pulang mengikuti jam pada menu Pengaturan.</p>
              </div>
            )}

            <form className="scan-manual" onSubmit={submitManual}>
              <label className="field">
                <span>Input NISN manual / pemindai USB</span>
                <input
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                  placeholder="10 digit NISN"
                  inputMode="numeric"
                  autoComplete="off"
                />
              </label>
              <button type="submit" className="button button-primary">Proses</button>
            </form>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Riwayat Presensi Hari Ini</h2>
            <p>Masuk dan pulang yang tercatat hari ini.</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Masuk</th><th>Pulang</th><th>NISN</th><th>Nama</th><th>Kelas</th><th>Status</th></tr>
            </thead>
            <tbody>
              {riwayat.map((r) => (
                <tr key={r.id}>
                  <td>{jamWib(r.waktu_masuk)} WIB</td>
                  <td>{r.waktu_pulang ? `${jamWib(r.waktu_pulang)} WIB` : '-'}</td>
                  <td className="mono">{r.nisn}</td>
                  <td>{r.nama}</td>
                  <td>{r.kelas}</td>
                  <td>{r.status}</td>
                </tr>
              ))}
              {!memuat && riwayat.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center' }}>Belum ada yang presensi hari ini.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
