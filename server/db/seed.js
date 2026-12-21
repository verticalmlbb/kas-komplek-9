import { hashPassword } from '../utils/password.js';
import { withTransaction } from './connection.js';

export { hashPassword };

export const INITIAL_USERS = [
  {
    id: 'usr-admin',
    name: 'Bpk. H. Ahmad Fauzi',
    houseNo: 'No. 04',
    email: 'admin@komplek9.id',
    password: 'AdminKomplek9!',
    role: 'Admin',
  },
  {
    id: 'usr-warga',
    name: 'Ibu Sari Rahmawati',
    houseNo: 'No. 02',
    email: 'warga@komplek9.id',
    password: 'WargaKomplek9!',
    role: 'Warga',
  },
];

export const INITIAL_RESIDENTS = [
  { id: 'res-01', houseNo: 'No. 01', name: 'Bpk. Hendra Wijaya', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-02', houseNo: 'No. 02', name: 'Ibu Sari Rahmawati', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-03', houseNo: 'No. 03', name: 'Bpk. Ridwan Kamil', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-04', houseNo: 'No. 04', name: 'Bpk. Ahmad Fauzi', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-05', houseNo: 'No. 05', name: 'Ibu Dewi Lestari', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-06', houseNo: 'No. 06', name: 'Bpk. Surya Pratama', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-07', houseNo: 'No. 07', name: 'Bpk. Yusuf Mansur', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-08', houseNo: 'No. 08', name: 'Ibu Nadia Putri', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-09', houseNo: 'No. 09', name: 'Bpk. Teguh Santoso', paidDec: false, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-10', houseNo: 'No. 10', name: 'Ibu Rina Kartika', paidDec: false, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-11', houseNo: 'No. 11', name: 'Bpk. Bagus Setiawan', paidDec: true, monthlyDues: 150000, startPeriod: '2026-10' },
  { id: 'res-12', houseNo: 'No. 12', name: 'Bpk. Farhan Hakim', paidDec: false, monthlyDues: 150000, startPeriod: '2026-10' },
];

export const INITIAL_TRANSACTIONS = [
  { id: 'tx-101', date: '2026-12-02', type: 'Pemasukan', category: 'Iuran Warga', description: 'Iuran Bulanan — Rumah No. 01 (Bpk. Hendra)', amount: 150000, residentId: 'res-01' },
  { id: 'tx-102', date: '2026-12-03', type: 'Pemasukan', category: 'Iuran Warga', description: 'Iuran Bulanan — Rumah No. 02 (Ibu Sari)', amount: 150000, residentId: 'res-02' },
  { id: 'tx-103', date: '2026-12-04', type: 'Pengeluaran', category: 'Kebersihan', description: 'Upah Petugas Angkut Sampah Minggu 1', amount: 275000, residentId: null },
  { id: 'tx-104', date: '2026-12-05', type: 'Pemasukan', category: 'Iuran Warga', description: 'Iuran Bulanan — Rumah No. 03 (Bpk. Ridwan)', amount: 150000, residentId: 'res-03' },
  { id: 'tx-105', date: '2026-12-06', type: 'Pemasukan', category: 'Donasi', description: 'Donasi Dana Sosial Masjid Gang Arab', amount: 500000, residentId: null },
  { id: 'tx-106', date: '2026-12-08', type: 'Pengeluaran', category: 'Keamanan', description: 'Token Listrik Pos Ronda & Lampu Jalan', amount: 185000, residentId: null },
  { id: 'tx-107', date: '2026-12-10', type: 'Pemasukan', category: 'Iuran Warga', description: 'Iuran Bulanan — Rumah No. 04 & 05', amount: 300000, residentId: null },
  { id: 'tx-108', date: '2026-12-12', type: 'Pengeluaran', category: 'Perbaikan', description: 'Perbaikan Engsel Portal Gerbang Utara', amount: 220000, residentId: null },
  { id: 'tx-109', date: '2026-12-15', type: 'Pemasukan', category: 'Iuran Warga', description: 'Iuran Bulanan — Rumah No. 06, 07, 08', amount: 450000, residentId: null },
  { id: 'tx-110', date: '2026-11-18', type: 'Pemasukan', category: 'Iuran Warga', description: 'Rekap Iuran Warga Bulan November', amount: 1650000, residentId: null },
  { id: 'tx-111', date: '2026-11-22', type: 'Pengeluaran', category: 'Kebersihan', description: 'Fogging & Kerja Bakti Saluran Air', amount: 650000, residentId: null },
  { id: 'tx-112', date: '2026-10-14', type: 'Pemasukan', category: 'Iuran Warga', description: 'Rekap Iuran Warga Bulan Oktober', amount: 1800000, residentId: null },
  { id: 'tx-113', date: '2026-10-25', type: 'Pengeluaran', category: 'Keamanan', description: 'Insentif Hansip & Perlengkapan Ronda', amount: 720000, residentId: null },
];

export const INITIAL_MESSAGES = [
  {
    id: 'msg-1',
    senderName: 'Bpk. Teguh Santoso',
    houseNo: 'No. 09',
    messageDate: '2026-12-20',
    content: 'Mohon izin Pak Bendahara, iuran bulan Desember akan saya transfer sore ini.',
    resolved: 0,
  },
  {
    id: 'msg-2',
    senderName: 'Ibu Sari Rahmawati',
    houseNo: 'No. 02',
    messageDate: '2026-12-18',
    content: 'Usul untuk lampu jalan di dekat pos ronda diganti LED yang lebih terang.',
    resolved: 0,
  },
  {
    id: 'msg-3',
    senderName: 'Bpk. Surya Pratama',
    houseNo: 'No. 06',
    messageDate: '2026-12-15',
    content: 'Konfirmasi transfer iuran Desember Rp 150.000 sudah masuk ya Pak.',
    resolved: 1,
  },
];

const DEC_LINKED_TX = {
  'res-01': 'tx-101',
  'res-02': 'tx-102',
  'res-03': 'tx-104',
  'res-04': 'tx-107',
  'res-05': 'tx-107',
  'res-06': 'tx-109',
  'res-07': 'tx-109',
  'res-08': 'tx-109',
};

function insertInitialData(db) {
  const insertUser = db.prepare(`
    INSERT INTO users (id, name, house_no, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const user of INITIAL_USERS) {
    insertUser.run(user.id, user.name, user.houseNo, user.email, hashPassword(user.password), user.role);
  }

  const insertResident = db.prepare(`
    INSERT INTO residents (id, house_no, name, monthly_dues, start_period, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);
  for (const res of INITIAL_RESIDENTS) {
    insertResident.run(res.id, res.houseNo, res.name, res.monthlyDues, res.startPeriod);
  }

  const insertTx = db.prepare(`
    INSERT INTO transactions (id, tx_date, type, category, description, amount, resident_id, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'usr-admin')
  `);
  for (const tx of INITIAL_TRANSACTIONS) {
    insertTx.run(tx.id, tx.date, tx.type, tx.category, tx.description, tx.amount, tx.residentId);
  }

  const insertDues = db.prepare(`
    INSERT INTO dues_payments (id, resident_id, period, status, due_amount, paid_amount, paid_at, transaction_id, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const res of INITIAL_RESIDENTS) {
    insertDues.run(
      `dues-${res.id}-2026-10`,
      res.id,
      '2026-10',
      'PAID',
      res.monthlyDues,
      res.monthlyDues,
      '2026-10-14',
      'tx-112',
      'usr-admin'
    );
    insertDues.run(
      `dues-${res.id}-2026-11`,
      res.id,
      '2026-11',
      'PAID',
      res.monthlyDues,
      res.monthlyDues,
      '2026-11-18',
      'tx-110',
      'usr-admin'
    );
    const decStatus = res.paidDec ? 'PAID' : 'UNPAID';
    const decPaidAmount = res.paidDec ? res.monthlyDues : 0;
    const decPaidAt = res.paidDec ? '2026-12-15' : null;
    const decTxId = res.paidDec ? (DEC_LINKED_TX[res.id] || null) : null;
    insertDues.run(
      `dues-${res.id}-2026-12`,
      res.id,
      '2026-12',
      decStatus,
      res.monthlyDues,
      decPaidAmount,
      decPaidAt,
      decTxId,
      'usr-admin'
    );
  }

  const insertMessage = db.prepare(`
    INSERT INTO messages (id, sender_name, house_no, message_date, content, resolved, resolved_by, resolved_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const msg of INITIAL_MESSAGES) {
    insertMessage.run(
      msg.id,
      msg.senderName,
      msg.houseNo,
      msg.messageDate,
      msg.content,
      msg.resolved,
      msg.resolved ? 'usr-admin' : null,
      msg.resolved ? '2026-12-15T10:00:00Z' : null
    );
  }
}

/**
 * Memastikan akun Admin dan akun Warga demo tersedia pada database baru
 * tanpa mengisi data dummy warga/transaksi dan tanpa menimpa akun Admin yang sudah diubah.
 */
export function ensureAdminExists(db, initialAdmin) {
  let changed = false;

  const { adminCnt } = db.prepare("SELECT COUNT(*) AS adminCnt FROM users WHERE role = 'Admin'").get();
  if (adminCnt === 0) {
    if (
      initialAdmin?.requireConfig &&
      (!initialAdmin.email || !initialAdmin.password || initialAdmin.password.length < 12)
    ) {
      throw new Error(
        'INITIAL_ADMIN_EMAIL dan INITIAL_ADMIN_PASSWORD (minimal 12 karakter) wajib dikonfigurasi untuk admin production.'
      );
    }

    const admin = initialAdmin || INITIAL_USERS[0];
    db.prepare(`
      INSERT INTO users (id, name, house_no, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'usr-admin',
      initialAdmin?.name || 'Bendahara Komplek',
      initialAdmin?.houseNo || 'Pengurus',
      admin.email.toLowerCase(),
      hashPassword(admin.password),
      'Admin'
    );
    changed = true;
  }

  if (!initialAdmin?.requireConfig) {
    const wargaDemo = INITIAL_USERS[1];
    const existingWarga = db.prepare('SELECT id FROM users WHERE email = ?').get(wargaDemo.email);
    if (!existingWarga) {
      db.prepare(`
        INSERT INTO users (id, name, house_no, email, password_hash, role)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        wargaDemo.id,
        'Warga Komplek (Demo)',
        'Warga',
        wargaDemo.email,
        hashPassword(wargaDemo.password),
        wargaDemo.role
      );
      changed = true;
    }
  }

  return changed;
}

/**
 * Mengosongkan seluruh data operasional (warga, transaksi, iuran, pesan warga) untuk mulai bersih dengan data asli.
 * Akun Admin dan akun Warga akses cepat tetap dipertahankan agar tidak terkunci keluar.
 */
export function clearOperationalData(db, actorId = null) {
  withTransaction(db, () => {
    db.exec(`
      DELETE FROM dues_payments;
      DELETE FROM transactions;
      DELETE FROM messages;
      DELETE FROM residents;
      DELETE FROM users WHERE role != 'Admin' AND id != 'usr-warga';
    `);

    ensureAdminExists(db);

    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
      VALUES (?, ?, 'CLEAR_OPERATIONAL_DATA', 'system', NULL, ?)
    `).run(
      `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      actorId,
      JSON.stringify({ timestamp: new Date().toISOString() })
    );
  });
}

/**
 * Mengisi data awal Komplek 9 apabila tabel users & residents masih kosong.
 */
export function seedIfEmpty(db) {
  const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM residents').get();
  if (cnt > 0) return false;

  withTransaction(db, () => {
    const usersCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
    if (usersCount > 0) {
      db.exec('DELETE FROM users;');
    }
    insertInitialData(db);
  });
  return true;
}

/**
 * Mengembalikan seluruh tabel operasional ke data awal Komplek 9 (mempertahankan users tambahan atau mereset penuh).
 */
export function resetDatabaseToSeed(db, actorId = null) {
  withTransaction(db, () => {
    db.exec(`
      DELETE FROM dues_payments;
      DELETE FROM transactions;
      DELETE FROM messages;
      DELETE FROM residents;
      DELETE FROM users;
    `);
    insertInitialData(db);

    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, payload_json)
      VALUES (?, ?, 'RESET_TO_SEED', 'system', NULL, ?)
    `).run(
      `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      actorId,
      JSON.stringify({ timestamp: new Date().toISOString() })
    );
  });
}
