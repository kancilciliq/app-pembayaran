import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronRight, Users } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';

export function MataPelajaran() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/mapel/saya');
  const daftar = data?.data || [];
  const basis = user?.role === 'wali_kelas' ? '/wali/mapel' : '/guru/mapel';

  const perMapel = useMemo(() => {
    const peta = new Map();
    for (const item of daftar) {
      if (!peta.has(item.mapelId)) peta.set(item.mapelId, { mapel: item.mapel, kelas: [] });
      peta.get(item.mapelId).kelas.push(item);
    }
    return [...peta.values()];
  }, [daftar]);

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Mata Pelajaran</h2>
            <p>Pilih mata pelajaran dan kelas untuk mengisi presensi H / I / S / A.</p>
          </div>
          <BookOpen size={20} />
        </div>

        {loading ? (
          <Loading label="Memuat mata pelajaran..." />
        ) : error ? (
          <EmptyState
            title="Mata pelajaran gagal dimuat"
            message={error.message}
            action={<button type="button" className="button button-ghost" onClick={() => reload()}>Coba lagi</button>}
          />
        ) : perMapel.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Belum ada penugasan"
            message="Anda belum ditugaskan mengajar. Hubungi admin untuk menambahkan tugas mengajar."
          />
        ) : (
          <div className="page-stack">
            {perMapel.map((m) => (
              <div key={m.mapel} className="panel" style={{ padding: 16 }}>
                <div className="panel-head" style={{ marginBottom: 12 }}>
                  <div>
                    <h3>{m.mapel}</h3>
                    <p>{m.kelas.length} kelas ditugaskan</p>
                  </div>
                  <BookOpen size={18} />
                </div>
                <div className="row-actions" style={{ flexWrap: 'wrap' }}>
                  {m.kelas.map((k) => (
                    <Link key={k.mengajarId} to={`${basis}/${k.mengajarId}`} className="button button-ghost">
                      <Users size={16} />
                      Kelas {k.kelas} · {k.jumlahSiswa} siswa
                      <ChevronRight size={16} />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
