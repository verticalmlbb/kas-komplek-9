import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { clearSessionCookie, requireAuth, setSessionCookie } from '../middleware/auth.js';
import { formatZodErrors, sendError } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
  houseNo: z.string().trim().max(30).optional().default('Warga'),
  email: z.string().trim().email('Format email tidak valid.').max(120),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(128),
  role: z.enum(['Warga', 'Admin']).optional().default('Warga'),
  adminInviteCode: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(100),
  houseNo: z.string().trim().max(30).optional().default('Warga'),
  email: z.string().trim().email('Format email tidak valid.').max(120),
  currentPassword: z.string().optional().default(''),
  newPassword: z.string().optional().default(''),
});

export function createAuthRouter(db, options = {}) {
  const router = express.Router();
  const {
    sessionSecret,
    adminInviteCode = process.env.ADMIN_INVITE_CODE || '',
    allowDemoAdminRegister = process.env.ALLOW_DEMO_ADMIN_REGISTER === 'true',
  } = options;

  router.post('/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data pendaftaran tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const { name, houseNo, email, password, role, adminInviteCode: providedCode } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const cleanHouseNo = houseNo || 'Warga';

    if (role === 'Admin') {
      const hasValidCode = Boolean(adminInviteCode) && providedCode === adminInviteCode;
      if (!hasValidCode && !allowDemoAdminRegister) {
        return sendError(
          res,
          403,
          'ADMIN_INVITE_REQUIRED',
          'Pendaftaran akun Admin memerlukan kode undangan Bendahara yang valid.'
        );
      }
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return sendError(
        res,
        409,
        'EMAIL_EXISTS',
        'Email tersebut sudah terdaftar. Silakan gunakan halaman Masuk.'
      );
    }

    const userId = `usr-${randomUUID()}`;
    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO users (id, name, house_no, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, name, cleanHouseNo, normalizedEmail, passwordHash, role);

    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
      VALUES (?, ?, 'USER_REGISTERED', 'user', ?, ?)
    `).run(
      `log-${randomUUID()}`,
      userId,
      userId,
      JSON.stringify({ email: normalizedEmail, role, houseNo: cleanHouseNo })
    );

    return res.status(201).json({
      user: {
        id: userId,
        name,
        houseNo: cleanHouseNo,
        email: normalizedEmail,
        role,
      },
    });
  });

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Email dan password wajib diisi.',
        formatZodErrors(parsed.error)
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const userRow = db
      .prepare('SELECT id, name, house_no, email, password_hash, role FROM users WHERE email = ?')
      .get(normalizedEmail);

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      return sendError(
        res,
        401,
        'INVALID_CREDENTIALS',
        'Email atau password tidak sesuai. Periksa kembali kredensial Anda.'
      );
    }

    const activeUser = {
      id: userRow.id,
      name: userRow.name,
      houseNo: userRow.house_no,
      email: userRow.email,
      role: userRow.role,
      loggedInAt: new Date().toISOString(),
    };

    setSessionCookie(res, activeUser, sessionSecret);

    return res.status(200).json({ user: activeUser });
  });

  router.post('/logout', (_req, res) => {
    clearSessionCookie(res);
    return res.status(200).json({ ok: true });
  });

  router.get('/me', (req, res) => {
    return res.status(200).json({ user: req.user || null });
  });

  router.patch('/me', requireAuth, (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Data profil tidak valid.',
        formatZodErrors(parsed.error)
      );
    }

    const { name, houseNo, email, currentPassword, newPassword } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const cleanHouseNo = houseNo || 'Warga';

    const currentRow = db
      .prepare('SELECT id, name, house_no, email, password_hash, role FROM users WHERE id = ?')
      .get(req.user.id);

    if (!currentRow) {
      return sendError(res, 404, 'NOT_FOUND', 'Akun pengguna tidak ditemukan.');
    }

    if (normalizedEmail !== currentRow.email.toLowerCase()) {
      const dup = db
        .prepare('SELECT id FROM users WHERE email = ? AND id != ?')
        .get(normalizedEmail, req.user.id);
      if (dup) {
        return sendError(res, 409, 'EMAIL_EXISTS', 'Email tersebut sudah digunakan oleh akun lain.');
      }
    }

    let nextPasswordHash = currentRow.password_hash;
    if (newPassword || currentPassword) {
      if (newPassword.length < 6) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Password baru minimal 6 karakter.');
      }
      if (!currentPassword || !verifyPassword(currentPassword, currentRow.password_hash)) {
        return sendError(res, 401, 'INVALID_CURRENT_PASSWORD', 'Password saat ini tidak sesuai.');
      }
      nextPasswordHash = hashPassword(newPassword);
    }

    db.prepare(`
      UPDATE users
      SET name = ?, house_no = ?, email = ?, password_hash = ?
      WHERE id = ?
    `).run(name, cleanHouseNo, normalizedEmail, nextPasswordHash, req.user.id);

    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
      VALUES (?, ?, 'PROFILE_UPDATED', 'user', ?, ?)
    `).run(
      `log-${randomUUID()}`,
      req.user.id,
      req.user.id,
      JSON.stringify({ name, houseNo: cleanHouseNo, email: normalizedEmail, passwordChanged: Boolean(newPassword) })
    );

    return res.status(200).json({
      user: {
        id: currentRow.id,
        name,
        houseNo: cleanHouseNo,
        email: normalizedEmail,
        role: currentRow.role,
      },
    });
  });

  return router;
}
