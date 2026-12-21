import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SpeedCoinLogo } from '../components/SpeedCoinLogo';
import { Toast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();

  const [role, setRole] = useState('Warga');
  const [name, setName] = useState('');
  const [houseNo, setHouseNo] = useState('No. 09');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminInviteCode, setAdminInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registeredUser, setRegisteredUser] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (message, tone = 'success') => setToast({ id: Date.now(), message, tone });

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 6) {
      showToast('Mohon isi nama, email, dan password minimal 6 karakter.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Konfirmasi password tidak cocok.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        name: name.trim(),
        houseNo: houseNo.trim() || 'Warga',
        email: email.trim().toLowerCase(),
        password,
        role,
        ...(role === 'Admin' && adminInviteCode.trim() ? { adminInviteCode: adminInviteCode.trim() } : {}),
      });
      setRegisteredUser(created);
      showToast(`Akun ${created.role} berhasil didaftarkan!`);
    } catch (err) {
      showToast(err.message || 'Gagal mendaftarkan akun.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-lime-tint text-warm-charcoal font-body antialiased flex items-center justify-center p-4 sm:p-6">
      <main className="w-full max-w-lg bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow animate__animated animate__fadeInUp">
        <div className="flex items-center gap-3 mb-6">
          <SpeedCoinLogo size={42} />
          <div>
            <span className="font-headline text-title-md text-warm-charcoal block leading-tight">
              Komplek 9 Gang Arab
            </span>
            <span className="text-label-sm text-light-on-surface-variant">
              Registrasi Akun Portal Kas
            </span>
          </div>
        </div>

        {registeredUser ? (
          <div className="space-y-5">
            <div className="p-5 rounded-lg bg-soft-lime-cream border border-light-outline-variant space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fresh-mint text-light-on-secondary-container text-label-sm">
                <Icon name="check-circle" className="w-3.5 h-3.5" />
                <span>Pendaftaran Berhasil • {registeredUser.role}</span>
              </span>
              <h1 className="font-headline text-headline-md text-warm-charcoal pt-1">
                Akun Siap Digunakan!
              </h1>
              <p className="text-body-md text-warm-charcoal">
                Gunakan email terdaftar Anda untuk masuk kembali ke website Kas Komplek 9:
              </p>
              <div className="font-mono text-mono-md text-warm-charcoal bg-surface-white p-3 rounded-DEFAULT border border-light-outline-variant space-y-0.5">
                <p>Nama: <strong>{registeredUser.name}</strong> ({registeredUser.houseNo})</p>
                <p>Email: <strong>{registeredUser.email}</strong></p>
                <p>Peran: <strong>{registeredUser.role}</strong></p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/login"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors"
              >
                <span>Lanjut ke Halaman Masuk</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setRegisteredUser(null);
                  setName('');
                  setEmail('');
                  setPassword('');
                  setConfirmPassword('');
                  setAdminInviteCode('');
                }}
                className="px-4 py-3 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal text-label-lg"
              >
                Daftar Lagi
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="font-headline text-headline-md text-warm-charcoal mb-1.5">
              Buat Akun Baru
            </h1>
            <p className="text-body-md text-light-on-surface-variant mb-6">
              Daftarkan akun Warga atau Pengurus RT agar dapat masuk kembali dan memantau kas komplek.
            </p>

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-label-lg text-warm-charcoal mb-2">Peran Akun</label>
                <div className="grid grid-cols-2 gap-3">
                  {['Warga', 'Admin'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2.5 px-4 rounded-DEFAULT text-label-lg border transition-colors ${
                        role === r
                          ? 'bg-modern-teal text-light-on-primary-container border-modern-teal font-bold'
                          : 'bg-light-surface-variant text-warm-charcoal border-light-outline-variant hover:bg-teal-tint'
                      }`}
                    >
                      {r === 'Warga' ? 'Pengguna (Warga)' : 'Admin (Bendahara)'}
                    </button>
                  ))}
                </div>
              </div>

              {role === 'Admin' && (
                <div>
                  <label htmlFor="reg-invite" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Kode Undangan Admin
                  </label>
                  <input
                    id="reg-invite"
                    type="password"
                    placeholder="Masukkan kode undangan Bendahara"
                    value={adminInviteCode}
                    onChange={(e) => setAdminInviteCode(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-name" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    placeholder="Contoh: Bpk. Teguh Santoso"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>

                <div>
                  <label htmlFor="reg-house" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Nomor Rumah
                  </label>
                  <input
                    id="reg-house"
                    type="text"
                    placeholder="Contoh: No. 09"
                    value={houseNo}
                    onChange={(e) => setHouseNo(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-label-lg text-warm-charcoal mb-1.5">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  placeholder="nama@komplek9.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-pass" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Min. 6 karakter"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pr-10 rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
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

                <div>
                  <label htmlFor="reg-confirm" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Konfirmasi Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Ulangi password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary transition-colors disabled:opacity-60"
              >
                <Icon name="user-plus" className="w-4 h-4" />
                <span>{submitting ? 'Mendaftarkan...' : 'Daftar Akun'}</span>
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-light-outline-variant flex items-center justify-between gap-2 text-body-md text-light-on-surface-variant">
              <span>Sudah punya akun?</span>
              <Link to="/login" className="text-label-lg text-light-primary hover:underline">
                Masuk di sini
              </Link>
            </div>
          </>
        )}
      </main>

      <Toast toast={toast} />
    </div>
  );
}
