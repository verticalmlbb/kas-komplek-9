import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createDatabase } from '../server/db/connection.js';
import { seedIfEmpty } from '../server/db/seed.js';
import { createApp } from '../server/app.js';

describe('Dashboard Summary & Transactions API (/api/dashboard, /api/transactions)', () => {
  let app;
  let db;

  beforeEach(() => {
    db = createDatabase(':memory:');
    seedIfEmpty(db);
    app = createApp({
      db,
      seed: false,
      sessionSecret: 'test-secret-key-kaskompleks',
    });
  });

  async function loginAs(email, password) {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return agent;
  }

  it('mengembalikan ringkasan kas akurat pada GET /api/dashboard/summary', async () => {
    const res = await request(app).get('/api/dashboard/summary?period=2026-12');
    expect(res.status).toBe(200);
    expect(res.body.period).toBe('2026-12');
    expect(res.body.balance).toBe(3100000);
    expect(res.body.openingBalance).toBe(2080000);
    expect(res.body.closingBalance).toBe(3100000);
    expect(res.body.monthIncome).toBe(1700000);
    expect(res.body.monthExpense).toBe(680000);
    expect(res.body.paidCount).toBe(9);
    expect(res.body.totalResidents).toBe(12);
    expect(res.body.compliancePercent).toBe(75);
    expect(res.body.totalArrears).toBe(450000);
    expect(res.body.monthlySeries).toHaveLength(3);
  });

  it('memfilter transaksi berdasarkan periode, tipe, dan pencarian teks', async () => {
    const allRes = await request(app).get('/api/transactions');
    expect(allRes.status).toBe(200);
    expect(allRes.body.totalCount).toBe(13);

    const decExpense = await request(app).get('/api/transactions?period=2026-12&type=Pengeluaran');
    expect(decExpense.status).toBe(200);
    expect(decExpense.body.items).toHaveLength(3);
    expect(decExpense.body.items.every((t) => t.type === 'Pengeluaran')).toBe(true);

    const searchRes = await request(app).get('/api/transactions?q=fogging');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].id).toBe('tx-111');
  });

  it('melindungi POST dan DELETE /api/transactions hanya untuk Admin', async () => {
    const anonPost = await request(app).post('/api/transactions').send({
      date: '2026-12-20',
      type: 'Pemasukan',
      category: 'Donasi',
      description: 'Donasi anonim',
      amount: 100000,
    });
    expect(anonPost.status).toBe(401);

    const wargaAgent = await loginAs('warga@komplek9.id', 'WargaKomplek9!');
    const wargaPost = await wargaAgent.post('/api/transactions').send({
      date: '2026-12-20',
      type: 'Pemasukan',
      category: 'Donasi',
      description: 'Donasi warga',
      amount: 100000,
    });
    expect(wargaPost.status).toBe(403);

    const wargaDel = await wargaAgent.delete('/api/transactions/tx-105');
    expect(wargaDel.status).toBe(403);
  });

  it('mengizinkan Admin mencatat transaksi valid, memvalidasi kategori/nominal, dan menghapus transaksi beserta revert status iuran atomik', async () => {
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');

    // Kategori tidak cocok dengan tipe -> 400
    const badCat = await admin.post('/api/transactions').send({
      date: '2026-12-20',
      type: 'Pemasukan',
      category: 'Kebersihan',
      description: 'Salah kategori',
      amount: 50000,
    });
    expect(badCat.status).toBe(400);
    expect(badCat.body.error.code).toBe('INVALID_CATEGORY');

    // Nominal di bawah 1000 -> 400
    const lowAmt = await admin.post('/api/transactions').send({
      date: '2026-12-20',
      type: 'Pemasukan',
      category: 'Donasi',
      description: 'Terlalu kecil',
      amount: 500,
    });
    expect(lowAmt.status).toBe(400);

    // Tambah transaksi valid -> 201 dan saldo langsung bertambah
    const addRes = await admin.post('/api/transactions').send({
      date: '2026-12-20',
      type: 'Pemasukan',
      category: 'Donasi',
      description: 'Donasi Kerjabakti Akhir Tahun',
      amount: 250000,
    });
    expect(addRes.status).toBe(201);
    expect(addRes.body.summary.balance).toBe(3350000);
    expect(addRes.body.summary.monthIncome).toBe(1950000);

    // Hapus tx-101 (terhubung dengan res-01 pada 2026-12) -> otomatis revert dues_payments menjadi UNPAID
    const delLinked = await admin.delete('/api/transactions/tx-101');
    expect(delLinked.status).toBe(200);
    expect(delLinked.body.revertedDues).toBe(true);
    expect(delLinked.body.summary.paidCount).toBe(8);
    expect(delLinked.body.summary.balance).toBe(3200000);
  });

  it('mengekspor CSV terfilter dengan sanitasi formula injection', async () => {
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');
    await admin.post('/api/transactions').send({
      date: '2026-12-21',
      type: 'Pemasukan',
      category: 'Donasi',
      description: '=CMD("evil")',
      amount: 100000,
    });

    const csvRes = await request(app).get('/api/transactions/export.csv?period=2026-12&type=Pemasukan');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Tanggal,Tipe,Kategori,Keterangan,Nominal (Rp)');
    expect(csvRes.text).toContain('"\'=CMD(""evil"")"');
  });
});
