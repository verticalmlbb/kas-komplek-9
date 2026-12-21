export const VALID_CATEGORIES = {
  Pemasukan: ['Iuran Warga', 'Donasi'],
  Pengeluaran: ['Kebersihan', 'Keamanan', 'Perbaikan'],
};

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const LONG_MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export function isValidPeriod(period) {
  return typeof period === 'string' && PERIOD_REGEX.test(period);
}

export function isValidIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidCategoryForType(type, category) {
  const allowed = VALID_CATEGORIES[type];
  return Array.isArray(allowed) && allowed.includes(category);
}

export function formatPeriodLabel(period) {
  if (!isValidPeriod(period)) return period || '-';
  const [year, month] = period.split('-');
  return `${SHORT_MONTHS_ID[Number(month) - 1]} ${year}`;
}

export function formatPeriodLongLabel(period) {
  if (!isValidPeriod(period)) return period || '-';
  const [year, month] = period.split('-');
  return `${LONG_MONTHS_ID[Number(month) - 1]} ${year}`;
}

/**
 * Mengembalikan daftar periode YYYY-MM inklusif dari startPeriod hingga endPeriod.
 */
export function listPeriodsBetween(startPeriod, endPeriod) {
  if (!isValidPeriod(startPeriod) || !isValidPeriod(endPeriod) || startPeriod > endPeriod) {
    return [];
  }
  const [sy, sm] = startPeriod.split('-').map(Number);
  const [ey, em] = endPeriod.split('-').map(Number);

  const periods = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    periods.push(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return periods;
}

function toSafeRupiahInt(value) {
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num < 0) {
    throw new Error(`Nominal Rupiah tidak valid: ${value}`);
  }
  return num;
}

/**
 * Menghitung ringkasan saldo total, saldo awal/akhir periode, arus kas bulanan, dan seri grafik.
 * @param {Array<{date?: string, tx_date?: string, period?: string, type: string, amount: number}>} transactions
 * @param {string} targetPeriod - Format YYYY-MM
 */
export function computePeriodSummary(transactions, targetPeriod) {
  if (!isValidPeriod(targetPeriod)) {
    throw new Error(`Format periode tidak valid: ${targetPeriod}`);
  }

  let totalIncomeAll = 0;
  let totalExpenseAll = 0;
  let openingIncome = 0;
  let openingExpense = 0;
  let monthIncome = 0;
  let monthExpense = 0;

  const seriesMap = new Map();

  for (const tx of transactions) {
    const amount = toSafeRupiahInt(tx.amount);
    const txPeriod = tx.period || (tx.date || tx.tx_date || '').slice(0, 7);
    if (!isValidPeriod(txPeriod)) continue;

    if (!seriesMap.has(txPeriod)) {
      seriesMap.set(txPeriod, {
        period: txPeriod,
        bulan: formatPeriodLabel(txPeriod),
        Pemasukan: 0,
        Pengeluaran: 0,
      });
    }
    const bucket = seriesMap.get(txPeriod);

    if (tx.type === 'Pemasukan') {
      totalIncomeAll += amount;
      bucket.Pemasukan += amount;
      if (txPeriod < targetPeriod) openingIncome += amount;
      if (txPeriod === targetPeriod) monthIncome += amount;
    } else if (tx.type === 'Pengeluaran') {
      totalExpenseAll += amount;
      bucket.Pengeluaran += amount;
      if (txPeriod < targetPeriod) openingExpense += amount;
      if (txPeriod === targetPeriod) monthExpense += amount;
    } else {
      throw new Error(`Tipe transaksi tidak dikenal: ${tx.type}`);
    }
  }

  const balance = totalIncomeAll - totalExpenseAll;
  const openingBalance = openingIncome - openingExpense;
  const netCashflow = monthIncome - monthExpense;
  const closingBalance = openingBalance + netCashflow;

  const sortedPeriodsAsc = Array.from(seriesMap.keys()).sort();
  const monthlySeries = sortedPeriodsAsc.map((p) => seriesMap.get(p));
  const availablePeriods = [...sortedPeriodsAsc].reverse();

  return {
    period: targetPeriod,
    periodLabel: formatPeriodLongLabel(targetPeriod),
    availablePeriods,
    balance,
    openingBalance,
    closingBalance,
    monthIncome,
    monthExpense,
    netCashflow,
    monthlySeries,
  };
}

/**
 * Menghitung status iuran pada targetPeriod serta akumulasi tunggakan lintas bulan hingga targetPeriod.
 */
export function computeResidentArrears(resident, duesRows, upToPeriod) {
  if (!isValidPeriod(upToPeriod)) {
    throw new Error(`Format periode tidak valid: ${upToPeriod}`);
  }

  const monthlyDues = toSafeRupiahInt(resident.monthlyDues ?? resident.monthly_dues);
  const startPeriod = resident.startPeriod ?? resident.start_period ?? upToPeriod;
  const duesByPeriod = new Map();

  for (const row of duesRows) {
    if ((row.residentId ?? row.resident_id) === resident.id) {
      duesByPeriod.set(row.period, row);
    }
  }

  const currentRow = duesByPeriod.get(upToPeriod);
  const paid = Boolean(currentRow && currentRow.status === 'PAID');
  const paidAt = paid ? (currentRow.paidAt ?? currentRow.paid_at ?? null) : null;

  const periodsToCheck = listPeriodsBetween(startPeriod, upToPeriod);
  const unpaidPeriods = [];
  let arrearsAmount = 0;

  for (const p of periodsToCheck) {
    const row = duesByPeriod.get(p);
    if (!row) {
      unpaidPeriods.push(p);
      arrearsAmount += monthlyDues;
      continue;
    }
    if (row.status !== 'PAID') {
      const dueAmt = toSafeRupiahInt(row.dueAmount ?? row.due_amount ?? monthlyDues);
      const paidAmt = toSafeRupiahInt(row.paidAmount ?? row.paid_amount ?? 0);
      const remaining = Math.max(0, dueAmt - paidAmt);
      if (remaining > 0) {
        unpaidPeriods.push(p);
        arrearsAmount += remaining;
      }
    }
  }

  return {
    paid,
    paidAt,
    arrearsMonths: unpaidPeriods.length,
    arrearsAmount,
    unpaidPeriods,
  };
}

/**
 * Menghitung daftar warga lengkap dengan status bulan aktif, kepatuhan, dan total tunggakan kompleks.
 */
export function computeDuesSummary(residents, duesRows, targetPeriod) {
  if (!isValidPeriod(targetPeriod)) {
    throw new Error(`Format periode tidak valid: ${targetPeriod}`);
  }

  const activeResidents = residents.filter((r) => (r.isActive ?? r.is_active ?? 1) === 1);
  let paidCount = 0;
  let totalArrears = 0;

  const items = activeResidents.map((res) => {
    const monthlyDues = toSafeRupiahInt(res.monthlyDues ?? res.monthly_dues);
    const arrearsInfo = computeResidentArrears(res, duesRows, targetPeriod);
    if (arrearsInfo.paid) paidCount += 1;
    totalArrears += arrearsInfo.arrearsAmount;

    return {
      id: res.id,
      houseNo: res.houseNo ?? res.house_no,
      name: res.name,
      amount: monthlyDues,
      startPeriod: res.startPeriod ?? res.start_period ?? targetPeriod,
      paid: arrearsInfo.paid,
      paidAt: arrearsInfo.paidAt,
      arrearsMonths: arrearsInfo.arrearsMonths,
      arrearsAmount: arrearsInfo.arrearsAmount,
      unpaidPeriods: arrearsInfo.unpaidPeriods,
    };
  });

  const totalResidents = activeResidents.length;
  const compliancePercent = totalResidents > 0 ? Math.round((paidCount / totalResidents) * 100) : 0;

  return {
    period: targetPeriod,
    paidCount,
    totalResidents,
    compliancePercent,
    totalArrears,
    items,
  };
}

/**
 * Mengamankan sel CSV dari formula injection (=, +, -, @, tab, CR) dan meng-escape tanda kutip ganda.
 */
export function sanitizeCsvCell(value, { alwaysQuote = false } = {}) {
  const raw = String(value ?? '');
  const safe = FORMULA_PREFIX_REGEX.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  if (alwaysQuote || /[",\n\r]/.test(safe) || safe !== raw) {
    return `"${escaped}"`;
  }
  return escaped;
}

/**
 * Menghasilkan konten CSV laporan transaksi kas yang aman dan siap dibuka di Excel / Google Sheets.
 */
export function formatTransactionsCsv(transactions) {
  const header = 'Tanggal,Tipe,Kategori,Keterangan,Nominal (Rp)';
  const rows = transactions.map((tx) => {
    const date = sanitizeCsvCell(tx.date ?? tx.tx_date);
    const type = sanitizeCsvCell(tx.type);
    const category = sanitizeCsvCell(tx.category, { alwaysQuote: true });
    const description = sanitizeCsvCell(tx.description, { alwaysQuote: true });
    const amount = toSafeRupiahInt(tx.amount);
    return `${date},${type},${category},${description},${amount}`;
  });
  return [header, ...rows].join('\n');
}
