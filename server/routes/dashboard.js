import express from 'express';
import { buildDashboardSummary } from '../services/summary.js';
import { sendError } from '../utils/errors.js';

export function createDashboardRouter(db) {
  const router = express.Router();

  router.get('/summary', (req, res) => {
    try {
      const requestedPeriod = typeof req.query.period === 'string' ? req.query.period.trim() : undefined;
      const summary = buildDashboardSummary(db, requestedPeriod);
      return res.status(200).json(summary);
    } catch (err) {
      if (err.status === 400) {
        return sendError(res, 400, err.code || 'VALIDATION_ERROR', err.message);
      }
      throw err;
    }
  });

  return router;
}
