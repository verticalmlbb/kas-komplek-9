import React from 'react';
import { Icon } from './Icon';

export function ExportCsvModal({ isOpen, onClose, csvContent, rowCount, onCopy }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-warm-charcoal/50 backdrop-blur-sm animate__animated animate__fadeIn anim-fast"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-title"
    >
      <div className="bg-surface-white rounded-xl max-w-2xl w-full p-6 border border-light-outline-variant soft-card-shadow space-y-4 animate__animated animate__zoomIn anim-fast">
        <div className="flex items-center justify-between">
          <h3 id="export-title" className="font-headline text-title-lg text-warm-charcoal">
            Pratinjau Export CSV Laporan Kas
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="w-9 h-9 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal flex items-center justify-center hover:bg-soft-lime-cream"
          >
            <Icon name="x" className="w-4 h-4" />
          </button>
        </div>
        <p className="text-body-md text-light-on-surface-variant">
          Berikut data transaksi yang sedang tampil ({rowCount} baris). Salin format CSV di bawah untuk dibuka di Excel atau Google Sheets.
        </p>
        <textarea
          readOnly
          rows="8"
          value={csvContent}
          className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant font-mono text-mono-md text-warm-charcoal p-3"
        />
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal text-label-lg"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary"
          >
            <Icon name="copy" className="w-4 h-4" />
            <span>Salin CSV ke Clipboard</span>
          </button>
        </div>
      </div>
    </div>
  );
}
