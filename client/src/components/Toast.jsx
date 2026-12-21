import React from 'react';
import { Icon } from './Icon';

export function Toast({ toast }) {
  if (!toast) return null;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-lg shadow-lg border animate__animated animate__fadeInUp anim-fast ${
        toast.tone === 'error'
          ? 'bg-unpaid-bg text-unpaid-text border-light-error-container'
          : 'bg-warm-charcoal text-soft-lime-cream border-deep-slate-teal'
      }`}
    >
      <Icon name={toast.tone === 'error' ? 'clock' : 'check-circle'} className="w-5 h-5 shrink-0" />
      <span className="text-label-lg">{toast.message}</span>
    </div>
  );
}
