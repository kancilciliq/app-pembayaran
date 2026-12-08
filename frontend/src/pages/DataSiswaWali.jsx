import { Users } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Badge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';

export function DataSiswaWali() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/students/my-class');
  const siswa = data?.data || [];

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Data Siswa</h2>
            <p>Daftar siswa kelas {user?.kelas || '-'} yang Anda ampu sebagai wali kelas.</p>
          </div>
          <Users size={20} />
        </div>

        {loading ? (
          <Loading label="Memuat data siswa..." />
        ) : error ? (
          <EmptyState
            title="Data siswa gagal dimuat"
            message={error.message}
            action={<button type="button" className="button button-ghost" onClick={() => reload()}>Coba lagi</button>}
          />
        ) : siswa.length === 0 ? (
          <EmptyState icon={Users} title="Belum ada siswa" message="Belum ada siswa terdaftar di kelas Anda." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>NISN</th>
                  <th>Nama Siswa</th>
                  <th>Kelas</th>
                  <th>Nomor WA</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {siswa.map((s, i) => (
                  <tr key={s.id}>
                    <td>{i + 1}</td>
                    <td className="mono">{s.nisn}</td>
                    <td>{s.name}</td>
                    <td>{s.className}</td>
                    <td>{s.phone || '—'}</td>
                    <td><Badge value={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
