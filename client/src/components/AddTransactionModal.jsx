import React, { useEffect, useState } from 'react';
import { formatRupiah } from '../utils/format';
import { Icon } from './Icon';
import { SpeedCoinLogo } from './SpeedCoinLogo';

export function AddTransactionModal({
  isOpen,
  onClose,
  onSubmit,
  defaultDate = new Date().toISOString().slice(0, 10),
  submitting = false,
}) {
  const [txType, setTxType] = useState('Pemasukan');
  const [txCategory, setTxCategory] = useState('Iuran Warga');
  const [txDate, setTxDate] = useState(defaultDate);
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('300000');

  useEffect(() => {
    if (isOpen) {
      setTxDate(defaultDate);
    }
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const handleTypeSwitch = (nextType) => {
    setTxType(nextType);
    setTxCategory(nextType === 'Pemasukan' ? 'Iuran Warga' : 'Kebersihan');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = parseInt(String(txAmount).replace(/\D/g, ''), 10);
    const ok = await onSubmit({
      type: txType,
      category: txCategory,
      date: txDate,
      description: txDesc.trim(),
      amount: numericAmount,
    });
    if (ok) {
      setTxDesc('');
      setTxAmount('300000');
    }
  };

  const numericPreview = parseInt(String(txAmount).replace(/\D/g, ''), 10) || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-warm-charcoal/50 backdrop-blur-sm animate__animated animate__fadeIn anim-fast"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="relative z-10 w-full max-w-xl bg-surface-white rounded-xl border border-light-outline-variant soft-card-shadow overflow-hidden animate__animated animate__zoomIn anim-fast">
        <header className="px-6 py-5 border-b border-light-outline-variant flex items-center justify-between gap-4 bg-light-surface-variant">
          <div className="flex items-center gap-3">
            <SpeedCoinLogo size={36} />
            <div>
              <h2 id="modal-title" className="font-headline text-title-lg text-warm-charcoal">
                Catat Transaksi Kas
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                Komplek 9 Gang Arab — RT 09
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela tambah transaksi"
            className="inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant hover:bg-soft-lime-cream transition-colors duration-state-change"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-label-lg text-warm-charcoal mb-2">Tipe Transaksi</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleTypeSwitch('Pemasukan')}
                className={`py-3 px-4 rounded-DEFAULT text-label-lg border transition-colors duration-state-change flex items-center justify-center gap-2 ${
                  txType === 'Pemasukan'
                    ? 'bg-modern-teal text-light-on-primary-container border-modern-teal font-bold'
                    : 'bg-light-surface-variant text-warm-charcoal border-light-outline-variant hover:bg-teal-tint'
                }`}
              >
                <Icon name="arrow-up-right" className="w-4 h-4" />
                <span>Pemasukan</span>
              </button>

              <button
                type="button"
                onClick={() => handleTypeSwitch('Pengeluaran')}
                className={`py-3 px-4 rounded-DEFAULT text-label-lg border transition-colors duration-state-change flex items-center justify-center gap-2 ${
                  txType === 'Pengeluaran'
                    ? 'bg-deep-slate-teal text-light-on-tertiary border-deep-slate-teal font-bold'
                    : 'bg-light-surface-variant text-warm-charcoal border-light-outline-variant hover:bg-teal-tint'
                }`}
              >
                <Icon name="arrow-down-right" className="w-4 h-4" />
                <span>Pengeluaran</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-category" className="block text-label-lg text-warm-charcoal mb-1.5">
                Kategori
              </label>
              <select
                id="modal-category"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              >
                {txType === 'Pemasukan' ? (
                  <>
                    <option value="Iuran Warga">Iuran Warga</option>
                    <option value="Donasi">Donasi</option>
                  </>
                ) : (
                  <>
                    <option value="Kebersihan">Kebersihan</option>
                    <option value="Keamanan">Keamanan</option>
                    <option value="Perbaikan">Perbaikan</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="modal-date" className="block text-label-lg text-warm-charcoal mb-1.5">
                Tanggal
              </label>
              <input
                id="modal-date"
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>
          </div>

          <div>
            <label htmlFor="modal-desc" className="block text-label-lg text-warm-charcoal mb-1.5">
              Nama Warga / Keterangan
            </label>
            <input
              id="modal-desc"
              type="text"
              placeholder={
                txType === 'Pemasukan'
                  ? 'Contoh: Iuran Bulanan — Rumah No. 09'
                  : 'Contoh: Token Listrik Pos Ronda'
              }
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
            />
          </div>

          <div>
            <label htmlFor="modal-amount" className="block text-label-lg text-warm-charcoal mb-1.5">
              Nominal (Rp)
            </label>
            <input
              id="modal-amount"
              type="number"
              min="1000"
              step="1000"
              placeholder="300000"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md tabular-nums focus:border-modern-teal focus:ring-modern-teal"
            />
            <div className="flex flex-wrap gap-2 mt-2.5">
              {[100000, 150000, 300000, 600000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTxAmount(String(preset))}
                  className="px-3 py-1 rounded-full bg-soft-lime-cream text-warm-charcoal text-label-sm hover:bg-fresh-mint transition-colors tabular-nums"
                >
                  {formatRupiah(preset)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-md bg-soft-lime-cream px-4 py-3 border border-light-outline-variant flex items-center justify-between gap-4">
            <span className="text-label-sm text-warm-charcoal">
              Ringkasan ({txType} • {txCategory})
            </span>
            <span className="font-headline text-title-md text-warm-charcoal tabular-nums">
              {txType === 'Pemasukan' ? '+ ' : '- '}
              {formatRupiah(numericPreview)}
            </span>
          </div>

          <footer className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center px-5 py-3 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant font-body text-label-lg hover:bg-soft-lime-cream transition-colors duration-state-change"
            >
              <span>Batal</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary hover:-translate-y-0.5 transition-transform transition-colors duration-state-change ease-state-change disabled:opacity-60"
            >
              <Icon name="plus-circle" className="w-4 h-4" />
              <span>{submitting ? 'Menyimpan...' : 'Simpan Transaksi'}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
