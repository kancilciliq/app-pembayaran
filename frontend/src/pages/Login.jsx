import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, IdCard, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Logo } from '../components/Logo.jsx';

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/portal'} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const account = await login(form.identifier.trim(), form.password);
      navigate(account.role === 'admin' ? '/admin' : '/portal', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role) {
    if (role === 'admin') {
      setForm({ identifier: 'admin@sibayar.local', password: 'Admin123!' });
    } else {
      setForm({ identifier: '0071234569', password: '0071234569' });
    }
    setError('');
  }

  return (
    <div className="login-page">
      <section className="login-brand">
        <div className="login-brand-inner">
          <Logo />
          <div className="login-pitch">
            <span className="eyebrow light">Administrasi pembayaran madrasah</span>
            <h1>
              Catat pembayaran,
              <br />
              jaga kepercayaan.
            </h1>
            <p>
              Satu tempat untuk bendahara mengelola tagihan dan siswa memantau tanggungan.
              Rapi, transparan, dan siap dicetak.
            </p>
          </div>

          <div className="login-features">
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

          <p className="login-brand-foot">Pembayaran dilakukan tunai di loket sekolah.</p>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <Logo />
          </div>
          <span className="eyebrow">Selamat datang kembali</span>
          <h2>Masuk ke SIKANCIL</h2>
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
                  placeholder="admin@sibayar.local atau 0071234569"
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
