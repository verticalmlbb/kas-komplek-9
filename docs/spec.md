# Spesifikasi Fungsional — KasKompleks (Komplek 9 Gang Arab)

Dokumen ini disusun berdasarkan **audit menyeluruh terhadap 5 file Frontend/UI** pada direktori sumber `stitch_kas_komplek_9_gang_arab` tanpa mengubah desain visual, palet warna, tipografi, maupun tata letak yang telah dibuat.

---

## 1. Tujuan Aplikasi
**KasKompleks (Kas Bulanan Komplek 9 Gang Arab — RT 09)** adalah aplikasi web untuk:
1. Mencatat dan menghitung iuran bulanan warga per rumah (`No. 01` s.d. `No. 12`).
2. Menghitung tunggakan iuran warga lintas bulan secara akurat.
3. Mencatat pemasukan (iuran warga, donasi) dan pengeluaran kas kompleks (kebersihan, keamanan, perbaikan).
4. Menghitung saldo awal bulan, arus kas bersih bulanan, saldo akhir bulan, dan total saldo kas saat ini secara otomatis.
5. Menghasilkan rekap laporan keuangan bulanan (grafik batang, tabel riwayat, dan ekspor CSV).
6. Menyediakan saluran komunikasi pesan/saran warga kepada Bendahara RT serta dashboard pengelolaan khusus Admin.

---

## 2. Inventaris & Audit File UI Sumber

| No | File UI Sumber | Peran Halaman / Komponen | Target Rute Aplikasi |
|---|---|---|---|
| 1 | `masuk_komplek_9_gang_arab/code.html` | Halaman Masuk (Login) + Panel Akses Cepat Demo | `/login` |
| 2 | `daftar_akun_komplek_9_gang_arab/code.html` | Halaman Daftar Akun Baru (Register) | `/register` |
| 3 | `kas_bulanan_komplek_9_gang_arab/code.html` | Portal Publik / Warga (Beranda, Tentang, Catat Kas, Status Iuran, Laporan, Kontak, Footer) | `/` |
| 4 | `dashboard_admin_komplek_9_gang_arab/code.html` | Dashboard Admin Bendahara (4 Tab: Ringkasan, Transaksi Kas, Data Warga, Pesan Warga) | `/admin` |
| 5 | `add_transaction_modal/code.html` | Modal Bersama `Catat Transaksi Kas` (dengan quick pills & live preview strip) | Komponen Modal |

### Token Desain & Identitas Visual (Dipertahankan 100%)
- **Font:** `Plus Jakarta Sans` (Display/Headline/Body/Label) & `Source Code Pro` (Mono).
- **Palet Warna:** `warm-charcoal` (`#594F4F`), `deep-slate-teal` (`#547980`), `modern-teal` (`#45ADA8`), `fresh-mint` (`#9DE0AD`), `soft-lime-cream` (`#E5FCC2`), `surface-white` (`#FFFFFF`), `teal-tint` (`#F0FAF9`), `mint-tint` (`#EAF9EE`), `lime-tint` (`#F6FEE8`), `unpaid-bg` (`#FFF0F0`), `unpaid-text` (`#93000A`), `light-primary` (`#006A66`), `light-secondary` (`#2A6A41`).
- **Logo:** `SpeedCoinLogo` (koin hijau-teal dengan ikon `$` putih dan garis kecepatan di kiri).

---

## 3. Pemetaan Komponen UI ke Fitur Fungsional

### 3.1 Halaman Masuk (`masuk_komplek_9_gang_arab/code.html` → `/login`)
| Elemen UI | Tipe / ID / Label | Fungsi & Perilaku Target |
|---|---|---|
| Kartu Kiri (Belum Login) | Heading `Masuk ke Akun Anda` | Menampilkan form autentikasi email & password. |
| Input Email | `#login-email` (`type="email"`, `required`) | Validasi format email dan mencocokkan akun di database. |
| Input Password | `#login-password` (`type="password/text"`, `required`) | Input kata sandi dengan tombol toggle ikon `eye`/`eye-off`. |
| Tombol Submit | `Masuk Sekarang` (`button-primary`) | Memanggil API login, membuat sesi terautentikasi, menampilkan toast sukses, dan mengarahkan sesuai peran (`Admin` → `/admin`, `Warga` → `/`). |
| Tautan Register | `Daftar Akun Baru` (sebelumnya `../auth-register/Register.html`) | Navigasi ke rute `/register`. |
| Kartu Sesi Aktif (Sudah Login) | Badge `Sesi Aktif • {role}`, `Halo, {name}`, tombol `Keluar (Logout)` | Menampilkan profil sesi aktif. Ditambahkan tombol navigasi menuju Portal Kas (`/`) atau Dashboard Admin (`/admin` jika Admin), serta tombol `Keluar (Logout)` yang menghapus sesi di server & klien. |
| Kartu Kanan (`Akses Cepat Demo`) | Box `Admin (Bendahara)` (`admin@komplek9.id` / `AdminKomplek9!`) + tombol `Isi Akun Admin`; Box `Pengguna (Warga)` (`warga@komplek9.id` / `WargaKomplek9!`) + tombol `Isi Akun Warga` | Mengisi otomatis field email & password dengan akun demo yang sesuai (tersedia pada mode demo/seed) dan menampilkan toast konfirmasi. |
| Toast | `role="status"` | Notifikasi hasil aksi (berhasil/gagal) hilang otomatis setelah 3,2 detik. |

### 3.2 Halaman Daftar Akun (`daftar_akun_komplek_9_gang_arab/code.html` → `/register`)
| Elemen UI | Tipe / ID / Label | Fungsi & Perilaku Target |
|---|---|---|
| Pemilih Peran | 2 tombol: `Pengguna (Warga)` & `Admin (Bendahara)` | Memilih peran akun yang didaftarkan. *Catatan keamanan: pendaftaran peran `Admin` memerlukan kode undangan/verifikasi admin dari backend kecuali pada lingkungan demo yang dikonfigurasi.* |
| Input Nama Lengkap | `#reg-name` (`type="text"`, `required`) | Nama lengkap pengguna/warga. |
| Input Nomor Rumah | `#reg-house` (`type="text"`, default `No. 09`) | Nomor rumah warga (mis. `No. 09`). |
| Input Email | `#reg-email` (`type="email"`, `required`) | Email unik pengguna (validasi duplikasi di server). |
| Input Password & Konfirmasi | `#reg-pass` & `#reg-confirm` + toggle `eye`/`eye-off` | Minimal 6 karakter, wajib cocok antara password dan konfirmasi. |
| Tombol Submit | `Daftar Akun` (`button-primary`) | Mengirim data registrasi ke backend (`password` di-hash di server, tidak pernah disimpan plaintext). |
| State Sukses (`registeredUser`) | Badge `Pendaftaran Berhasil • {role}`, ringkasan akun, tautan `Lanjut ke Halaman Masuk`, tombol `Daftar Lagi` | Menampilkan konfirmasi pendaftaran berhasil tanpa mengekspos hash sensitif dan mengarahkan ke `/login` atau mereset form. |
| Tautan Login | `Masuk di sini` (sebelumnya `../auth-login/Login.html`) | Navigasi ke rute `/login`. |

### 3.3 Portal Kas Bulanan (`kas_bulanan_komplek_9_gang_arab/code.html` → `/`)
| Seksi / Komponen UI | Elemen & Kontrol | Fungsi & Pemetaan Bisnis |
|---|---|---|
| **1. Navbar (Sticky)** | Brand `#beranda`, link `Beranda`, `Tentang`, `Catat Kas`, `Laporan`, `Kontak`, tombol CTA `Catat Transaksi`, menu hamburger mobile | Navigasi antar seksi halaman (smooth scroll). Ditambahkan tautan kontekstual status sesi (`Masuk` / nama pengguna + tombol `Dashboard Admin` untuk peran Admin) tanpa mengubah susunan nav utama. |
| **2. Hero (`#beranda`)** | Badge `RT 09 • Transparansi Keuangan Warga`, Headline, tombol `Lihat Laporan` & `Input Kas Baru` | Pengenalan portal dan shortcut scroll ke seksi `#laporan` dan `#catat-kas`. |
| **2b. Kartu Ringkasan Kas Live** | Judul periode aktif (dinamis, bukan statis `Desember 2026`), Highlight Card `Total Saldo Saat Ini` + badge `{paidCount} dari {totalResidents} Rumah Lunas`, 2 sub-kartu: `Pemasukan Bln Ini` & `Pengeluaran Bln Ini` | Menampilkan data agregat langsung dari API `/api/dashboard/summary`. Saldo dihitung dari akumulasi seluruh pemasukan dikurangi seluruh pengeluaran; pemasukan & pengeluaran bulan ini dihitung untuk periode berjalan. |
| **3. Tentang (`#tentang`)** | 3 Bento Cards: `Transparan 100%`, `Tersimpan Otomatis`, `Mudah Diakses Warga` | Konten informatif statis tentang transparansi sistem kas Komplek 9. |
| **4. Kalkulator & Input Kas (`#catat-kas`)** | Panel kiri (info + tombol `Reset ke Data Awal`) & Form kanan: Toggle `Pemasukan`/`Pengeluaran`, Select Kategori, Input `#tx-date`, `#tx-desc`, `#tx-amount` (`min=1000`, `step=1000`), 4 pill nominal cepat (`Rp 50.000`, `Rp 100.000`, `Rp 150.000`, `Rp 250.000`), tombol `Simpan Transaksi Kas` | **Hak Akses:** Hanya akun `Admin` yang dapat menyimpan transaksi baru atau melakukan reset data. Untuk `Warga`/tamu, form menampilkan pesan izin akses Bendahara / ajakan login sebagai Admin agar integritas kas terjaga. |
| **5. Status Iuran Warga (`#status-iuran`)** | Header `Daftar Rumah Warga (No. 01 – No. 12)`, pill `{paidCount} / {residents.length} Lunas`, Grid 12 kartu interaktif (`Rumah No. XX`, nama kepala keluarga, nominal `Rp 150.000`, badge `Lunas` atau `Belum Bayar`) | Menampilkan status pembayaran iuran periode aktif serta indikator tunggakan bila ada bulan sebelumnya yang belum terbayar. Klik kartu untuk toggle status `Lunas` / `Belum Bayar` hanya aktif bagi `Admin` (untuk `Warga` bersifat read-only). |
| **6. Laporan Keuangan (`#laporan`)** | Filter Bulan (`Semua Bulan` + daftar bulan dinamis dari DB), Filter Tipe (`Semua`, `Pemasukan`, `Pengeluaran`), Grafik Batang Recharts (`Perbandingan Pemasukan vs Pengeluaran Bulanan`), Input Pencarian, tombol `Export CSV / Cetak Laporan`, Tabel 5 kolom (`Tanggal`, `Keterangan / Warga`, `Kategori`, `Nominal`, `Aksi` hapus) | Menampilkan grafik tren bulanan dan tabel riwayat transaksi terfilter. Tombol hapus baris hanya dapat dieksekusi oleh `Admin`. Tombol Export membuka modal pratinjau CSV + opsi unduh/salin CSV dari data terfilter. |
| **7. Kontak (`#kontak`)** | Kartu Bendahara (`Bpk. H. Ahmad Fauzi`, WA `+62 812-9009-0909`, tombol `Chat WhatsApp Bendahara`) & Form Saran Warga (`#c-name`, `#c-house`, `#c-msg`, tombol `Kirim Pesan Warga`) | Mengirim pesan/saran warga ke backend (`POST /api/messages`) sehingga otomatis masuk ke tab `Pesan Warga` di Dashboard Admin. |
| **8. Footer & Modals** | Footer tautan cepat, Modal `Pratinjau Export CSV Laporan Kas` (textarea + `Salin CSV ke Clipboard`), Toast | Menutup halaman dan menyediakan ekspor CSV siap salin/buka di Excel/Google Sheets. |

### 3.4 Dashboard Admin (`dashboard_admin_komplek_9_gang_arab/code.html` → `/admin`)
Dilindungi oleh autentikasi peran `Admin` (jika belum login atau peran `Warga`, diarahkan ke `/login` atau menampilkan akses ditolak).

| Komponen / Tab | Elemen UI | Fungsi & Pemetaan Bisnis |
|---|---|---|
| **Sidebar Kiri** | Brand `Admin RT 09`, 4 menu tab (`Ringkasan`, `Transaksi Kas`, `Data Warga` + badge jumlah belum bayar, `Pesan Warga` + badge jumlah belum selesai), tombol `Reset Data Awal`, info profil Bendahara | Navigasi antar tab kerja Bendahara dan kontrol reset dataset awal (dengan konfirmasi & audit log). |
| **Top Bar** | Judul tab dinamis, search bar `Cari transaksi / warga...`, tombol `Catat Transaksi` | Pencarian global pada tab aktif dan pemicu pembukaan modal `Catat Transaksi Kas`. |
| **Row 4 Kartu KPI** | 1) `Total Saldo Kas`, 2) `Pemasukan [Periode]`, 3) `Pengeluaran [Periode]`, 4) `Kepatuhan Iuran` (`{paidCount} / {total} Lunas` + progress bar `%`) | Menampilkan indikator keuangan & kepatuhan real-time dari server. |
| **Tab `Ringkasan`** | Grafik `Arus Kas Bulanan` + tombol `Export CSV`; Kartu `Menunggu Pembayaran` (daftar rumah belum bayar + tombol `Tandai Lunas` per baris + `Lihat Semua 12 Rumah`); `Pesan Warga Terbaru` (3 pesan teratas + `Semua Pesan`); `5 Transaksi Terakhir` (+ `Kelola Semua`) | Ringkasan eksekutif bagi Bendahara untuk melihat saldo, piutang/tunggakan iuran, pesan terbaru, dan mutasi kas terkini. |
| **Tab `Transaksi Kas`** | Filter tab (`Semua`, `Pemasukan`, `Pengeluaran`), tombol `Export CSV Laporan`, tabel transaksi lengkap dengan tombol hapus per baris | Pengelolaan penuh buku kas masuk dan keluar. |
| **Tab `Data Warga`** | Filter (`Semua`, `Lunas`, `Belum Bayar`), grid 3 kolom kartu warga interaktif | Mengelola dan mengubah status pelunasan iuran per rumah beserta info tunggakan lintas bulan. |
| **Tab `Pesan Warga`** | Daftar kartu pesan (`sender`, `house`, `date`, `text`) dengan tombol `Tandai Selesai` / `Sudah Selesai` | Menindaklanjuti konfirmasi transfer dan usulan warga dari form `#kontak`. |
| **Modal Bersama (`add_transaction_modal`)** | Modal `Catat Transaksi Kas` (Toggle Tipe, Kategori, Tanggal, Keterangan, Nominal + 4 quick nominal pills + Live Preview Strip + Batal/Simpan) | Menyatukan versi lengkap dari `add_transaction_modal/code.html` ke dalam Dashboard Admin. |

---

## 4. Temuan Audit UI & Penyelarasan Logika Bisnis

1. **Periode Bulan Aktif & Filter Dinamis:**
   - Pada prototipe HTML, bulan aktif di-hardcode `'2026-12'` (`Desember 2026`) dan opsi dropdown filter hanya `2026-12`, `2026-11`, `2026-10`.
   - **Keputusan:** Backend mendukung parameter `period=YYYY-MM` dinamis (default bulan transaksi/sistem aktif atau yang dipilih user) dan mengembalikan daftar periode tersedia untuk dropdown filter tanpa mengubah tampilan dropdown.
2. **Perhitungan Tunggakan Lintas Bulan & Sinkronisasi Ledger:**
   - Pada prototipe HTML, status warga hanya menyimpan satu nilai boolean `paid`, sehingga tidak bisa mencatat pelunasan per bulan maupun menghitung **tunggakan** jika warga menunggak >1 bulan. Selain itu, menekan tombol `Lunas` belum otomatis menambah transaksi kas `Pemasukan`.
   - **Keputusan:** Status iuran disimpan per warga per bulan (`dues_payments` keyed by `resident_id + period`). Saat Admin menandai rumah `Lunas` untuk suatu periode, sistem secara atomik mencatat transaksi `Pemasukan` kategori `Iuran Warga` (jika belum ada) dan memperbarui saldo; saat dibatalkan ke `Belum Bayar`, transaksi terkait dihapus/dibatalkan secara atomik. Tunggakan tiap warga dihitung dari akumulasi bulan belum lunas sejak `start_period` warga tersebut.
3. **Koneksi Form Kontak ke Dashboard Admin:**
   - Pada prototipe `kas_bulanan`, submit form kontak hanya memunculkan toast tanpa menyimpan data.
   - **Keputusan:** Form kontak menyimpan pesan ke database melalui API sehingga langsung tampil di tab `Pesan Warga` pada Dashboard Admin.
4. **Kontrol Akses (RBAC) Tanpa Mengubah Desain:**
   - Pada prototipe `kas_bulanan`, tombol tambah/hapus transaksi dan toggle lunas terbuka untuk siapa saja.
   - **Keputusan:** Operasi baca (transparansi kas, grafik, status lunas, export CSV, kirim pesan) terbuka sesuai kebijakan portal warga, sedangkan seluruh mutasi keuangan (`POST/DELETE /api/transactions`, `PATCH /api/residents/:id/dues`, `PATCH /api/messages/:id`, `POST /api/admin/reset`) wajib terautentikasi sebagai `Admin`.

---

## 5. Aturan Bisnis Perhitungan Keuangan

1. **Satuan Mata Uang:** Seluruh nilai uang disimpan dan dihitung dalam **integer Rupiah (`IDR`)** untuk mencegah kesalahan pembulatan floating-point. Format tampilan: `Rp X.XXX.XXX` (locale `id-ID`).
2. **Tarif Iuran Bulanan Standar:** Default `Rp 150.000` per rumah per bulan (`No. 01` – `No. 12`), tersimpan per rumah pada kolom `monthly_dues`.
3. **Kategori Valid:**
   - `Pemasukan`: `Iuran Warga`, `Donasi`
   - `Pengeluaran`: `Kebersihan`, `Keamanan`, `Perbaikan`
4. **Rumus Perhitungan Kas:**
   - **Total Pemasukan Periode ($M$):** $\sum \text{amount}$ transaksi bertipe `Pemasukan` pada periode $M$.
   - **Total Pengeluaran Periode ($M$):** $\sum \text{amount}$ transaksi bertipe `Pengeluaran` pada periode $M$.
   - **Arus Kas Bersih Periode ($M$):** $\text{Total Pemasukan}(M) - \text{Total Pengeluaran}(M)$.
   - **Saldo Awal Bulan ($M$):** $\sum \text{Pemasukan}(< M) - \sum \text{Pengeluaran}(< M)$.
   - **Saldo Akhir Bulan ($M$):** $\text{Saldo Awal Bulan}(M) + \text{Arus Kas Bersih}(M)$.
   - **Total Saldo Saat Ini:** $\sum \text{Pemasukan (seluruh waktu)} - \sum \text{Pengeluaran (seluruh waktu)}$.
5. **Rumus Tunggakan & Kepatuhan:**
   - **Tunggakan Rumah ($r$) s.d. Periode ($M$):** Jumlah periode $p \in [\text{start\_period}_r, M]$ yang berstatus `UNPAID` dikalikan $(\text{due\_amount}_{r,p} - \text{paid\_amount}_{r,p})$.
   - **Total Tunggakan Kompleks:** $\sum_r \text{Tunggakan}(r)$.
   - **Persentase Kepatuhan Periode ($M$):** $\text{Math.round}\left(\frac{\text{Jumlah Rumah Lunas pada } M}{\text{Total Rumah Aktif}} \times 100\right)\%$.
6. **Validasi Input Transaksi:**
   - Keterangan wajib diisi (minimal 3 karakter, tidak boleh kosong/whitespace).
   - Nominal wajib bilangan bulat positif $\ge \text{Rp } 1.000$.
   - Tanggal wajib berformat valid `YYYY-MM-DD`.
   - Tipe dan kategori harus saling sesuai (tidak boleh `Pemasukan` berkategori `Kebersihan`).

---

## 6. Kriteria Penerimaan (Acceptance Criteria)

| Kode | Area | Kriteria Penerimaan |
|---|---|---|
| **AC-01** | **Autentikasi & RBAC** | Pengguna dapat mendaftar (`Warga`) dan masuk menggunakan email & password; password tersimpan sebagai hash aman; sesi bertahan saat refresh; pengguna `Admin` diarahkan ke Dashboard Admin dan `Warga` ke Portal Kas; akses endpoint mutasi oleh non-Admin mengembalikan HTTP `403`. |
| **AC-02** | **Pencatatan Transaksi Kas** | Admin dapat menambah transaksi `Pemasukan` atau `Pengeluaran` melalui seksi `#catat-kas` maupun modal `Catat Transaksi Kas`; validasi menolak nominal $< 1.000$ atau kategori tidak cocok; saldo total dan ringkasan bulanan langsung terhitung ulang secara akurat. |
| **AC-03** | **Penghapusan & Sinkronisasi** | Admin dapat menghapus transaksi dari tabel laporan; jika transaksi tersebut terhubung dengan pembayaran iuran rumah suatu periode, status rumah pada periode tersebut otomatis kembali menjadi `Belum Bayar` dalam satu transaksi database atomik. |
| **AC-04** | **Iuran Bulanan & Tunggakan** | Sistem menampilkan status `Lunas`/`Belum Bayar` per rumah untuk periode aktif serta menghitung jumlah bulan & nominal tunggakan secara akurat; toggle status oleh Admin memperbarui daftar `Menunggu Pembayaran`, progress bar kepatuhan, dan ledger transaksi kas secara konsisten. |
| **AC-05** | **Laporan, Grafik & CSV** | Filter bulan, filter tipe (`Semua`/`Pemasukan`/`Pengeluaran`), dan pencarian teks bekerja konsisten pada tabel; grafik Recharts menampilkan agregasi per bulan yang sesuai dengan database; modal Export CSV menghasilkan data terfilter yang valid dan aman dari CSV formula injection. |
| **AC-06** | **Pesan Warga** | Pesan yang dikirim melalui form `#kontak` di Portal Warga tersimpan di database dan langsung muncul di tab `Pesan Warga` Dashboard Admin dengan badge jumlah pesan belum selesai yang akurat; Admin dapat menandai pesan `Selesai`. |
| **AC-07** | **Fidelitas UI** | Seluruh halaman mempertahankan desain visual, warna, font, komponen kartu/tabel/badge/modal, dan bahasa Indonesia dari 5 file UI `stitch_kas_komplek_9_gang_arab` tanpa regresi tata letak desktop maupun mobile. |
