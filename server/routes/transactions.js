import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/connection.js';
import {
  formatTransactionsCsv,
  isValidCategoryForType,
  isValidIsoDate,
  isValidPeriod,
} from '../domain/finance.js';
import { requireAdmin } from '../middleware/auth.js';
import { buildDashboardSummary } from '../services/summary.js';
import { formatZodErrors, sendError } from '../utils/errors.js';

const createTransactionSchema = z.object({
  date: z.string().trim().refine(isValidIsoDate, 'Tanggal harus valid (YYYY-MM-DD).'),
  type: z.enum(['Pemasukan', 'Pengeluaran']),
  category: z.string().trim().min(1, 'Kategori wajib dipilih.'),
  description: z
    .string()
    .trim()
    .min(3, 'Keterangan minimal 3 karakter.')
    .max(200, 'Keterangan maksimal 200 karakter.'),
  amount: z
    .number({ invalid_type_error: 'Nominal harus berupa angka.' })
    .int('Nominal harus bilangan bulat Rupiah.')
    .min(1000, 'Nominal minimal Rp 1.000.')
    .max(1_000_000_000, 'Nominal maksimal Rp 1.000.000.000.'),
});

function escapeLike(str) {
  return str.replace(/[\\%_]/g, '\\$&');
}

function queryTransactions(db, query) {
  const period = typeof query.period === 'string' ? query.period.trim() : 'ALL';
  const type = typeof query.type === 'string' ? query.type.trim() : 'Semua';
  const q = typeof query.q === 'string' ? query.q.trim() : '';

  if (period && period !== 'ALL' && !isValidPeriod(period)) {
    const err = new Error('Filter bulan harus ALL atau berformat YYYY-MM.');
    err.status = 400;
    err.code = 'INVALID_PERIOD';
    throw err;
  }

  if (type && !['Semua', 'Pemasukan', 'Pengeluaran'].includes(type)) {
    const err = new Error('Filter tipe harus Semua, Pemasukan, atau Pengeluaran.');
    err.status = 400;
    err.code = 'INVALID_TYPE';
    throw err;
  }

  const conditions = [];
  const params = [];

  if (period && period !== 'ALL') {
    conditions.push('period = ?');
    params.push(period);
  }
  if (type && type !== 'Semua') {
    conditions.push('type = ?');
    params.push(type);
  }
  if (q) {
    const pattern = `%${escapeLike(q.toLowerCase())}%`;
    conditions.push("(LOWER(description) LIKE ? ESCAPE '\\' OR LOWER(category) LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, tx_date AS date, period, type, category, description, amount, resident_id AS residentId
    FROM transactions
    ${whereClause}
    ORDER BY tx_date DESC, created_at DESC, id DESC
  `;

  return db.prepare(sql).all(...params);
}

export function createTransactionsRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    try {
      const items = queryTransactions(db, req.query);
      return res.status(200).json({ items, totalCount: items.length });
    } catch (err) {
      if (err.status === 400) {
        return sendError(res, 400, err.code || 'VALIDATION_ERROR', err.message);
      }
      throw err;
    }
  });

  router.get('/export.csv', (req, res) => {
    try {
      const items = queryTransactions(db, req.query);
      const csv = formatTransactionsCsv(items);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="laporan-kas-komplek9.csv"');
      return res.status(200).send(csv);
    } catch (err) {
      if (err.status === 400) {
        return sendError(res, 400, err.code || 'VALIDATION_ERROR', err.message);
      }
      throw err;
    }
  });

  router.post('/', requireAdmin, (req, res) => {
    const parsed = createTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data transaksi tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const { date, type, category, description, amount } = parsed.data;
    if (!isValidCategoryForType(type, category)) {
      return sendError(
        res,
        400,
        'INVALID_CATEGORY',
        `Kategori "${category}" tidak sesuai untuk tipe transaksi "${type}".`
      );
    }

    const txId = `tx-${randomUUID()}`;
    const item = withTransaction(db, () => {
      db.prepare(`
        INSERT INTO transactions (id, tx_date, type, category, description, amount, resident_id, created_by)
        VALUES (?, ?, ?, ?, ?, ?, NULL, ?)
      `).run(txId, date, type, category, description, amount, req.user.id);

      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
        VALUES (?, ?, 'TRANSACTION_CREATED', 'transaction', ?, ?)
      `).run(
        `log-${randomUUID()}`,
        req.user.id,
        txId,
        JSON.stringify({ date, type, category, amount })
      );

      return db
        .prepare(`
          SELECT id, tx_date AS date, period, type, category, description, amount, resident_id AS residentId
          FROM transactions
          WHERE id = ?
        `)
        .get(txId);
    });

    const summary = buildDashboardSummary(db, item.period);
    return res.status(201).json({ item, summary });
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    const txId = req.params.id;
    const existing = db
      .prepare('SELECT id, period, type, category, amount, description FROM transactions WHERE id = ?')
      .get(txId);

    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Transaksi tidak ditemukan.');
    }

    const revertedDues = withTransaction(db, () => {
      const linkedDues = db
        .prepare('SELECT id FROM dues_payments WHERE transaction_id = ?')
        .all(txId);

      if (linkedDues.length > 0) {
        db.prepare(`
          UPDATE dues_payments
          SET status = 'UNPAID',
              paid_amount = 0,
              paid_at = NULL,
              transaction_id = NULL,
              updated_by = ?,
              updated_at = datetime('now')
          WHERE transaction_id = ?
        `).run(req.user.id, txId);
      }

      db.prepare('DELETE FROM transactions WHERE id = ?').run(txId);

      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
        VALUES (?, ?, 'TRANSACTION_DELETED', 'transaction', ?, ?)
      `).run(
        `log-${randomUUID()}`,
        req.user.id,
        txId,
        JSON.stringify({ existing, revertedDuesCount: linkedDues.length })
      );

      return linkedDues.length > 0;
    });

    const summary = buildDashboardSummary(db, existing.period);
    return res.status(200).json({
      deletedId: txId,
      revertedDues,
      summary,
    });
  });

  return router;
}
