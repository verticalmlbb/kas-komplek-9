import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/connection.js';
import {
  computeDuesSummary,
  computeResidentArrears,
  isValidIsoDate,
  isValidPeriod,
} from '../domain/finance.js';
import { requireAdmin } from '../middleware/auth.js';
import { buildDashboardSummary, resolveActivePeriod } from '../services/summary.js';
import { formatZodErrors, sendError } from '../utils/errors.js';

const updateDuesSchema = z.object({
  period: z.string().trim().refine(isValidPeriod, 'Format periode harus YYYY-MM.'),
  paid: z.boolean({ required_error: 'Status paid (boolean) wajib diisi.' }),
  date: z.string().trim().refine(isValidIsoDate, 'Format tanggal harus YYYY-MM-DD.').optional(),
});

const createResidentSchema = z.object({
  houseNo: z.string().trim().min(1, 'Nomor rumah wajib diisi.').max(30),
  name: z.string().trim().min(2, 'Nama warga minimal 2 karakter.').max(100),
  monthlyDues: z
    .number({ invalid_type_error: 'Nominal iuran harus berupa angka.' })
    .int('Nominal iuran harus bilangan bulat Rupiah.')
    .min(1000, 'Nominal iuran minimal Rp 1.000.')
    .max(100_000_000, 'Nominal iuran terlalu besar.')
    .optional()
    .default(300000),
  startPeriod: z
    .string()
    .trim()
    .refine(isValidPeriod, 'Format periode mulai harus YYYY-MM.')
    .optional(),
});

const updateResidentSchema = z.object({
  houseNo: z.string().trim().min(1, 'Nomor rumah wajib diisi.').max(30),
  name: z.string().trim().min(2, 'Nama warga minimal 2 karakter.').max(100),
  monthlyDues: z
    .number({ invalid_type_error: 'Nominal iuran harus berupa angka.' })
    .int('Nominal iuran harus bilangan bulat Rupiah.')
    .min(1000, 'Nominal iuran minimal Rp 1.000.')
    .max(100_000_000, 'Nominal iuran terlalu besar.'),
  startPeriod: z.string().trim().refine(isValidPeriod, 'Format periode mulai harus YYYY-MM.'),
});

function resolvePaymentDate(period, providedDate) {
  if (providedDate) {
    if (!providedDate.startsWith(period)) {
      const err = new Error(`Tanggal pembayaran (${providedDate}) harus berada pada periode ${period}.`);
      err.status = 400;
      err.code = 'DATE_PERIOD_MISMATCH';
      throw err;
    }
    return providedDate;
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  return todayIso.startsWith(period) ? todayIso : `${period}-15`;
}

export function createResidentsRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    try {
      const requestedPeriod = typeof req.query.period === 'string' ? req.query.period.trim() : undefined;
      const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : 'Semua';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

      if (!['Semua', 'Lunas', 'Belum Bayar'].includes(statusFilter)) {
        return sendError(res, 400, 'INVALID_STATUS', 'Filter status harus Semua, Lunas, atau Belum Bayar.');
      }

      const targetPeriod = resolveActivePeriod(db, requestedPeriod);
      const residents = db
        .prepare(`
          SELECT id, house_no AS houseNo, name, monthly_dues AS monthlyDues, start_period AS startPeriod, is_active AS isActive
          FROM residents
          WHERE is_active = 1
          ORDER BY house_no ASC
        `)
        .all();

      const duesRows = db
        .prepare(`
          SELECT id, resident_id AS residentId, period, status, due_amount AS dueAmount, paid_amount AS paidAmount, paid_at AS paidAt, transaction_id AS transactionId
          FROM dues_payments
        `)
        .all();

      const obstacleRows = db
        .prepare(`
          SELECT id, resident_id AS residentId, house_no AS houseNo, period, reason, content, message_date AS date, resolved
          FROM messages
          WHERE category = 'kendala_pembayaran'
            AND (period = ? OR period IS NULL)
          ORDER BY message_date DESC, created_at DESC
        `)
        .all(targetPeriod);

      const obstacleByResidentId = new Map();
      const obstacleByHouse = new Map();
      for (const obs of obstacleRows) {
        if (obs.residentId && !obstacleByResidentId.has(obs.residentId)) {
          obstacleByResidentId.set(obs.residentId, obs);
        }
        const houseKey = (obs.houseNo || '').trim().toLowerCase();
        if (houseKey && !obstacleByHouse.has(houseKey)) {
          obstacleByHouse.set(houseKey, obs);
        }
      }

      const duesSummary = computeDuesSummary(residents, duesRows, targetPeriod);
      const itemsWithObstacle = duesSummary.items.map((item) => {
        const matchedObs =
          obstacleByResidentId.get(item.id) ||
          obstacleByHouse.get((item.houseNo || '').trim().toLowerCase()) ||
          null;
        return {
          ...item,
          obstacleReport: matchedObs
            ? {
                id: matchedObs.id,
                reason: matchedObs.reason,
                text: matchedObs.content,
                date: matchedObs.date,
                resolved: Boolean(matchedObs.resolved),
              }
            : null,
        };
      });

      const filteredItems = itemsWithObstacle.filter((item) => {
        if (statusFilter === 'Lunas' && !item.paid) return false;
        if (statusFilter === 'Belum Bayar' && item.paid) return false;
        if (q) {
          const matchName = item.name.toLowerCase().includes(q);
          const matchHouse = item.houseNo.toLowerCase().includes(q);
          if (!matchName && !matchHouse) return false;
        }
        return true;
      });

      return res.status(200).json({
        period: duesSummary.period,
        paidCount: duesSummary.paidCount,
        totalCount: duesSummary.totalResidents,
        compliancePercent: duesSummary.compliancePercent,
        totalArrears: duesSummary.totalArrears,
        items: filteredItems,
      });
    } catch (err) {
      if (err.status === 400) {
        return sendError(res, 400, err.code || 'VALIDATION_ERROR', err.message);
      }
      throw err;
    }
  });

  router.post('/', requireAdmin, (req, res) => {
    const parsed = createResidentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data warga tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const { houseNo, name, monthlyDues, startPeriod } = parsed.data;
    const effectiveStartPeriod = startPeriod || new Date().toISOString().slice(0, 7);

    const dup = db
      .prepare('SELECT id FROM residents WHERE LOWER(house_no) = LOWER(?) AND is_active = 1')
      .get(houseNo);
    if (dup) {
      return sendError(
        res,
        409,
        'DUPLICATE_HOUSE',
        `Nomor rumah "${houseNo}" sudah terdaftar.`
      );
    }

    const residentId = `res-${randomUUID()}`;
    withTransaction(db, () => {
      db.prepare(`
        INSERT INTO residents (id, house_no, name, monthly_dues, start_period, is_active)
        VALUES (?, ?, ?, ?, ?, 1)
      `).run(residentId, houseNo, name, monthlyDues, effectiveStartPeriod);

      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
        VALUES (?, ?, 'RESIDENT_CREATED', 'resident', ?, ?)
      `).run(
        `log-${randomUUID()}`,
        req.user.id,
        residentId,
        JSON.stringify({ houseNo, name, monthlyDues, startPeriod: effectiveStartPeriod })
      );
    });

    const summary = buildDashboardSummary(db, effectiveStartPeriod);
    return res.status(201).json({
      item: {
        id: residentId,
        houseNo,
        name,
        amount: monthlyDues,
        paid: false,
        paidAt: null,
        arrearsMonths: 1,
        arrearsAmount: monthlyDues,
        unpaidPeriods: [effectiveStartPeriod],
      },
      summary,
    });
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    const residentId = req.params.id;
    const existing = db
      .prepare('SELECT id, house_no AS houseNo, name FROM residents WHERE id = ?')
      .get(residentId);

    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Data warga tidak ditemukan.');
    }

    withTransaction(db, () => {
      db.prepare('DELETE FROM residents WHERE id = ?').run(residentId);
      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
        VALUES (?, ?, 'RESIDENT_DELETED', 'resident', ?, ?)
      `).run(`log-${randomUUID()}`, req.user.id, residentId, JSON.stringify(existing));
    });

    const summary = buildDashboardSummary(db);
    return res.status(200).json({ deletedId: residentId, summary });
  });

  router.patch('/:id', requireAdmin, (req, res) => {
    const parsed = updateResidentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data warga tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const residentId = req.params.id;
    const { houseNo, name, monthlyDues, startPeriod } = parsed.data;

    const existing = db
      .prepare('SELECT id, house_no AS houseNo, name, monthly_dues AS monthlyDues, start_period AS startPeriod FROM residents WHERE id = ? AND is_active = 1')
      .get(residentId);

    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Data warga tidak ditemukan.');
    }

    const dup = db
      .prepare('SELECT id FROM residents WHERE LOWER(house_no) = LOWER(?) AND id != ? AND is_active = 1')
      .get(houseNo, residentId);
    if (dup) {
      return sendError(res, 409, 'DUPLICATE_HOUSE', `Nomor rumah "${houseNo}" sudah terdaftar.`);
    }

    withTransaction(db, () => {
      db.prepare(`
        UPDATE residents
        SET house_no = ?, name = ?, monthly_dues = ?, start_period = ?
        WHERE id = ?
      `).run(houseNo, name, monthlyDues, startPeriod, residentId);

      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
        VALUES (?, ?, 'RESIDENT_UPDATED', 'resident', ?, ?)
      `).run(
        `log-${randomUUID()}`,
        req.user.id,
        residentId,
        JSON.stringify({ before: existing, after: { houseNo, name, monthlyDues, startPeriod } })
      );
    });

    const activePeriod = resolveActivePeriod(db);
    const duesRows = db
      .prepare(`
        SELECT id, resident_id AS residentId, period, status, due_amount AS dueAmount, paid_amount AS paidAmount, paid_at AS paidAt
        FROM dues_payments
        WHERE resident_id = ?
      `)
      .all(residentId);

    const updatedRow = {
      id: residentId,
      houseNo,
      name,
      monthlyDues,
      startPeriod,
    };
    const arrears = computeResidentArrears(updatedRow, duesRows, activePeriod);
    const summary = buildDashboardSummary(db, activePeriod);

    return res.status(200).json({
      item: {
        id: residentId,
        houseNo,
        name,
        amount: monthlyDues,
        startPeriod,
        paid: arrears.paid,
        paidAt: arrears.paidAt,
        arrearsMonths: arrears.arrearsMonths,
        arrearsAmount: arrears.arrearsAmount,
        unpaidPeriods: arrears.unpaidPeriods,
      },
      summary,
    });
  });

  router.patch('/:id/dues', requireAdmin, (req, res) => {
    const parsed = updateDuesSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data pembaruan iuran tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const residentId = req.params.id;
    const { period, paid, date } = parsed.data;

    let paymentDate;
    try {
      paymentDate = resolvePaymentDate(period, date);
    } catch (err) {
      return sendError(res, 400, err.code || 'VALIDATION_ERROR', err.message);
    }

    const residentRow = db
      .prepare(`
        SELECT id, house_no AS houseNo, name, monthly_dues AS monthlyDues, start_period AS startPeriod, is_active AS isActive
        FROM residents
        WHERE id = ? AND is_active = 1
      `)
      .get(residentId);

    if (!residentRow) {
      return sendError(res, 404, 'NOT_FOUND', 'Data warga tidak ditemukan.');
    }

    withTransaction(db, () => {
      const existingDues = db
        .prepare(`
          SELECT id, status, due_amount AS dueAmount, paid_amount AS paidAmount, transaction_id AS transactionId
          FROM dues_payments
          WHERE resident_id = ? AND period = ?
        `)
        .get(residentId, period);

      if (paid) {
        if (existingDues?.status === 'PAID') {
          return; // Idempotent: tidak membuat transaksi ganda
        }

        const txId = `tx-${randomUUID()}`;
        const desc = `Iuran Bulanan — Rumah ${residentRow.houseNo} (${residentRow.name}) [${period}]`;

        db.prepare(`
          INSERT INTO transactions (id, tx_date, type, category, description, amount, resident_id, created_by)
          VALUES (?, ?, 'Pemasukan', 'Iuran Warga', ?, ?, ?, ?)
        `).run(txId, paymentDate, desc, residentRow.monthlyDues, residentId, req.user.id);

        if (existingDues) {
          db.prepare(`
            UPDATE dues_payments
            SET status = 'PAID',
                due_amount = ?,
                paid_amount = ?,
                paid_at = ?,
                transaction_id = ?,
                updated_by = ?,
                updated_at = datetime('now')
            WHERE id = ?
          `).run(residentRow.monthlyDues, residentRow.monthlyDues, paymentDate, txId, req.user.id, existingDues.id);
        } else {
          db.prepare(`
            INSERT INTO dues_payments (id, resident_id, period, status, due_amount, paid_amount, paid_at, transaction_id, updated_by)
            VALUES (?, ?, ?, 'PAID', ?, ?, ?, ?, ?)
          `).run(
            `dues-${residentId}-${period}`,
            residentId,
            period,
            residentRow.monthlyDues,
            residentRow.monthlyDues,
            paymentDate,
            txId,
            req.user.id
          );
        }

        db.prepare(`
          INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
          VALUES (?, ?, 'DUES_MARKED_PAID', 'resident', ?, ?)
        `).run(
          `log-${randomUUID()}`,
          req.user.id,
          residentId,
          JSON.stringify({ period, amount: residentRow.monthlyDues, transactionId: txId })
        );
      } else {
        if (existingDues?.status === 'PAID') {
          if (existingDues.transactionId) {
            const linkedCountRow = db
              .prepare('SELECT COUNT(*) AS cnt FROM dues_payments WHERE transaction_id = ?')
              .get(existingDues.transactionId);
            const linkedTx = db
              .prepare('SELECT id, amount FROM transactions WHERE id = ?')
              .get(existingDues.transactionId);

            if (linkedTx) {
              if (linkedCountRow.cnt <= 1 && linkedTx.amount <= existingDues.paidAmount) {
                db.prepare('DELETE FROM transactions WHERE id = ?').run(linkedTx.id);
              } else if (linkedTx.amount > existingDues.paidAmount) {
                db.prepare('UPDATE transactions SET amount = amount - ? WHERE id = ?').run(
                  existingDues.paidAmount,
                  linkedTx.id
                );
              }
            }
          }

          db.prepare(`
            UPDATE dues_payments
            SET status = 'UNPAID',
                paid_amount = 0,
                paid_at = NULL,
                transaction_id = NULL,
                updated_by = ?,
                updated_at = datetime('now')
            WHERE id = ?
          `).run(req.user.id, existingDues.id);

          db.prepare(`
            INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
            VALUES (?, ?, 'DUES_MARKED_UNPAID', 'resident', ?, ?)
          `).run(
            `log-${randomUUID()}`,
            req.user.id,
            residentId,
            JSON.stringify({ period, revertedAmount: existingDues.paidAmount })
          );
        } else if (!existingDues) {
          db.prepare(`
            INSERT INTO dues_payments (id, resident_id, period, status, due_amount, paid_amount, paid_at, transaction_id, updated_by)
            VALUES (?, ?, ?, 'UNPAID', ?, 0, NULL, NULL, ?)
          `).run(`dues-${residentId}-${period}`, residentId, period, residentRow.monthlyDues, req.user.id);
        }
      }
    });

    const duesRows = db
      .prepare(`
        SELECT id, resident_id AS residentId, period, status, due_amount AS dueAmount, paid_amount AS paidAmount, paid_at AS paidAt
        FROM dues_payments
        WHERE resident_id = ?
      `)
      .all(residentId);

    const arrears = computeResidentArrears(residentRow, duesRows, period);
    const summary = buildDashboardSummary(db, period);

    return res.status(200).json({
      resident: {
        id: residentRow.id,
        houseNo: residentRow.houseNo,
        name: residentRow.name,
        amount: residentRow.monthlyDues,
        paid: arrears.paid,
        paidAt: arrears.paidAt,
        arrearsMonths: arrears.arrearsMonths,
        arrearsAmount: arrears.arrearsAmount,
        unpaidPeriods: arrears.unpaidPeriods,
      },
      summary,
    });
  });

  return router;
}
