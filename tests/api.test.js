import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createDatabase } from '../server/db/connection.js';
import { seedIfEmpty } from '../server/db/seed.js';
import { createApp } from '../server/app.js';

describe('Integration API End-to-End (/api/messages, /api/admin, dan lintas modul)', () => {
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
      frontendOrigin: 'https://verticalmlbb.github.io',
    });
  });

  async function loginAs(email, password) {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return agent;
  }

  it('mengizinkan CORS credential hanya dari situs Pages yang dikonfigurasi', async () => {
    const preflight = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://verticalmlbb.github.io')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('https://verticalmlbb.github.io');
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');

    const rejected = await request(app)
      .get('/api/auth/me')
      .set('Origin', 'https://untrusted.example');
    expect(rejected.status).toBe(403);
    expect(rejected.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('melindungi GET/PATCH /api/messages untuk Admin, tetapi mengizinkan warga mengirim pesan via POST /api/messages', async () => {
    // Anonim & Warga dilarang membaca kotak masuk admin
    const anonGet = await request(app).get('/api/messages');
    expect(anonGet.status).toBe(401);

    const warga = await loginAs('warga@komplek9.id', 'WargaKomplek9!');
    const wargaGet = await warga.get('/api/messages');
    expect(wargaGet.status).toBe(403);

    // Warga mengirim pesan dari form #kontak
    const postMsg = await request(app).post('/api/messages').send({
      senderName: 'Bpk. Bagus Setiawan',
      houseNo: 'No. 11',
      content: 'Usul kerja bakti minggu depan jam 07.00 WIB.',
    });
    expect(postMsg.status).toBe(201);
    expect(postMsg.body.item.resolved).toBe(false);

    // Admin melihat pesan baru masuk di kotak masuk (unreadCount bertambah dari 2 -> 3)
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');
    const inboxRes = await admin.get('/api/messages');
    expect(inboxRes.status).toBe(200);
    expect(inboxRes.body.totalCount).toBe(4);
    expect(inboxRes.body.unreadCount).toBe(3);

    // Warga dilarang menandai pesan selesai
    const wargaPatch = await warga.patch(`/api/messages/${postMsg.body.item.id}`).send({ resolved: true });
    expect(wargaPatch.status).toBe(403);

    // Admin menandai pesan selesai -> unreadCount kembali 2
    const resolveRes = await admin.patch(`/api/messages/${postMsg.body.item.id}`).send({ resolved: true });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.item.resolved).toBe(true);
    expect(resolveRes.body.unreadCount).toBe(2);
  });

  it('memvalidasi input pesan warga (400) dan mengembalikan 404 untuk endpoint/ID tidak ada', async () => {
    const badMsg = await request(app).post('/api/messages').send({
      senderName: 'A',
      content: 'Hi',
    });
    expect(badMsg.status).toBe(400);
    expect(badMsg.body.error.code).toBe('VALIDATION_ERROR');

    const unknownApi = await request(app).get('/api/tidak-ada');
    expect(unknownApi.status).toBe(404);
    expect(unknownApi.body.error.code).toBe('NOT_FOUND');
  });

  it('mengizinkan Admin mereset database ke data awal dan memblokir non-Admin', async () => {
    const warga = await loginAs('warga@komplek9.id', 'WargaKomplek9!');
    const forbiddenReset = await warga.post('/api/admin/reset');
    expect(forbiddenReset.status).toBe(403);

    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');

    // Tambah transaksi baru & lunasi rumah No. 09
    await admin.post('/api/transactions').send({
      date: '2026-12-20',
      type: 'Pemasukan',
      category: 'Donasi',
      description: 'Donasi Tambahan',
      amount: 500000,
    });
    await admin.patch('/api/residents/res-09/dues').send({
      period: '2026-12',
      paid: true,
    });

    const modifiedSummary = await request(app).get('/api/dashboard/summary?period=2026-12');
    expect(modifiedSummary.body.balance).toBe(3750000);
    expect(modifiedSummary.body.paidCount).toBe(10);

    // Reset ke seed awal
    const resetRes = await admin.post('/api/admin/reset');
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.ok).toBe(true);
    expect(resetRes.body.summary.balance).toBe(3100000);
    expect(resetRes.body.summary.paidCount).toBe(9);

    // Clear seluruh data operasional menjadi kosong (mulai bersih untuk warga komplek asli)
    const clearRes = await admin.post('/api/admin/clear');
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.ok).toBe(true);
    expect(clearRes.body.summary.balance).toBe(0);
    expect(clearRes.body.summary.totalResidents).toBe(0);
    expect(clearRes.body.summary.totalArrears).toBe(0);

    // Akun Admin tetap bisa mengakses kotak masuk yang kini kosong
    const emptyInbox = await admin.get('/api/messages');
    expect(emptyInbox.status).toBe(200);
    expect(emptyInbox.body.totalCount).toBe(0);
  });

  it('menyimpan laporan kendala pembayaran kas bulanan dan menampilkannya pada data warga & kotak masuk admin', async () => {
    const obsRes = await request(app).post('/api/messages').send({
      senderName: 'Bpk. Teguh Santoso',
      houseNo: 'No. 09',
      content: '[Kendala Kas Desember 2026] Belum gajian / menunggu tanggal gajian — Bayar tgl 28.',
      category: 'kendala_pembayaran',
      residentId: 'res-09',
      period: '2026-12',
      reason: 'Belum gajian / menunggu tanggal gajian',
    });
    expect(obsRes.status).toBe(201);
    expect(obsRes.body.item.category).toBe('kendala_pembayaran');
    expect(obsRes.body.item.reason).toBe('Belum gajian / menunggu tanggal gajian');

    const resList = await request(app).get('/api/residents?period=2026-12');
    expect(resList.status).toBe(200);
    const res09 = resList.body.items.find((r) => r.id === 'res-09');
    expect(res09.paid).toBe(false);
    expect(res09.obstacleReport).not.toBeNull();
    expect(res09.obstacleReport.reason).toBe('Belum gajian / menunggu tanggal gajian');

    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');
    const inbox = await admin.get('/api/messages');
    expect(inbox.status).toBe(200);
    const obsInInbox = inbox.body.items.find((m) => m.id === obsRes.body.item.id);
    expect(obsInInbox.category).toBe('kendala_pembayaran');
    expect(obsInInbox.period).toBe('2026-12');
  });
});
