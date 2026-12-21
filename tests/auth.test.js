import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createDatabase } from '../server/db/connection.js';
import { seedIfEmpty } from '../server/db/seed.js';
import { createApp } from '../server/app.js';
import { requireAdmin, requireAuth } from '../server/middleware/auth.js';

describe('Autentikasi (/api/auth) & RBAC middleware', () => {
  let app;
  let db;

  beforeEach(() => {
    db = createDatabase(':memory:');
    seedIfEmpty(db);
    app = createApp({
      db,
      seed: false,
      serveStatic: false,
      sessionSecret: 'test-secret-key-kaskompleks',
      adminInviteCode: 'INVITE-RT09',
      allowDemoAdminRegister: false,
      setupRoutes: (expressApp) => {
        // Rute uji sementara untuk memverifikasi middleware requireAuth & requireAdmin
        expressApp.get('/api/_test/auth-only', requireAuth, (req, res) => res.json({ user: req.user }));
        expressApp.get('/api/_test/admin-only', requireAdmin, (req, res) => res.json({ ok: true }));
      },
    });
  });

  it('mengembalikan user null pada GET /api/auth/me sebelum login dan 401 pada rute terlindungi', async () => {
    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toBeNull();

    const protectedRes = await request(app).get('/api/_test/auth-only');
    expect(protectedRes.status).toBe(401);
    expect(protectedRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('berhasil login sebagai Admin default, menyimpan cookie HttpOnly, dan lolos requireAdmin', async () => {
    const agent = request.agent(app);

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'admin@komplek9.id',
      password: 'AdminKomplek9!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('Admin');
    expect(loginRes.body.user.password_hash).toBeUndefined();

    const setCookie = loginRes.headers['set-cookie']?.[0] || '';
    expect(setCookie).toContain('k9ga_session=');
    expect(setCookie).toContain('HttpOnly');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('admin@komplek9.id');

    const adminRes = await agent.get('/api/_test/admin-only');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.ok).toBe(true);

    // Logout menghapus sesi
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.body.user).toBeNull();
  });

  it('menolak login dengan password salah (401) dan memblokir Warga mengakses rute Admin (403)', async () => {
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'warga@komplek9.id',
      password: 'SalahPassword',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({
      email: 'warga@komplek9.id',
      password: 'WargaKomplek9!',
    });

    const authOk = await agent.get('/api/_test/auth-only');
    expect(authOk.status).toBe(200);

    const adminForbidden = await agent.get('/api/_test/admin-only');
    expect(adminForbidden.status).toBe(403);
    expect(adminForbidden.body.error.code).toBe('FORBIDDEN');
  });

  it('mengizinkan registrasi Warga baru, menolak email duplikat, dan menjaga eskalasi Admin', async () => {
    // Registrasi Warga baru
    const regWarga = await request(app).post('/api/auth/register').send({
      name: 'Bpk. Teguh Santoso',
      houseNo: 'No. 09',
      email: 'teguh@komplek9.id',
      password: 'Password123',
      role: 'Warga',
    });
    expect(regWarga.status).toBe(201);
    expect(regWarga.body.user.role).toBe('Warga');

    // Duplikat email ditolak 409
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Duplikat',
      email: 'TEGUH@komplek9.id',
      password: 'Password123',
      role: 'Warga',
    });
    expect(dupRes.status).toBe(409);

    // Registrasi Admin tanpa invite code ditolak 403
    const badAdmin = await request(app).post('/api/auth/register').send({
      name: 'Penyusup',
      email: 'hacker@komplek9.id',
      password: 'Password123',
      role: 'Admin',
    });
    expect(badAdmin.status).toBe(403);

    // Registrasi Admin dengan invite code valid berhasil 201
    const okAdmin = await request(app).post('/api/auth/register').send({
      name: 'Sekretaris RT',
      houseNo: 'No. 05',
      email: 'sekretaris@komplek9.id',
      password: 'Password123',
      role: 'Admin',
      adminInviteCode: 'INVITE-RT09',
    });
    expect(okAdmin.status).toBe(201);
    expect(okAdmin.body.user.role).toBe('Admin');
  });

  it('mengizinkan pengguna yang login mengubah nama, nomor rumah, email, dan password melalui PATCH /api/auth/me', async () => {
    const anonPatch = await request(app).patch('/api/auth/me').send({
      name: 'Anonim',
      email: 'anon@komplek9.id',
    });
    expect(anonPatch.status).toBe(401);

    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({
      email: 'admin@komplek9.id',
      password: 'AdminKomplek9!',
    });

    // Ubah nama & nomor rumah
    const updateRes = await agent.patch('/api/auth/me').send({
      name: 'Bpk. Ketua RT Baru',
      houseNo: 'No. 01',
      email: 'admin@komplek9.id',
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.name).toBe('Bpk. Ketua RT Baru');
    expect(updateRes.body.user.houseNo).toBe('No. 01');

    // Ganti email ke email milik warga@komplek9.id -> ditolak 409
    const dupEmail = await agent.patch('/api/auth/me').send({
      name: 'Bpk. Ketua RT Baru',
      houseNo: 'No. 01',
      email: 'warga@komplek9.id',
    });
    expect(dupEmail.status).toBe(409);

    // Ganti password dengan password saat ini salah -> ditolak 401
    const badPass = await agent.patch('/api/auth/me').send({
      name: 'Bpk. Ketua RT Baru',
      houseNo: 'No. 01',
      email: 'admin@komplek9.id',
      currentPassword: 'SalahPassword',
      newPassword: 'PasswordBaru9!',
    });
    expect(badPass.status).toBe(401);

    // Ganti password dengan password saat ini benar -> 200 & bisa login dengan password baru
    const okPass = await agent.patch('/api/auth/me').send({
      name: 'Bpk. Ketua RT Baru',
      houseNo: 'No. 01',
      email: 'admin@komplek9.id',
      currentPassword: 'AdminKomplek9!',
      newPassword: 'PasswordBaru9!',
    });
    expect(okPass.status).toBe(200);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@komplek9.id',
      password: 'PasswordBaru9!',
    });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.user.name).toBe('Bpk. Ketua RT Baru');
  });
});
