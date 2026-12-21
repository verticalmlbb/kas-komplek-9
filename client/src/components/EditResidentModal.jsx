import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { SpeedCoinLogo } from './SpeedCoinLogo';

export function EditResidentModal({ isOpen, onClose, resident, onSubmit, onError }) {
  const [houseNo, setHouseNo] = useState('');
  const [name, setName] = useState('');
  const [monthlyDues, setMonthlyDues] = useState('300000');
  const [startPeriod, setStartPeriod] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && resident) {
      setHouseNo(resident.houseNo || '');
      setName(resident.name || '');
      setMonthlyDues(String(resident.amount || 300000));
      setStartPeriod(resident.startPeriod || new Date().toISOString().slice(0, 7));
    }
  }, [isOpen, resident]);

  if (!isOpen || !resident) return null;

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const duesAmt = parseInt(String(monthlyDues).replace(/\D/g, ''), 10);
    if (!houseNo.trim() || name.trim().length < 2 || !duesAmt || duesAmt < 1000) {
      onError?.('Lengkapi nomor rumah, nama warga (min. 2 karakter), dan iuran minimal Rp 1.000.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(resident.id, {
        houseNo: houseNo.trim(),
        name: name.trim(),
        monthlyDues: duesAmt,
        startPeriod,
      });
      onClose();
    } catch (err) {
      onError?.(err.message || 'Gagal memperbarui data warga.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-warm-charcoal/50 backdrop-blur-sm animate__animated animate__fadeIn anim-fast"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-resident-title"
    >
      <div className="relative z-10 w-full max-w-lg bg-surface-white rounded-xl border border-light-outline-variant soft-card-shadow overflow-hidden animate__animated animate__zoomIn anim-fast">
        <header className="px-6 py-5 border-b border-light-outline-variant flex items-center justify-between gap-4 bg-light-surface-variant">
          <div className="flex items-center gap-3">
            <SpeedCoinLogo size={36} />
            <div>
              <h2 id="edit-resident-title" className="font-headline text-title-lg text-warm-charcoal">
                Edit Data Warga
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                Rumah {resident.houseNo} • {resident.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela edit warga"
            className="inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant hover:bg-soft-lime-cream transition-colors duration-state-change"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-res-house" className="block text-label-lg text-warm-charcoal mb-1.5">
                Nomor Rumah
              </label>
              <input
                id="edit-res-house"
                type="text"
                required
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>

            <div>
              <label htmlFor="edit-res-start" className="block text-label-lg text-warm-charcoal mb-1.5">
                Mulai Bulan
              </label>
              <input
                id="edit-res-start"
                type="month"
                required
                value={startPeriod}
                onChange={(e) => setStartPeriod(e.target.value)}
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-res-name" className="block text-label-lg text-warm-charcoal mb-1.5">
              Nama Kepala Keluarga / Warga
            </label>
            <input
              id="edit-res-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
            />
          </div>

          <div>
            <label htmlFor="edit-res-dues" className="block text-label-lg text-warm-charcoal mb-1.5">
              Nominal Iuran Bulanan (Rp)
            </label>
            <input
              id="edit-res-dues"
              type="number"
              min="1000"
              step="1000"
              required
              value={monthlyDues}
              onChange={(e) => setMonthlyDues(e.target.value)}
              className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md tabular-nums focus:border-modern-teal focus:ring-modern-teal"
            />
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
              <span>{submitting ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
