const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const LONG_MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatRupiah(value) {
  const num = Number(value) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

export function formatDateID(isoDate) {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const mIdx = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${SHORT_MONTHS_ID[mIdx] || parts[1]} ${parts[0]}`;
}

export function formatPeriodLong(period) {
  if (!period || !period.includes('-')) return period || '-';
  const [year, month] = period.split('-');
  const mIdx = parseInt(month, 10) - 1;
  return `${LONG_MONTHS_ID[mIdx] || month} ${year}`;
}
