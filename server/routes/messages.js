import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { requireAdmin } from '../middleware/auth.js';
import { formatZodErrors, sendError } from '../utils/errors.js';

const createMessageSchema = z.object({
  senderName: z
    .string()
    .trim()
    .min(2, 'Nama warga minimal 2 karakter.')
    .max(100, 'Nama warga maksimal 100 karakter.'),
  houseNo: z.string().trim().max(30).optional().default('-'),
  content: z
    .string()
    .trim()
    .min(3, 'Pesan / kendala minimal 3 karakter.')
    .max(1000, 'Pesan maksimal 1000 karakter.'),
  category: z.enum(['umum', 'kendala_pembayaran']).optional().default('umum'),
  residentId: z.string().trim().optional().nullable(),
  period: z.string().trim().max(7).optional().nullable(),
  reason: z.string().trim().max(150).optional().nullable(),
});

const patchMessageSchema = z.object({
  resolved: z.boolean({ required_error: 'Status resolved (boolean) wajib diisi.' }),
});

function mapMessageRow(row) {
  return {
    id: row.id,
    sender: row.sender_name,
    house: row.house_no,
    date: row.message_date,
    text: row.content,
    category: row.category || 'umum',
    residentId: row.resident_id || null,
    period: row.period || null,
    reason: row.reason || null,
    resolved: Boolean(row.resolved),
    resolvedAt: row.resolved_at,
  };
}

export function createMessagesRouter(db) {
  const router = express.Router();

  router.get('/', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(`
        SELECT id, sender_name, house_no, message_date, content, category, resident_id, period, reason, resolved, resolved_at
        FROM messages
        ORDER BY message_date DESC, created_at DESC, id DESC
      `)
      .all();

    const items = rows.map(mapMessageRow);
    const unreadCount = items.filter((m) => !m.resolved).length;

    return res.status(200).json({
      items,
      unreadCount,
      totalCount: items.length,
    });
  });

  router.post('/', (req, res) => {
    const parsed = createMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Lengkapi nama dan pesan Anda terlebih dahulu.',
        formatZodErrors(parsed.error)
      );
    }

    const { senderName, houseNo, content, category, residentId, period, reason } = parsed.data;
    const cleanHouse = houseNo || '-';
    const messageDate = new Date().toISOString().slice(0, 10);
    const msgId = `msg-${randomUUID()}`;

    let validResidentId = null;
    if (residentId) {
      const resRow = db.prepare('SELECT id FROM residents WHERE id = ?').get(residentId);
      if (resRow) validResidentId = resRow.id;
    }

    db.prepare(`
      INSERT INTO messages (id, sender_name, house_no, message_date, content, category, resident_id, period, reason, resolved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      msgId,
      senderName,
      cleanHouse,
      messageDate,
      content,
      category,
      validResidentId,
      period || null,
      reason || null
    );

    const created = db
      .prepare(`
        SELECT id, sender_name, house_no, message_date, content, category, resident_id, period, reason, resolved, resolved_at
        FROM messages
        WHERE id = ?
      `)
      .get(msgId);

    return res.status(201).json({ item: mapMessageRow(created) });
  });

  router.patch('/:id', requireAdmin, (req, res) => {
    const parsed = patchMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data pembaruan pesan tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const msgId = req.params.id;
    const existing = db.prepare('SELECT id FROM messages WHERE id = ?').get(msgId);
    if (!existing) {
      return sendError(res, 404, 'NOT_FOUND', 'Pesan warga tidak ditemukan.');
    }

    const resolvedInt = parsed.data.resolved ? 1 : 0;
    const resolvedBy = parsed.data.resolved ? req.user.id : null;
    const resolvedAt = parsed.data.resolved ? new Date().toISOString() : null;

    db.prepare(`
      UPDATE messages
      SET resolved = ?, resolved_by = ?, resolved_at = ?
      WHERE id = ?
    `).run(resolvedInt, resolvedBy, resolvedAt, msgId);

    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
      VALUES (?, ?, 'MESSAGE_STATUS_UPDATED', 'message', ?, ?)
    `).run(
      `log-${randomUUID()}`,
      req.user.id,
      msgId,
      JSON.stringify({ resolved: parsed.data.resolved })
    );

    const updated = db
      .prepare(`
        SELECT id, sender_name, house_no, message_date, content, category, resident_id, period, reason, resolved, resolved_at
        FROM messages
        WHERE id = ?
      `)
      .get(msgId);

    const { cnt: unreadCount } = db
      .prepare('SELECT COUNT(*) AS cnt FROM messages WHERE resolved = 0')
      .get();

    return res.status(200).json({
      item: mapMessageRow(updated),
      unreadCount,
    });
  });

  return router;
}
