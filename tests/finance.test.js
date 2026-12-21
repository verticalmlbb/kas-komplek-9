import { describe, it, expect } from 'vitest';
import {
  VALID_CATEGORIES,
  isValidPeriod,
  isValidIsoDate,
  isValidCategoryForType,
  listPeriodsBetween,
  computePeriodSummary,
  computeResidentArrears,
  computeDuesSummary,
  sanitizeCsvCell,
  formatTransactionsCsv,
} from '../server/domain/finance.js';
import { INITIAL_TRANSACTIONS, INITIAL_RESIDENTS } from '../server/db/seed.js';

describe('Validasi periode, tanggal, dan kategori kas', () => {
  it('memvalidasi format periode YYYY-MM', () => {
    expect(isValidPeriod('2026-12')).toBe(true);
    expect(isValidPeriod('2026-01')).toBe(true);
    expect(isValidPeriod('2026-13')).toBe(false);
    expect(isValidPeriod('2026-00')).toBe(false);
    expect(isValidPeriod('26-12')).toBe(false);
  });

  it('memvalidasi tanggal kalender YYYY-MM-DD', () => {
    expect(isValidIsoDate('2026-12-20')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
  });

  it('memvalidasi kesesuaian tipe dan kategori transaksi', () => {
    expect(VALID_CATEGORIES.Pemasukan).toEqual(['Iuran Warga', 'Donasi']);
    expect(isValidCategoryForType('Pemasukan', 'Iuran Warga')).toBe(true);
    expect(isValidCategoryForType('Pemasukan', 'Kebersihan')).toBe(false);
    expect(isValidCategoryForType('Pengeluaran', 'Keamanan')).toBe(true);
    expect(isValidCategoryForType('Pengeluaran', 'Donasi')).toBe(false);
  });

  it('menghasilkan rentang periode lintas tahun dengan benar', () => {
    expect(listPeriodsBetween('2026-10', '2027-02')).toEqual([
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
    expect(listPeriodsBetween('2026-12', '2026-10')).toEqual([]);
  });
});

describe('Perhitungan saldo, arus kas bulanan, dan invarian akuntansi', () => {
  it('menghitung saldo awal, pemasukan/pengeluaran, dan saldo akhir dengan tepat pada data awal Komplek 9', () => {
    // Okt 2026: +1.800.000 - 720.000 = 1.080.000
    // Nov 2026: +1.650.000 - 650.000 = 1.000.000 (akumulasi opening Des = 2.080.000)
    // Des 2026: +1.700.000 - 680.000 = 1.020.000 (closing Des = 3.100.000)
    const dec = computePeriodSummary(INITIAL_TRANSACTIONS, '2026-12');

    expect(dec.openingBalance).toBe(2080000);
    expect(dec.monthIncome).toBe(1700000);
    expect(dec.monthExpense).toBe(680000);
    expect(dec.netCashflow).toBe(1020000);
    expect(dec.closingBalance).toBe(3100000);
    expect(dec.balance).toBe(3100000);
    expect(dec.openingBalance + dec.monthIncome - dec.monthExpense).toBe(dec.closingBalance);
    expect(dec.availablePeriods).toEqual(['2026-12', '2026-11', '2026-10']);
    expect(dec.monthlySeries).toHaveLength(3);
  });

  it('menjaga invarian closingBalance === openingBalance + netCashflow pada bulan tengah (Nov 2026)', () => {
    const nov = computePeriodSummary(INITIAL_TRANSACTIONS, '2026-11');

    expect(nov.openingBalance).toBe(1080000);
    expect(nov.monthIncome).toBe(1650000);
    expect(nov.monthExpense).toBe(650000);
    expect(nov.closingBalance).toBe(2080000);
    // Total saldo seluruh waktu tetap 3.100.000 karena mencakup transaksi Desember
    expect(nov.balance).toBe(3100000);
  });

  it('menolak nominal non-integer atau negatif', () => {
    expect(() =>
      computePeriodSummary([{ date: '2026-12-01', type: 'Pemasukan', amount: 150.5 }], '2026-12')
    ).toThrow();
    expect(() =>
      computePeriodSummary([{ date: '2026-12-01', type: 'Pemasukan', amount: -1000 }], '2026-12')
    ).toThrow();
  });
});

describe('Perhitungan iuran bulanan & tunggakan lintas bulan', () => {
  it('menghitung kepatuhan 9/12 (75%) dan total tunggakan Rp 450.000 pada Desember 2026', () => {
    const duesRows = [];
    for (const res of INITIAL_RESIDENTS) {
      duesRows.push({ residentId: res.id, period: '2026-10', status: 'PAID', dueAmount: 150000, paidAmount: 150000 });
      duesRows.push({ residentId: res.id, period: '2026-11', status: 'PAID', dueAmount: 150000, paidAmount: 150000 });
      duesRows.push({
        residentId: res.id,
        period: '2026-12',
        status: res.paidDec ? 'PAID' : 'UNPAID',
        dueAmount: 150000,
        paidAmount: res.paidDec ? 150000 : 0,
        paidAt: res.paidDec ? '2026-12-15' : null,
      });
    }

    const summary = computeDuesSummary(INITIAL_RESIDENTS, duesRows, '2026-12');
    expect(summary.paidCount).toBe(9);
    expect(summary.totalResidents).toBe(12);
    expect(summary.compliancePercent).toBe(75);
    expect(summary.totalArrears).toBe(450000);

    const res09 = summary.items.find((r) => r.id === 'res-09');
    expect(res09.paid).toBe(false);
    expect(res09.arrearsMonths).toBe(1);
    expect(res09.arrearsAmount).toBe(150000);
  });

  it('menghitung akumulasi tunggakan multi-bulan termasuk bulan baru yang belum ada barisnya', () => {
    const resident = { id: 'res-09', houseNo: 'No. 09', name: 'Bpk. Teguh', monthlyDues: 150000, startPeriod: '2026-10' };
    const duesRows = [
      { residentId: 'res-09', period: '2026-10', status: 'PAID', dueAmount: 150000, paidAmount: 150000 },
      { residentId: 'res-09', period: '2026-11', status: 'UNPAID', dueAmount: 150000, paidAmount: 0 },
      { residentId: 'res-09', period: '2026-12', status: 'UNPAID', dueAmount: 150000, paidAmount: 0 },
      // 2027-01 belum dibuat barisnya di DB -> otomatis terhitung menunggak
    ];

    const result = computeResidentArrears(resident, duesRows, '2027-01');
    expect(result.paid).toBe(false);
    expect(result.arrearsMonths).toBe(3);
    expect(result.arrearsAmount).toBe(450000);
    expect(result.unpaidPeriods).toEqual(['2026-11', '2026-12', '2027-01']);
  });
});

describe('Ekspor CSV aman terhadap formula injection', () => {
  it('mengamankan karakter awal berbahaya (=, +, -, @) dan tanda kutip ganda', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1234')).toBe('"\'+1234"');
    expect(sanitizeCsvCell('-SUM(A1)')).toBe('"\'-SUM(A1)"');
    expect(sanitizeCsvCell('@evil')).toBe('"\'@evil"');

    const csv = formatTransactionsCsv([
      {
        date: '2026-12-20',
        type: 'Pemasukan',
        category: 'Iuran Warga',
        description: '=HYPERLINK("http://bad","Rumah 09")',
        amount: 150000,
      },
    ]);

    expect(csv).toBe(
      'Tanggal,Tipe,Kategori,Keterangan,Nominal (Rp)\n2026-12-20,Pemasukan,"Iuran Warga","\'=HYPERLINK(""http://bad"",""Rumah 09"")",150000'
    );
  });
});
