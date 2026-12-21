import React, { useEffect, useState } from 'react';
import { formatRupiah } from '../utils/format';
import { Icon } from './Icon';
import { SpeedCoinLogo } from './SpeedCoinLogo';

const OBSTACLE_REASONS = [
  'Belum gajian / menunggu tanggal gajian',
  'Ada kebutuhan mendadak keluarga',
  'Ingin cicil / bayar bertahap',
  'Sudah transfer, menunggu konfirmasi',
  'Kendala lainnya',
];

export function PaymentObstacleModal({
  isOpen,
  onClose,
  resident = null,
  period,
  periodLabel,
  currentUser = null,
  onSubmit,
  onError,
}) {
  const [senderName, setSenderName] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [selectedReason, setSelectedReason] = useState(OBSTACLE_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (resident) {
      setSenderName(resident.name || '');
      setHouseNo(resident.houseNo || '');
    } else if (currentUser) {
      setSenderName(currentUser.name || '');
      setHouseNo(currentUser.houseNo || '');
    } else {
      setSenderName('');
      setHouseNo('');
    }
    setSelectedReason(OBSTACLE_REASONS[0]);
    setDetails('');
  }, [isOpen, resident, currentUser]);

  if (!isOpen) return null;

  const monthlyAmount = resident?.amount || 300000;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (senderName.trim().length < 2) {
      onError?.('Mohon isi nama warga (minimal 2 karakter).');
      return;
    }

    const composedContent = details.trim()
      ? `[Kendala Kas ${periodLabel || period}] ${selectedReason} — ${details.trim()}`
      : `[Kendala Kas ${periodLabel || period}] ${selectedReason}`;

    setSubmitting(true);
    try {
      await onSubmit({
        senderName: senderName.trim(),
        houseNo: houseNo.trim() || '-',
        content: composedContent,
        category: 'kendala_pembayaran',
        residentId: resident?.id || null,
        period: period || null,
        reason: selectedReason,
      });
      onClose();
    } catch (err) {
      onError?.(err.message || 'Gagal mengirim informasi kendala pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-warm-charcoal/50 backdrop-blur-sm animate__animated animate__fadeIn anim-fast"
      role="dialog"
      aria-modal="true"
      aria-labelledby="obstacle-modal-title"
    >
      <div className="relative z-10 w-full max-w-xl bg-surface-white rounded-xl border border-light-outline-variant soft-card-shadow overflow-hidden animate__animated animate__zoomIn anim-fast">
        <header className="px-6 py-5 border-b border-light-outline-variant flex items-center justify-between gap-4 bg-unpaid-bg/70">
          <div className="flex items-center gap-3">
            <SpeedCoinLogo size={36} />
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-unpaid-bg text-unpaid-text border border-light-error-container text-label-sm mb-1">
                <Icon name="clock" className="w-3 h-3" />
                <span>Status Belum Lunas • {periodLabel || period}</span>
              </span>
              <h2 id="obstacle-modal-title" className="font-headline text-title-lg text-warm-charcoal">
                Apakah ada kendala membayar Kas Bulanan?
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela kendala pembayaran"
            className="inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant hover:bg-soft-lime-cream transition-colors duration-state-change"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-md bg-soft-lime-cream px-4 py-3 border border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-label-sm text-warm-charcoal block">
                Tagihan Kas Bulanan Warga
              </span>
              <span className="text-body-md text-light-on-surface-variant">
                Periode {periodLabel || period}
              </span>
            </div>
            <div className="text-right">
              <span className="font-headline text-title-lg text-warm-charcoal tabular-nums block">
                {formatRupiah(monthlyAmount)}
              </span>
              {resident?.arrearsMonths > 1 && (
                <span className="text-label-sm text-unpaid-text tabular-nums">
                  Total tunggakan {resident.arrearsMonths} bln: {formatRupiah(resident.arrearsAmount)}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="obs-name" className="block text-label-lg text-warm-charcoal mb-1.5">
                Nama Warga
              </label>
              <input
                id="obs-name"
                type="text"
                required
                placeholder="Contoh: Bpk. Teguh"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>
            <div>
              <label htmlFor="obs-house" className="block text-label-lg text-warm-charcoal mb-1.5">
                Nomor Rumah
              </label>
              <input
                id="obs-house"
                type="text"
                placeholder="Contoh: No. 09"
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>
          </div>

          <div>
            <label className="block text-label-lg text-warm-charcoal mb-2">
              Pilih kendala yang sedang dihadapi
            </label>
            <div className="flex flex-wrap gap-2">
              {OBSTACLE_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedReason(reason)}
                  className={`px-3.5 py-2 rounded-DEFAULT text-label-sm border transition-colors text-left ${
                    selectedReason === reason
                      ? 'bg-modern-teal text-light-on-primary-container border-modern-teal font-bold'
                      : 'bg-light-surface-variant text-warm-charcoal border-light-outline-variant hover:bg-teal-tint'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="obs-details" className="block text-label-lg text-warm-charcoal mb-1.5">
              Keterangan Tambahan / Rencana Tanggal Bayar (Opsional)
            </label>
            <textarea
              id="obs-details"
              rows="3"
              placeholder="Contoh: Mohon izin baru bisa melunasi tanggal 28 setelah gajian, atau sudah transfer atas nama..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
            />
          </div>

          <footer className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant font-body text-label-lg hover:bg-soft-lime-cream transition-colors"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary transition-colors disabled:opacity-60"
            >
              <Icon name="send" className="w-4 h-4" />
              <span>{submitting ? 'Mengirim...' : 'Kirim Info Kendala ke Pengurus'}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
