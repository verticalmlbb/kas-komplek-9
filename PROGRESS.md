# PROGRESS — Integrasi KasKompleks (Spec-Driven Development)

Status legenda:
- `[ ]` Belum dikerjakan
- `[/]` Sedang dikerjakan
- `[x]` Selesai & terverifikasi

---

## Phase 1: Audit UI & Penyusunan Spesifikasi (Wajib Sebelum Coding)
- [x] **Step 1.1:** Audit menyeluruh 5 file UI sumber (`masuk`, `daftar_akun`, `kas_bulanan`, `dashboard_admin`, `add_transaction_modal`)
- [x] **Step 1.2:** Susun dokumen spesifikasi fungsional dan aturan bisnis (`docs/spec.md`)
- [x] **Step 1.3:** Susun dokumen spesifikasi teknis, skema DB, dan kontrak API (`docs/tech-spec.md`)
- [x] **Step 1.4:** Susun daftar rencana bertahap (`PROGRESS.md`)
- [x] **Step 1.5:** Persetujuan user eksplisit (`APPROVE SPECS`) sebelum masuk ke Phase 2

---

## Phase 2: Fondasi Proyek, Database & Logika Keuangan
- [x] **Step 2.1:** Inisialisasi struktur proyek (`package.json`, konfigurasi Vite + Tailwind CSS + Express + Vitest) tanpa menulis kode fitur bisnis di luar lingkup
- [x] **Step 2.2:** Implementasi koneksi SQLite, DDL skema (`server/db/schema.sql`), dan data seed awal Komplek 9 (`server/db/seed.js`)
- [x] **Step 2.3:** Implementasi modul domain perhitungan keuangan (`server/domain/finance.js`: saldo awal/akhir bulan, arus kas, kepatuhan, tunggakan lintas bulan, CSV formatter aman) + unit tests (`tests/finance.test.js`)

---

## Phase 3: Backend API, Autentikasi & RBAC
- [x] **Step 3.1:** Implementasi utilitas autentikasi (`scrypt` password hashing, signed HttpOnly cookie, `requireAuth`, `requireAdmin`) dan rute `/api/auth/*` (`register`, `login`, `logout`, `me`)
- [x] **Step 3.2:** Implementasi rute `/api/dashboard/summary` dan `/api/transactions` (`GET`, `POST`, `DELETE`, `export.csv`) dengan validasi Zod & atomicity
- [x] **Step 3.3:** Implementasi rute `/api/residents` (`GET` status + tunggakan, `PATCH /:id/dues` sinkronisasi atomik ke ledger transaksi)
- [x] **Step 3.4:** Implementasi rute `/api/messages` (`GET`, `POST`, `PATCH`) dan `/api/admin/reset` + integration tests seluruh endpoint & RBAC (`tests/api.test.js`)

---

## Phase 4: Integrasi Frontend (UI-First, Mempertahankan Desain Asli 100%)
- [x] **Step 4.1:** Setup aplikasi React + Tailwind CSS dengan exact design tokens UI Stitch, API client, `AuthContext`, dan komponen bersama (`SpeedCoinLogo`, `Icon`, `AddTransactionModal`, `ExportCsvModal`, `Toast`)
- [x] **Step 4.2:** Integrasi halaman `/login` (`masuk_komplek_9_gang_arab`) dan `/register` (`daftar_akun_komplek_9_gang_arab`) ke Backend Auth API & redirect berbasis peran
- [x] **Step 4.3:** Integrasi Portal Kas Bulanan `/` (`kas_bulanan_komplek_9_gang_arab`) ke API ringkasan kas, form input kas (Admin-guarded), kartu status iuran & tunggakan, grafik Recharts, tabel riwayat, export CSV, dan form kontak warga
- [x] **Step 4.4:** Integrasi Dashboard Admin `/admin` (`dashboard_admin_komplek_9_gang_arab`) ke seluruh API (4 tab: `Ringkasan`, `Transaksi Kas`, `Data Warga`, `Pesan Warga`, modal tambah/export, serta fitur reset data)

---

## Phase 5: Verifikasi Akhir & Penjaminan Kualitas
- [x] **Step 5.1:** Jalankan seluruh suite unit test & API integration test serta verifikasi build produksi frontend
- [x] **Step 5.2:** Verifikasi end-to-end alur pengguna (Warga & Admin), akurasi saldo awal/akhir bulan & tunggakan, serta audit kepatuhan visual UI terhadap desain asli
