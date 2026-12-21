import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/connection.js';
import { requireAdmin } from '../middleware/auth.js';
import { formatZodErrors, sendError } from '../utils/errors.js';

export const DEFAULT_SETTINGS = {
  complexName: 'Komplek 9 Gang Arab',
  rtLabel: 'RT 09',
  treasurerName: 'Bendahara Komplek',
  treasurerWhatsapp: '+62 812-9009-0909',
  serviceHours: 'Senin – Sabtu, 08.00 – 20.00 WIB',
};

const updateSettingsSchema = z.object({
  complexName: z.string().trim().min(2, 'Nama komplek minimal 2 karakter.').max(100),
  rtLabel: z.string().trim().min(1, 'Label RT/RW wajib diisi.').max(40),
  treasurerName: z.string().trim().min(2, 'Nama Bendahara minimal 2 karakter.').max(100),
  treasurerWhatsapp: z.string().trim().min(6, 'Nomor WhatsApp tidak valid.').max(30),
  serviceHours: z.string().trim().min(3, 'Jam layanan wajib diisi.').max(100),
});

export function readSettings(db) {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const stored = {};
  for (const row of rows) {
    stored[row.key] = row.value;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
  };
}

export function createSettingsRouter(db) {
  const router = express.Router();

  router.get('/', (_req, res) => {
    return res.status(200).json({ settings: readSettings(db) });
  });

  router.patch('/', requireAdmin, (req, res) => {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data pengaturan tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const nextSettings = parsed.data;
    withTransaction(db, () => {
      const upsert = db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = datetime('now')
      `);

      for (const [key, val] of Object.entries(nextSettings)) {
        upsert.run(key, val);
      }

      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
        VALUES (?, ?, 'SETTINGS_UPDATED', 'settings', 'site', ?)
      `).run(`log-${randomUUID()}`, req.user.id, JSON.stringify(nextSettings));
    });

    return res.status(200).json({ settings: readSettings(db) });
  });

  return router;
}
