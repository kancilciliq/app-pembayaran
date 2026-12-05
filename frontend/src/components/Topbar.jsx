import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Eye, EyeOff, KeyRound, LockKeyhole, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { api } from '../api/client.js';
import { initials, statusLabel } from '../utils/format.js';
import { Modal } from './Modal.jsx';

export function Topbar({ title, eyebrow, onMenu }) {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmation: '' });
  const [saving, setSaving] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  async function submitPassword(event) {
    event.preventDefault();
    if (form.newPassword !== form.confirmation) {
      toast.error('Konfirmasi password baru tidak sama.');
      return;
    }
    setSaving(true);
    try {
      const payload = await api.patch('/auth/password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.success(payload.message);
      setPasswordOpen(false);
      setForm({ currentPassword: '', newPassword: '', confirmation: '' });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <button type="button" className="icon-button mobile-menu" onClick={onMenu} aria-label="Buka menu">
          <Menu size={22} />
        </button>

        <div className="topbar-title">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
        </div>

        <div className="topbar-right">
          <div className="period-pill" title="Periode aktif">
            <span className="period-dot" />
            {settings ? `Semester ${settings.semester} ${settings.academicYear}` : 'Memuat periode'}
          </div>

          <div className="user-menu" ref={menuRef}>
            <button
              type="button"
              className="user-chip"
              onClick={() => setMenuOpen((value) => !value)}
              aria-expanded={menuOpen}
            >
              <div className="avatar">{initials(user?.name)}</div>
              <div className="user-meta">
                <strong>{user?.name}</strong>
                <span>{statusLabel(user?.role)}</span>
              </div>
              <ChevronDown size={16} />
            </button>

            {menuOpen && (
              <div className="dropdown">
                <div className="dropdown-head">
                  <span className="eyebrow">Akun</span>
                  <strong>{user?.name}</strong>
                  {/* <small>{user?.email}</small> */}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPasswordOpen(true);
                  }}
                >
                  <KeyRound size={17} />
                  Ganti password
                </button>
                <button type="button" className="danger-text" onClick={handleLogout}>
                  <LogOut size={17} />
                  Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <Modal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        eyebrow="Keamanan akun"
        title="Ganti Password"
        subtitle="Gunakan minimal 8 karakter, terdiri dari huruf dan angka."
        size="sm"
      >
        <form onSubmit={submitPassword} className="form-stack">
          <label className="field">
            <span>Password saat ini</span>
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.currentPassword}
                onChange={(event) => setForm({ ...form, currentPassword: event.target.value })}
                required
                autoComplete="current-password"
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
          <label className="field">
            <span>Password baru</span>
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.newPassword}
                onChange={(event) => setForm({ ...form, newPassword: event.target.value })}
                minLength={8}
                required
                autoComplete="new-password"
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
          <label className="field">
            <span>Ulangi password baru</span>
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.confirmation}
                onChange={(event) => setForm({ ...form, confirmation: event.target.value })}
                minLength={8}
                required
                autoComplete="new-password"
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
          <div className="form-actions">
            <button type="button" className="button button-ghost" onClick={() => setPasswordOpen(false)}>
              Batal
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              <ShieldCheck size={18} />
              {saving ? 'Menyimpan...' : 'Simpan password'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
