import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { SpeedCoinLogo } from './SpeedCoinLogo';

export function EditProfileModal({ isOpen, onClose, user, onSubmit, onError }) {
  const [name, setName] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && user) {
      setName(user.name || '');
      setHouseNo(user.houseNo || '');
      setEmail(user.email || '');
      setCurrentPassword('');
      setNewPassword('');
      setShowPassword(false);
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onError?.('Nama lengkap minimal 2 karakter.');
      return;
    }
    if ((newPassword || currentPassword) && newPassword.length < 6) {
      onError?.('Password baru minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        houseNo: houseNo.trim() || 'Warga',
        email: email.trim(),
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      onClose();
    } catch (err) {
      onError?.(err.message || 'Gagal memperbarui profil.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-warm-charcoal/50 backdrop-blur-sm animate__animated animate__fadeIn anim-fast"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-title"
    >
      <div className="relative z-10 w-full max-w-lg bg-surface-white rounded-xl border border-light-outline-variant soft-card-shadow overflow-hidden animate__animated animate__zoomIn anim-fast">
        <header className="px-6 py-5 border-b border-light-outline-variant flex items-center justify-between gap-4 bg-light-surface-variant">
          <div className="flex items-center gap-3">
            <SpeedCoinLogo size={36} />
            <div>
              <h2 id="edit-profile-title" className="font-headline text-title-lg text-warm-charcoal">
                Edit Profil Akun
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                Peran: <strong>{user.role}</strong> • Komplek 9 Gang Arab
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela edit profil"
            className="inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant hover:bg-soft-lime-cream transition-colors duration-state-change"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-label-lg text-warm-charcoal mb-1.5">
                Nama Lengkap
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap Anda"
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>

            <div>
              <label htmlFor="prof-house" className="block text-label-lg text-warm-charcoal mb-1.5">
                Nomor Rumah / Jabatan
              </label>
              <input
                id="prof-house"
                type="text"
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                placeholder="Contoh: No. 04"
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-label-lg text-warm-charcoal mb-1.5">
              Email Login
            </label>
            <input
              id="prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
            />
          </div>

          <div className="pt-2 border-t border-light-outline-variant space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label-sm text-light-on-surface-variant uppercase tracking-wide">
                Ubah Password (Opsional)
              </span>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-label-sm text-light-primary hover:underline inline-flex items-center gap-1"
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} className="w-3.5 h-3.5" />
                <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-cur-pass" className="block text-label-sm text-warm-charcoal mb-1">
                  Password Saat Ini
                </label>
                <input
                  id="prof-cur-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Isi jika ganti password"
                  className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                />
              </div>

              <div>
                <label htmlFor="prof-new-pass" className="block text-label-sm text-warm-charcoal mb-1">
                  Password Baru
                </label>
                <input
                  id="prof-new-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                />
              </div>
            </div>
          </div>

          <footer className="pt-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant font-body text-label-lg hover:bg-soft-lime-cream transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary transition-colors disabled:opacity-60"
            >
              <Icon name="check-circle" className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
