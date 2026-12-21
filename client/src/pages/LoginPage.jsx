import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EditProfileModal } from '../components/EditProfileModal';
import { Icon } from '../components/Icon';
import { SpeedCoinLogo } from '../components/SpeedCoinLogo';
import { Toast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';

const DEMO_CREDENTIALS = {
  Admin: {
    email: 'admin@komplek9.id',
    password: 'AdminKomplek9!',
  },
  Warga: {
    email: 'warga@komplek9.id',
    password: 'WargaKomplek9!',
  },
};

export function LoginPage() {
  const { user, login, logout, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (message, tone = 'success') => setToast({ id: Date.now(), message, tone });

  const fillCredential = (role) => {
    const found = DEMO_CREDENTIALS[role];
    if (found) {
      setEmail(found.email);
      setPassword(found.password);
      showToast(`Kredensial ${role} diisikan otomatis.`);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await login({ email: email.trim(), password });
      showToast(`Selamat datang kembali, ${loggedUser.name} (${loggedUser.role})!`);
      navigate(loggedUser.role === 'Admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      showToast(err.message || 'Email atau password tidak sesuai.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setEmail('');
      setPassword('');
      showToast('Anda telah keluar dari akun.');
    } catch (err) {
      showToast(err.message || 'Gagal keluar dari akun.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-lime-tint text-warm-charcoal font-body antialiased flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Auth Login Card */}
        <main className="lg:col-span-7 bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow flex flex-col justify-between animate__animated animate__fadeInUp">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <SpeedCoinLogo size={42} />
              <div>
                <span className="font-headline text-title-md text-warm-charcoal block leading-tight">
                  Komplek 9 Gang Arab
                </span>
                <span className="text-label-sm text-light-on-surface-variant">
                  Portal Kas Bulanan Warga
                </span>
              </div>
            </div>

            {user ? (
              <div className="space-y-5">
                <div className="p-5 rounded-lg bg-soft-lime-cream border border-light-outline-variant space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fresh-mint text-light-on-secondary-container text-label-sm">
                    <Icon name="check-circle" className="w-3.5 h-3.5" />
                    <span>Sesi Aktif • {user.role}</span>
                  </span>
                  <h1 className="font-headline text-headline-md text-warm-charcoal pt-1">
                    Halo, {user.name}
                  </h1>
                  <p className="text-body-md text-warm-charcoal">
                    Anda masuk menggunakan <strong>{user.email}</strong> ({user.houseNo || 'Pengurus RT 09'}).
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {user.role === 'Admin' && (
                    <Link
                      to="/admin"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors"
                    >
                      <Icon name="layout-dashboard" className="w-4 h-4" />
                      <span>Buka Dashboard Admin</span>
                    </Link>
                  )}
                  <Link
                    to="/"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-teal-tint text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-soft-lime-cream transition-colors"
                  >
                    <Icon name="wallet" className="w-4 h-4" />
                    <span>Portal Kas Warga</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEditProfileOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-soft-lime-cream transition-colors"
                  >
                    <Icon name="user" className="w-4 h-4" />
                    <span>Edit Profil</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-unpaid-bg hover:text-unpaid-text transition-colors"
                  >
                    <Icon name="log-out" className="w-4 h-4" />
                    <span>Keluar (Logout)</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h1 className="font-headline text-headline-md text-warm-charcoal mb-1.5">
                  Masuk ke Akun Anda
                </h1>
                <p className="text-body-md text-light-on-surface-variant mb-6">
                  Gunakan akun Admin Bendahara atau akun Warga untuk memantau dan mengelola kas komplek.
                </p>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-label-lg text-warm-charcoal mb-1.5">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      placeholder="admin@komplek9.id atau warga@komplek9.id"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-label-lg text-warm-charcoal mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Masukkan password Anda"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pr-11 rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-warm-charcoal"
                      >
                        <Icon name={showPassword ? 'eye-off' : 'eye'} className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary transition-colors disabled:opacity-60"
                  >
                    <Icon name="log-in" className="w-4 h-4" />
                    <span>{submitting ? 'Memproses...' : 'Masuk Sekarang'}</span>
                  </button>
                </form>
              </>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-light-outline-variant flex items-center justify-between gap-2 text-body-md text-light-on-surface-variant">
            <span>Belum punya akun warga?</span>
            <Link to="/register" className="text-label-lg text-light-primary hover:underline">
              Daftar Akun Baru
            </Link>
          </div>
        </main>

        {/* Right: Built-in Credentials Card for Admin & Pengguna */}
        <aside className="lg:col-span-5 bg-surface-white rounded-xl p-6 border border-light-outline-variant soft-card-shadow flex flex-col justify-between space-y-5 animate__animated animate__fadeInRight anim-delay-100">
          <div className="space-y-4">
            <div>
              <span className="text-label-sm text-light-primary uppercase tracking-wider">Akses Cepat Demo</span>
              <h2 className="font-headline text-title-lg text-warm-charcoal mt-0.5">
                Akun Admin &amp; Pengguna
              </h2>
              <p className="text-body-md text-light-on-surface-variant mt-1">
                Klik tombol isi otomatis atau salin email &amp; password di bawah untuk masuk kembali kapan saja.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-soft-lime-cream border border-light-outline-variant space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-label-lg text-warm-charcoal">
                  <Icon name="shield-check" className="w-4 h-4 text-light-primary" />
                  <span>Admin (Bendahara)</span>
                </span>
                <button
                  type="button"
                  onClick={() => fillCredential('Admin')}
                  className="px-3 py-1 rounded-full bg-modern-teal text-light-on-primary-container text-label-sm hover:bg-light-primary hover:text-light-on-primary transition-colors"
                >
                  Isi Akun Admin
                </button>
              </div>
              <div className="font-mono text-mono-md text-warm-charcoal space-y-0.5">
                <p>Email: <strong>admin@komplek9.id</strong></p>
                <p>Pass: <strong>AdminKomplek9!</strong></p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-teal-tint border border-light-outline-variant space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-label-lg text-warm-charcoal">
                  <Icon name="user" className="w-4 h-4 text-light-primary" />
                  <span>Pengguna (Warga)</span>
                </span>
                <button
                  type="button"
                  onClick={() => fillCredential('Warga')}
                  className="px-3 py-1 rounded-full bg-fresh-mint text-light-on-secondary-container text-label-sm hover:bg-modern-teal hover:text-light-on-primary-container transition-colors"
                >
                  Isi Akun Warga
                </button>
              </div>
              <div className="font-mono text-mono-md text-warm-charcoal space-y-0.5">
                <p>Email: <strong>warga@komplek9.id</strong></p>
                <p>Pass: <strong>WargaKomplek9!</strong></p>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-md bg-light-surface-variant border border-light-outline-variant text-label-sm text-light-on-surface-variant">
            Akun baru yang didaftarkan melalui halaman Register otomatis tersimpan di database server dan dapat langsung digunakan untuk login.
          </div>
        </aside>
      </div>

      <EditProfileModal
        isOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={user}
        onSubmit={async (payload) => {
          const updated = await updateProfile(payload);
          showToast(`Profil berhasil diperbarui (${updated.name}).`);
        }}
        onError={(msg) => showToast(msg, 'error')}
      />

      <Toast toast={toast} />
    </div>
  );
}
