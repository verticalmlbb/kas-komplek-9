import React from 'react';

export function SpeedCoinLogo({ size = 40, className = '' }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}logo.jpg`}
      alt="Logo Kas Komplek 9 Gang Arab"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-DEFAULT bg-surface-white object-contain ${className}`}
    />
  );
}
