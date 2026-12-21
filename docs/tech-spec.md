# Spesifikasi Teknis (Tech Spec) — KasKompleks

Dokumen ini mendefinisikan arsitektur teknis, alur data, skema database, kontrak API, dan validasi perhitungan keuangan untuk integrasi penuh UI **KasKompleks (Komplek 9 Gang Arab)**.

---

## 1. Arsitektur Teknis & Stack

### 1.1 Pilihan Teknologi (Monorepo Terpadu, Zero External DB Daemon)
Mengingat workspace berada di lingkungan Windows dengan Node.js (`v26.x`), arsitektur dirancang ringan, cepat diverifikasi, dan siap dijalankan secara lokal maupun di-deploy:
- **Frontend (`client/`):**
  - **React 18 + Vite** (menggunakan desain visual, konfigurasi Tailwind CSS custom tokens, font `Plus Jakarta Sans` & `Source Code Pro`, serta `Recharts` yang identik dengan file UI Stitch).
  - **React Router** untuk memetakan 4 halaman utama (`/`, `/login`, `/register`, `/admin`) + komponen modal bersama (`AddTransactionModal`, `ExportCsvModal`, `Toast`).
- **Backend (`server/`):**
  - **Node.js + Express** (REST API JSON di bawah prefix `/api`).
  - **Validasi Input:** `zod` untuk validasi skema body, query params, dan tipe data.
  - **Autentikasi & Keamanan:** Password hashing menggunakan `crypto.scryptSync` (built-in Node.js dengan salt acak + `timingSafeEqual`), sesi berbasis signed `HttpOnly` cookie (HMAC-SHA256 / JWT) sehingga tahan XSS dan bertahan saat reload.
- **Database (`server/db/`):**
  - **SQLite** menggunakan modul `node:sqlite` (built-in Node.js 22.5+/26) atau `better-sqlite3` dengan mode `WAL` dan `PRAGMA foreign_keys = ON`. Mendukung transaksi atomik (`BEGIN IMMEDIATE ... COMMIT / ROLLBACK`).
- **Testing:**
  - **Vitest** (atau `node:test`) + **Supertest** untuk menguji logika perhitungan keuangan, sinkronisasi tunggakan, RBAC, dan kontrak API.

### 1.2 Struktur Direktori Target (Saat Implementasi Dimulai)
```text
c:\Users\DELL\Documents\Learn From Home 1\
├── docs/
│   ├── spec.md
│   └── tech-spec.md
├── PROGRESS.md
├── package.json
├── server/
│   ├── app.js                 # Konfigurasi Express, middleware, static serving
│   ├── index.js               # Entrypoint HTTP server
│   ├── db/
│   │   ├── connection.js      # Koneksi SQLite + PRAGMA foreign_keys
│   │   ├── schema.sql         # DDL tabel & constraint
│   │   └── seed.js            # Data awal Komplek 9 (users, 12 warga, transaksi Okt-Des, pesan)
│   ├── domain/
│   │   └── finance.js         # Pure functions perhitungan saldo, arus kas, tunggakan, CSV escaping
│   ├── middleware/
│   │   └── auth.js            # Verifikasi cookie session & RBAC (requireAuth, requireAdmin)
│   └── routes/
│       ├── auth.js            # /api/auth/*
│       ├── dashboard.js       # /api/dashboard/summary
│       ├── transactions.js    # /api/transactions/*
│       ├── residents.js       # /api/residents/*
│       ├── messages.js        # /api/messages/*
│       └── admin.js           # /api/admin/reset
├── client/
│   ├── index.html             # Font & root mount
│   ├── tailwind.config.js     # Exact theme tokens dari UI Stitch
│   └── src/
│       ├── api/client.js      # Fetch wrapper (credentials: 'include')
│       ├── context/AuthContext.jsx
│       ├── components/        # SpeedCoinLogo, Icon, AddTransactionModal, ExportCsvModal, Toast
│       └── pages/             # LoginPage, RegisterPage, KasBulananPage, AdminDashboardPage
└── tests/
    ├── finance.test.js        # Unit tests rumus saldo, saldo akhir bulan, & tunggakan
    └── api.test.js            # Integration tests seluruh endpoint & RBAC
```

---

## 2. Alur Data (User Flow)

### 2.1 Alur Autentikasi & Otorisasi (RBAC)
```mermaid
flowchart LR
  U["Pengguna (/login atau /register)"] -->|"POST /api/auth/login atau /register"| API["Backend Auth"]
  API -->|"Verifikasi scrypt hash"| DB[(SQLite: users)]
  API -->|"Set HttpOnly Signed Cookie"| U
  U -->|"Role = Admin"| ADM["Dashboard Admin (/admin)"]
  U -->|"Role = Warga"| PORTAL["Portal Kas Bulanan (/)"]
  PORTAL -->|"Aksi Mutasi (Admin Only)"| GUARD{"Middleware requireAdmin"}
  GUARD -->|"Admin Valid"| MUT["Proses DB Atomik"]
  GUARD -->|"Non-Admin / Anonim"| ERR["HTTP 401 / 403"]
```

### 2.2 Alur Pencatatan Transaksi Kas & Pelunasan Iuran (Sinkronisasi Atomik)
```mermaid
sequenceDiagram
  actor Admin
  participant UI as Portal / Admin Dashboard
  participant API as Express API
  participant DB as SQLite (BEGIN IMMEDIATE)

  alt Tambah Transaksi Manual
    Admin->>UI: Isi Tipe, Kategori, Tanggal, Keterangan, Nominal -> Simpan
    UI->>API: POST /api/transactions
    API->>API: Validasi Zod (amount >= 1000, kategori cocok dgn tipe)
    API->>DB: INSERT INTO transactions (...)
    DB-->>API: Row tersimpan
  else Toggle Status Lunas Warga (Periode M)
    Admin->>UI: Klik kartu warga / tombol "Tandai Lunas"
    UI->>API: PATCH /api/residents/:id/dues { period, paid: true }
    API->>DB: BEGIN IMMEDIATE
    API->>DB: Cek dues_payments(resident_id, period)
    API->>DB: INSERT transaksi Iuran Warga (amount = monthly_dues)
    API->>DB: UPSERT dues_payments SET status='PAID', transaction_id=txId
    API->>DB: COMMIT
  end
  API-->>UI: 200/201 + data terbaru
  UI->>API: GET /api/dashboard/summary?period=M
  API-->>UI: Saldo total, pemasukan/pengeluaran periode, kepatuhan, tunggakan
```

---

## 3. Skema Database (SQLite DDL)

Seluruh nominal uang menggunakan tipe `INTEGER` (dalam Rupiah penuh).

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  house_no TEXT NOT NULL DEFAULT 'Warga',
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Warga')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS residents (
  id TEXT PRIMARY KEY,
  house_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  monthly_dues INTEGER NOT NULL DEFAULT 150000 CHECK (monthly_dues > 0),
  start_period TEXT NOT NULL DEFAULT '2026-10', -- Format YYYY-MM
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  tx_date TEXT NOT NULL, -- Format YYYY-MM-DD
  period TEXT GENERATED ALWAYS AS (substr(tx_date, 1, 7)) STORED,
  type TEXT NOT NULL CHECK (type IN ('Pemasukan', 'Pengeluaran')),
  category TEXT NOT NULL CHECK (
    (type = 'Pemasukan' AND category IN ('Iuran Warga', 'Donasi')) OR
    (type = 'Pengeluaran' AND category IN ('Kebersihan', 'Keamanan', 'Perbaikan'))
  ),
  description TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  resident_id TEXT REFERENCES residents(id) ON DELETE SET NULL,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_transactions_period ON transactions(period);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(tx_date DESC);

CREATE TABLE IF NOT EXISTS dues_payments (
  id TEXT PRIMARY KEY,
  resident_id TEXT NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
  period TEXT NOT NULL, -- Format YYYY-MM
  status TEXT NOT NULL CHECK (status IN ('PAID', 'UNPAID')),
  due_amount INTEGER NOT NULL CHECK (due_amount > 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  paid_at TEXT,
  transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (resident_id, period)
);

CREATE INDEX IF NOT EXISTS idx_dues_period ON dues_payments(period);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  sender_name TEXT NOT NULL,
  house_no TEXT NOT NULL DEFAULT '-',
  message_date TEXT NOT NULL, -- Format YYYY-MM-DD
  content TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0 CHECK (resolved IN (0, 1)),
  resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

### Konsistensi Data Seed Awal (`seed.js`)
- **Users:**
  - `usr-admin`: `Bpk. H. Ahmad Fauzi` (`No. 04`, `admin@komplek9.id`, role `Admin`, hash dari `AdminKomplek9!`)
  - `usr-warga`: `Ibu Sari Rahmawati` (`No. 02`, `warga@komplek9.id`, role `Warga`, hash dari `WargaKomplek9!`)
- **Residents:** 12 rumah (`res-01` s.d. `res-12`, `monthly_dues = 150000`, `start_period = '2026-10'`).
  - Periode `2026-10` & `2026-11`: Seluruh 12 rumah berstatus `PAID` (selaras dengan rekap transaksi Oktober `1.800.000` dan November `1.650.000`/catatan awal). *(Catatan: agar konsisten 100% dengan seed transaksi `INITIAL_TRANSACTIONS` UI di `2026-11` senilai `1.650.000` = 11 rumah, maka pada `2026-11` dapat ditetapkan 11 lunas + 1 tunggakan atau sesuai tabel seed eksplisit; pada `2026-12`, 9 lunas dan 3 belum bayar: `res-09`, `res-10`, `res-12` sebagaimana UI asli).*
- **Transactions:** 13 transaksi awal (`tx-101` s.d. `tx-113` dari UI asli).
- **Messages:** 3 pesan awal (`msg-1` s.d. `msg-3` dari UI dashboard admin).

---

## 4. Kontrak API (REST Endpoints)

Seluruh respons memakai `Content-Type: application/json`. Format error seragam:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pesan error yang ramah pengguna dalam Bahasa Indonesia",
    "details": []
  }
}
```

### 4.1 Autentikasi (`/api/auth`)
1. **`POST /api/auth/register`**
   - **Akses:** Publik.
   - **Body:** `{ "name": string, "houseNo": string, "email": string, "password": string, "role": "Warga" | "Admin", "adminInviteCode"?: string }`
   - **Aturan:** `password.length >= 6`; email unik (case-insensitive); pendaftaran role `Admin` hanya diizinkan bila `adminInviteCode` cocok dengan `ADMIN_INVITE_CODE` env (atau jika mode demo diaktifkan secara eksplisit melalui `ALLOW_DEMO_ADMIN_REGISTER=true` — default menolak eskalasi Admin tanpa kode dan mengembalikan `403`).
   - **Response `201`:** `{ "user": { "id", "name", "houseNo", "email", "role" } }`.

2. **`POST /api/auth/login`**
   - **Akses:** Publik.
   - **Body:** `{ "email": string, "password": string }`
   - **Response `200`:** Set cookie `k9ga_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`), mengembalikan `{ "user": { "id", "name", "houseNo", "email", "role", "loggedInAt" } }`.
   - **Error `401`:** Kredensial tidak sesuai.

3. **`POST /api/auth/logout`**
   - **Akses:** Publik/Terautentikasi.
   - **Response `200`:** Clear cookie `k9ga_session`, `{ "ok": true }`.

4. **`GET /api/auth/me`**
   - **Akses:** Terautentikasi (atau mengembalikan `{ "user": null }` dengan `200` jika tidak ada sesi agar frontend mudah mengecek status login).

### 4.2 Ringkasan Keuangan & Dashboard (`/api/dashboard`)
1. **`GET /api/dashboard/summary?period=2026-12`**
   - **Akses:** Publik / Warga / Admin.
   - **Query:** `period` (opsional, format `YYYY-MM`, default periode aktif terbaru atau `2026-12`).
   - **Response `200`:**
     ```json
     {
       "period": "2026-12",
       "availablePeriods": ["2026-12", "2026-11", "2026-10"],
       "balance": 3550000,
       "openingBalance": 2080000,
       "closingBalance": 3550000,
       "monthIncome": 2150000,
       "monthExpense": 680000,
       "netCashflow": 1470000,
       "paidCount": 9,
       "totalResidents": 12,
       "compliancePercent": 75,
       "totalArrears": 450000,
       "monthlySeries": [
         { "period": "2026-10", "bulan": "Okt 2026", "Pemasukan": 1800000, "Pengeluaran": 720000 },
         { "period": "2026-11", "bulan": "Nov 2026", "Pemasukan": 1650000, "Pengeluaran": 650000 },
         { "period": "2026-12", "bulan": "Des 2026", "Pemasukan": 2150000, "Pengeluaran": 680000 }
       ]
     }
     ```

### 4.3 Transaksi Kas (`/api/transactions`)
1. **`GET /api/transactions?period=ALL&type=Semua&q=`**
   - **Akses:** Publik / Warga / Admin.
   - **Response `200`:** `{ "items": [ { "id", "date", "period", "type", "category", "description", "amount", "residentId" } ], "totalCount": 13 }`.

2. **`POST /api/transactions`**
   - **Akses:** **Admin Only** (`401` jika belum login, `403` jika role `Warga`).
   - **Body:** `{ "date": "YYYY-MM-DD", "type": "Pemasukan" | "Pengeluaran", "category": string, "description": string, "amount": number }`
   - **Validasi:** `amount` integer $\ge 1000$; kombinasi `type` & `category` valid.
   - **Response `201`:** `{ "item": { ... }, "summary": { ... } }`.

3. **`DELETE /api/transactions/:id`**
   - **Akses:** **Admin Only**.
   - **Perilaku Atomik:** Jika transaksi memiliki tautan pada `dues_payments.transaction_id`, maka baris `dues_payments` tersebut ikut di-update menjadi `status = 'UNPAID', paid_amount = 0, paid_at = NULL, transaction_id = NULL` sebelum/bersamaan penghapusan transaksi, serta dicatat di `audit_logs`.
   - **Response `200`:** `{ "deletedId": "...", "revertedDues": boolean }`.

4. **`GET /api/transactions/export.csv?period=ALL&type=Semua&q=`**
   - **Akses:** Publik / Warga / Admin.
   - **Response `200`:** `Content-Type: text/csv; charset=utf-8` dengan header `Tanggal,Tipe,Kategori,Keterangan,Nominal (Rp)` dan sanitasi CSV formula injection.

### 4.4 Data Warga, Iuran & Tunggakan (`/api/residents`)
1. **`GET /api/residents?period=2026-12&status=Semua&q=`**
   - **Akses:** Publik / Warga / Admin.
   - **Response `200`:**
     ```json
     {
       "period": "2026-12",
       "paidCount": 9,
       "totalCount": 12,
       "items": [
         {
           "id": "res-09",
           "houseNo": "No. 09",
           "name": "Bpk. Teguh Santoso",
           "amount": 150000,
           "paid": false,
           "paidAt": null,
           "arrearsMonths": 1,
           "arrearsAmount": 150000
         }
       ]
     }
     ```

2. **`PATCH /api/residents/:id/dues`**
   - **Akses:** **Admin Only**.
   - **Body:** `{ "period": "YYYY-MM", "paid": boolean, "date"?: "YYYY-MM-DD" }`
   - **Perilaku Atomik:**
     - Jika `paid === true` dan sebelumnya `UNPAID`: membuat transaksi baru `Pemasukan` / `Iuran Warga` sebesar `resident.monthly_dues` dengan keterangan `Iuran Bulanan — Rumah {houseNo} ({name}) [{period}]`, lalu menyimpan `dues_payments` (`status='PAID'`, `paid_amount=monthly_dues`, `transaction_id`).
     - Jika `paid === true` dan sudah `PAID`: idempotent (tidak membuat transaksi ganda).
     - Jika `paid === false` dan sebelumnya `PAID`: menghapus `transaction_id` terkait (bila ada) dan memperbarui `dues_payments` ke `UNPAID`, `paid_amount=0`, `paid_at=NULL`, `transaction_id=NULL`.
   - **Response `200`:** `{ "resident": { ... }, "summary": { ... } }`.

### 4.5 Pesan Warga & Utilitas Admin (`/api/messages`, `/api/admin`)
1. **`GET /api/messages`** — **Admin Only** (mengembalikan daftar pesan diurutkan terbaru beserta `unreadCount`).
2. **`POST /api/messages`** — **Publik / Warga / Admin** (`{ "senderName", "houseNo", "content" }`), validasi non-empty, mengembalikan `201`.
3. **`PATCH /api/messages/:id`** — **Admin Only** (`{ "resolved": boolean }`), mengubah status pesan & mengisi `resolved_by`/`resolved_at`.
4. **`POST /api/admin/reset`** — **Admin Only**, menjalankan ulang seed awal dalam satu transaksi DB (`BEGIN IMMEDIATE ... COMMIT`) dan mencatat ke `audit_logs`.

---

## 5. Validasi Perhitungan Keuangan & Keamanan

1. **Invarian Ledger Bulanan:**
   - Untuk setiap periode $M$: $\text{closingBalance}(M) \equiv \text{openingBalance}(M) + \text{monthIncome}(M) - \text{monthExpense}(M)$.
   - Untuk periode terakhir: $\text{closingBalance}(M_{\text{last}}) \equiv \text{balance}$ (apabila tidak ada transaksi di masa depan setelah $M_{\text{last}}$).
2. **Pencegahan Double-Counting:**
   - Pelunasan iuran melalui `PATCH /api/residents/:id/dues` hanya boleh membuat maksimal 1 transaksi otomatis per `(resident_id, period)` berkat `UNIQUE(resident_id, period)` dan transaksi database `BEGIN IMMEDIATE`.
3. **Pencegahan Pembulatan & Overflow:**
   - Semua nominal divalidasi `Number.isSafeInteger(amount) && amount >= 1000 && amount <= 1_000_000_000`.
4. **Keamanan CSV Export:**
   - Sel teks yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` diawali tanda kutip tunggal `'` di dalam sel CSV untuk mencegah Excel formula injection.
5. **Keamanan Autentikasi & Sesi:**
   - Tidak ada kredensial plaintext disimpan di DB (`scrypt` + 16-byte random salt).
   - Cookie sesi ditandatangani HMAC-SHA256 dengan `HttpOnly`, `SameSite=Lax`.
   - Pada lingkungan production, secret cookie diambil dari environment variable (`SESSION_SECRET`) dan tidak memakai fallback statis.
