import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createDatabase } from '../server/db/connection.js';
import { seedIfEmpty } from '../server/db/seed.js';
import { createApp } from '../server/app.js';

describe('Residents, Iuran Bulanan & Tunggakan API (/api/residents)', () => {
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

  it('menampilkan 12 warga beserta status periode aktif, filter status, dan tunggakan akurat', async () => {
    const allRes = await request(app).get('/api/residents?period=2026-12');
    expect(allRes.status).toBe(200);
    expect(allRes.body.paidCount).toBe(9);
    expect(allRes.body.totalCount).toBe(12);
    expect(allRes.body.totalArrears).toBe(450000);
    expect(allRes.body.items).toHaveLength(12);

    const unpaidRes = await request(app).get('/api/residents?period=2026-12&status=Belum%20Bayar');
    expect(unpaidRes.status).toBe(200);
    expect(unpaidRes.body.items).toHaveLength(3);
    expect(unpaidRes.body.items.map((r) => r.houseNo)).toEqual(['No. 09', 'No. 10', 'No. 12']);
    expect(unpaidRes.body.items[0].arrearsMonths).toBe(1);
    expect(unpaidRes.body.items[0].arrearsAmount).toBe(150000);

    // Periode baru 2027-01: seluruh warga otomatis memiliki tunggakan Januari (+1 bulan)
    const janRes = await request(app).get('/api/residents?period=2027-01');
    expect(janRes.status).toBe(200);
    expect(janRes.body.paidCount).toBe(0);
    const res09Jan = janRes.body.items.find((r) => r.id === 'res-09');
    expect(res09Jan.arrearsMonths).toBe(2); // Des 2026 + Jan 2027
    expect(res09Jan.arrearsAmount).toBe(300000);
  });

  it('menolak PATCH /api/residents/:id/dues oleh non-Admin', async () => {
    const anon = await request(app).patch('/api/residents/res-09/dues').send({ period: '2026-12', paid: true });
    expect(anon.status).toBe(401);

    const warga = await loginAs('warga@komplek9.id', 'WargaKomplek9!');
    const forbidden = await warga.patch('/api/residents/res-09/dues').send({ period: '2026-12', paid: true });
    expect(forbidden.status).toBe(403);
  });

  it('menyinkronkan pelunasan iuran secara atomik dengan transaksi kas dan idempoten terhadap klik ganda', async () => {
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');

    // Tandai No. 09 Lunas pada 2026-12
    const pay1 = await admin.patch('/api/residents/res-09/dues').send({
      period: '2026-12',
      paid: true,
      date: '2026-12-20',
    });
    expect(pay1.status).toBe(200);
    expect(pay1.body.resident.paid).toBe(true);
    expect(pay1.body.resident.arrearsMonths).toBe(0);
    expect(pay1.body.summary.paidCount).toBe(10);
    expect(pay1.body.summary.balance).toBe(3250000);
    expect(pay1.body.summary.totalArrears).toBe(300000);

    // Panggil ulang dengan paid: true -> idempoten, saldo tidak bertambah ganda
    const pay2 = await admin.patch('/api/residents/res-09/dues').send({
      period: '2026-12',
      paid: true,
      date: '2026-12-20',
    });
    expect(pay2.status).toBe(200);
    expect(pay2.body.summary.balance).toBe(3250000);

    // Batalkan kembali ke Belum Bayar -> transaksi otomatis dihapus dan saldo kembali ke 3.100.000
    const unpay = await admin.patch('/api/residents/res-09/dues').send({
      period: '2026-12',
      paid: false,
    });
    expect(unpay.status).toBe(200);
    expect(unpay.body.resident.paid).toBe(false);
    expect(unpay.body.resident.arrearsMonths).toBe(1);
    expect(unpay.body.summary.paidCount).toBe(9);
    expect(unpay.body.summary.balance).toBe(3100000);
  });

  it('membatalkan salah satu warga dari transaksi gabungan (tx-107) tanpa merusak status warga lain', async () => {
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');

    const res = await admin.patch('/api/residents/res-04/dues').send({
      period: '2026-12',
      paid: false,
    });
    expect(res.status).toBe(200);
    expect(res.body.resident.paid).toBe(false);
    expect(res.body.summary.paidCount).toBe(8);
    expect(res.body.summary.balance).toBe(2950000);

    // Pastikan res-05 tetap Lunas
    const listRes = await request(app).get('/api/residents?period=2026-12');
    const res05 = listRes.body.items.find((r) => r.id === 'res-05');
    expect(res05.paid).toBe(true);
  });

  it('mengizinkan Admin menambah warga baru, menolak nomor rumah duplikat, dan menghapus warga', async () => {
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');

    const createRes = await admin.post('/api/residents').send({
      houseNo: 'No. 15',
      name: 'Bpk. Rudi Hartono',
      monthlyDues: 200000,
      startPeriod: '2026-12',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.item.houseNo).toBe('No. 15');
    expect(createRes.body.summary.totalResidents).toBe(13);

    const dupRes = await admin.post('/api/residents').send({
      houseNo: 'no. 15',
      name: 'Duplikat',
      monthlyDues: 150000,
    });
    expect(dupRes.status).toBe(409);

    const delRes = await admin.delete(`/api/residents/${createRes.body.item.id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.summary.totalResidents).toBe(12);
  });

  it('menggunakan tarif iuran default Rp 300.000 per bulan jika nominal tidak dispesifikkan', async () => {
    const admin = await loginAs('admin@komplek9.id', 'AdminKomplek9!');

    const createRes = await admin.post('/api/residents').send({
      houseNo: 'No. 20',
      name: 'Bpk. Anton Wijaya',
      startPeriod: '2026-12',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.item.amount).toBe(300000);
    expect(createRes.body.item.arrearsAmount).toBe(300000);
  });
});
