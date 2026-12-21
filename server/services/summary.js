import {
  computeDuesSummary,
  computePeriodSummary,
  isValidPeriod,
} from '../domain/finance.js';

export function resolveActivePeriod(db, requestedPeriod) {
  if (requestedPeriod !== undefined && requestedPeriod !== '') {
    if (!isValidPeriod(requestedPeriod)) {
      const err = new Error('Format periode harus YYYY-MM.');
      err.status = 400;
      err.code = 'INVALID_PERIOD';
      throw err;
    }
    return requestedPeriod;
  }

  const latestTx = db
    .prepare('SELECT MAX(period) AS max_period FROM transactions')
    .get();
  const latestDues = db
    .prepare('SELECT MAX(period) AS max_period FROM dues_payments')
    .get();

  const candidates = [latestTx?.max_period, latestDues?.max_period].filter(Boolean).sort();
  return candidates[candidates.length - 1] || new Date().toISOString().slice(0, 7);
}

export function buildDashboardSummary(db, requestedPeriod) {
  const targetPeriod = resolveActivePeriod(db, requestedPeriod);

  const transactions = db
    .prepare(`
      SELECT id, tx_date AS date, period, type, category, description, amount, resident_id AS residentId
      FROM transactions
      ORDER BY tx_date DESC, created_at DESC
    `)
    .all();

  const residents = db
    .prepare(`
      SELECT id, house_no AS houseNo, name, monthly_dues AS monthlyDues, start_period AS startPeriod, is_active AS isActive
      FROM residents
      ORDER BY house_no ASC
    `)
    .all();

  const duesRows = db
    .prepare(`
      SELECT id, resident_id AS residentId, period, status, due_amount AS dueAmount, paid_amount AS paidAmount, paid_at AS paidAt, transaction_id AS transactionId
      FROM dues_payments
    `)
    .all();

  const cashflow = computePeriodSummary(transactions, targetPeriod);
  const dues = computeDuesSummary(residents, duesRows, targetPeriod);

  const periodSet = new Set(cashflow.availablePeriods);
  periodSet.add(targetPeriod);
  for (const d of duesRows) {
    if (isValidPeriod(d.period)) periodSet.add(d.period);
  }
  const availablePeriods = Array.from(periodSet).sort().reverse();

  return {
    ...cashflow,
    availablePeriods,
    paidCount: dues.paidCount,
    totalResidents: dues.totalResidents,
    compliancePercent: dues.compliancePercent,
    totalArrears: dues.totalArrears,
  };
}
