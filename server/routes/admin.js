import express from 'express';
import { clearOperationalData, resetDatabaseToSeed } from '../db/seed.js';
import { requireAdmin } from '../middleware/auth.js';
import { buildDashboardSummary } from '../services/summary.js';

export function createAdminRouter(db) {
  const router = express.Router();

  router.post('/clear', requireAdmin, (req, res) => {
    clearOperationalData(db, req.user.id);
    const summary = buildDashboardSummary(db);
    return res.status(200).json({
      ok: true,
      summary,
    });
  });

  router.post('/reset', requireAdmin, (req, res) => {
    resetDatabaseToSeed(db, req.user.id);
    const summary = buildDashboardSummary(db);
    return res.status(200).json({
      ok: true,
      summary,
    });
  });

  return router;
}
