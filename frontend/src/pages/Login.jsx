import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, IdCard, LockKeyhole, ShieldCheck, Sparkles, CircleCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Logo } from '../components/Logo.jsx';
import { roleHome } from '../utils/roles.js';

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={roleHome(user.role)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const account = await login(form.identifier.trim(), form.password);
      navigate(roleHome(account.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role) {
    if (role === 'admin') {
      setForm({ identifier: 'masukan username', password: 'masukan password!' });
    } else {
      setForm({ identifier: '', password: '' });
    }
    setError('');
  }

  return (
    <div className="login-page">
      <section className="login-brand">
        <div className="login-brand-inner">
          <Logo />
          <div className="login-pitch">
            <span className="eyebrow light">Administrasi digital madrasah</span>
            <h1>
              Catat administrasi,
              <br />
              jaga kepercayaan.
            </h1>
            <p>
              Satu tempat untuk guru, siswa dan walimurid untuk mengelola tagihan dan memantau tanggungan.
              Rapi, transparan, dan realtime .
            </p>
          </div>

          <div className="login-features">
            <div>
              <span className="login-feature-icon">
                <CircleCheck size={18} />
              </span>
              <div>
                <strong>Presensi mengunakan barcode</strong>
                <span>Guru dan wali kelas dapat memantau kehadiran siswa secara realtime.</span>
              </div>
            </div>
            <div>
              <span className="login-feature-icon">
                <Sparkles size={18} />
              </span>
              <div>
                <strong>Tagihan otomatis</strong>
                <span>Buat tagihan untuk satu siswa atau seluruh siswa sekaligus.</span>
              </div>
            </div>
            <div>
              <span className="login-feature-icon">
                <ShieldCheck size={18} />
              </span>
              <div>
                <strong>Dua peran, satu sistem</strong>
                <span>Bendahara mengelola, siswa dan orang tua memantau.</span>
              </div>
            </div>
          </div>

          <p className="login-brand-foot">@kancilciliq.</p>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <Logo />
          </div>
          <span className="eyebrow">Selamat datang kembali</span>
          <h2>Masuk ke ADIMAS Aplikasi Digital Madrasah</h2>
          {/* <p className="login-subtitle">
            Bendahara masuk dengan email. Siswa dan orang tua cukup memakai NISN dan
            password awalnya.
          </p> */}

          <form onSubmit={handleSubmit} className="login-form">
            <label className="field">
              <span>Username</span>
              <div className="input-with-icon">
                <IdCard size={18} />
                <input
                  type="text"
                  value={form.identifier}
                  onChange={(event) => setForm({ ...form, identifier: event.target.value })}
                  placeholder="Masukkan username atau NISN"
                  autoComplete="username"
                  required
                />
              </div>
            </label>

            <label className="field">
              <span>Password</span>
              <div className="input-with-icon">
                <LockKeyhole size={18} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {error && <div className="form-error">{error}</div>}

            <button type="submit" className="button button-primary button-block" disabled={loading}>
              {loading ? 'Memeriksa akun...' : 'Masuk'}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* <div className="demo-box">
            <span className="eyebrow">Akun demo</span>
            <div className="demo-actions">
              <button type="button" onClick={() => fillDemo('admin')}>
                <strong>Bendahara</strong>
                <span>admin@sibayar.local</span>
              </button>
              <button type="button" onClick={() => fillDemo('student')}>
                <strong>Siswa / Orang tua</strong>
                <span>NISN 0071234569</span>
              </button>
            </div>
            <p>Klik salah satu akun untuk mengisi formulir. Siswa memakai NISN sebagai password awal.</p>
          </div> */}
        </div>
      </section>
    </div>
  );
}
