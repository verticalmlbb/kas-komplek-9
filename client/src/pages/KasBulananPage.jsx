import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import { EditProfileModal } from '../components/EditProfileModal';
import { ExportCsvModal } from '../components/ExportCsvModal';
import { Icon } from '../components/Icon';
import { PaymentObstacleModal } from '../components/PaymentObstacleModal';
import { RevealOnScroll } from '../components/RevealOnScroll';
import { SpeedCoinLogo } from '../components/SpeedCoinLogo';
import { Toast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatDateID, formatPeriodLong, formatRupiah } from '../utils/format';

export function KasBulananPage() {
  const { user, isAdmin, logout, updateProfile } = useAuth();
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentPeriod = todayIso.slice(0, 7);

  const [summary, setSummary] = useState({
    period: currentPeriod,
    periodLabel: formatPeriodLong(currentPeriod),
    availablePeriods: [currentPeriod],
    balance: 0,
    openingBalance: 0,
    closingBalance: 0,
    monthIncome: 0,
    monthExpense: 0,
    netCashflow: 0,
    paidCount: 0,
    totalResidents: 0,
    compliancePercent: 0,
    totalArrears: 0,
    monthlySeries: [],
  });
  const [transactions, setTransactions] = useState([]);
  const [residents, setResidents] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Form Input Kas state
  const [txType, setTxType] = useState('Pemasukan');
  const [txCategory, setTxCategory] = useState('Iuran Warga');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(todayIso);
  const [submittingTx, setSubmittingTx] = useState(false);

  // Filter & Search state
  const [filterMonth, setFilterMonth] = useState('ALL');
  const [filterType, setFilterType] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Export Modal state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [csvContent, setCsvContent] = useState('');
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [obstacleModalOpen, setObstacleModalOpen] = useState(false);
  const [obstacleTargetResident, setObstacleTargetResident] = useState(null);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactHouse, setContactHouse] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [submittingMsg, setSubmittingMsg] = useState(false);

  // Toast notification state
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadOverview = useCallback(async (periodParam) => {
    try {
      const targetPeriod = periodParam && periodParam !== 'ALL' ? periodParam : undefined;
      const [sumData, resData] = await Promise.all([
        api.dashboard.summary(targetPeriod),
        api.residents.list({ period: targetPeriod }),
      ]);
      setSummary(sumData);
      setResidents(resData.items || []);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data kas komplek.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [showToast]);

  const loadTransactions = useCallback(async () => {
    try {
      const data = await api.transactions.list({
        period: filterMonth,
        type: filterType,
        q: searchQuery.trim(),
      });
      setTransactions(data.items || []);
    } catch (err) {
      showToast(err.message || 'Gagal memuat riwayat transaksi.', 'error');
    }
  }, [filterMonth, filterType, searchQuery, showToast]);

  useEffect(() => {
    loadOverview(filterMonth !== 'ALL' ? filterMonth : undefined);
  }, [filterMonth, loadOverview]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleTypeSwitch = (newType) => {
    setTxType(newType);
    setTxCategory(newType === 'Pemasukan' ? 'Iuran Warga' : 'Kebersihan');
  };

  const handleAddTransaction = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      showToast('Aksi ini khusus Admin (Bendahara). Silakan masuk sebagai Admin.', 'error');
      return;
    }

    const numericAmount = parseInt(String(txAmount).replace(/\D/g, ''), 10);
    if (!txDesc.trim() || !numericAmount || numericAmount < 1000) {
      showToast('Mohon isi keterangan dan nominal minimal Rp 1.000.', 'error');
      return;
    }

    setSubmittingTx(true);
    try {
      await api.transactions.create({
        date: txDate || '2026-12-20',
        type: txType,
        category: txCategory,
        description: txDesc.trim(),
        amount: numericAmount,
      });
      setTxDesc('');
      setTxAmount('');
      showToast(`${txType} ${formatRupiah(numericAmount)} berhasil dicatat!`);
      await Promise.all([
        loadOverview(filterMonth !== 'ALL' ? filterMonth : undefined),
        loadTransactions(),
      ]);
    } catch (err) {
      showToast(err.message || 'Gagal mencatat transaksi.', 'error');
    } finally {
      setSubmittingTx(false);
    }
  };

  const handleDeleteTransaction = async (id) => {
    if (!isAdmin) {
      showToast('Hanya Admin (Bendahara) yang dapat menghapus transaksi.', 'error');
      return;
    }
    try {
      const res = await api.transactions.remove(id);
      showToast(
        res.revertedDues
          ? 'Transaksi dihapus dan status iuran warga terkait dikembalikan ke Belum Bayar.'
          : 'Transaksi dihapus dari riwayat.'
      );
      await Promise.all([
        loadOverview(filterMonth !== 'ALL' ? filterMonth : undefined),
        loadTransactions(),
      ]);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus transaksi.', 'error');
    }
  };

  const handleClearAllData = async () => {
    if (!isAdmin) {
      showToast('Hanya Admin (Bendahara) yang dapat mengosongkan data.', 'error');
      return;
    }
    if (!window.confirm('Yakin ingin mengosongkan seluruh transaksi, daftar warga, iuran, dan pesan warga? Tindakan ini tidak dapat dibatalkan.')) {
      return;
    }
    try {
      await api.admin.clear();
      showToast('Seluruh data operasional berhasil dikosongkan.');
      await Promise.all([
        loadOverview(filterMonth !== 'ALL' ? filterMonth : undefined),
        loadTransactions(),
      ]);
    } catch (err) {
      showToast(err.message || 'Gagal mengosongkan data.', 'error');
    }
  };

  const openObstacleModal = (resident = null) => {
    setObstacleTargetResident(resident);
    setObstacleModalOpen(true);
  };

  const handleSubmitObstacle = async (payload) => {
    await api.messages.create(payload);
    showToast('Terima kasih, info kendala pembayaran Anda telah disampaikan ke Pengurus RT.');
    await loadOverview(filterMonth !== 'ALL' ? filterMonth : undefined);
  };

  const toggleResidentPaid = async (res) => {
    if (!isAdmin) {
      showToast('Perubahan status Lunas / Belum Bayar hanya dapat dilakukan oleh Admin.', 'error');
      return;
    }
    const nextPaid = !res.paid;
    try {
      await api.residents.updateDues(res.id, {
        period: summary.period,
        paid: nextPaid,
      });
      showToast(`${res.houseNo} (${res.name}) ditandai ${nextPaid ? 'Lunas' : 'Belum Bayar'}.`);
      await Promise.all([
        loadOverview(filterMonth !== 'ALL' ? filterMonth : undefined),
        loadTransactions(),
      ]);
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui status iuran warga.', 'error');
    }
  };

  const handleOpenExport = async () => {
    try {
      const text = await api.transactions.exportCsvText({
        period: filterMonth,
        type: filterType,
        q: searchQuery.trim(),
      });
      setCsvContent(text);
      setExportModalOpen(true);
    } catch (err) {
      showToast(err.message || 'Gagal menyiapkan ekspor CSV.', 'error');
    }
  };

  const handleCopyCSV = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(csvContent).then(
        () => showToast('Laporan CSV berhasil disalin ke clipboard!'),
        () => showToast('Siap disalin dari kotak pratinjau CSV.')
      );
    } else {
      showToast('Silakan salin teks CSV dari kotak pratinjau.');
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (!contactName.trim() || !contactMsg.trim()) {
      showToast('Lengkapi nama dan pesan Anda terlebih dahulu.', 'error');
      return;
    }
    setSubmittingMsg(true);
    try {
      await api.messages.create({
        senderName: contactName.trim(),
        houseNo: contactHouse.trim() || '-',
        content: contactMsg.trim(),
      });
      setContactName('');
      setContactHouse('');
      setContactMsg('');
      showToast('Pesan terkirim ke Bendahara! Terima kasih atas masukan Anda.');
    } catch (err) {
      showToast(err.message || 'Gagal mengirim pesan warga.', 'error');
    } finally {
      setSubmittingMsg(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      showToast('Anda telah keluar dari akun.');
    } catch (err) {
      showToast(err.message || 'Gagal logout.', 'error');
    }
  };

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-warm-charcoal font-body antialiased selection:bg-soft-lime-cream selection:text-warm-charcoal">
      {/* 1. NAVBAR (Sticky Glassmorphism) */}
      <header className="sticky top-0 z-40 bg-surface-white/85 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('beranda');
            }}
            className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-modern-teal rounded-DEFAULT"
          >
            <SpeedCoinLogo size={42} />
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-warm-charcoal leading-tight">
                Komplek 9 Gang Arab
              </span>
              <span className="text-label-sm text-light-on-surface-variant">
                Kas Bulanan Warga
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi Utama">
            {[
              { id: 'beranda', label: 'Beranda' },
              { id: 'tentang', label: 'Tentang' },
              { id: 'catat-kas', label: 'Catat Kas' },
              { id: 'laporan', label: 'Laporan' },
              { id: 'kontak', label: 'Kontak' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className="text-label-lg text-warm-charcoal hover:text-light-primary transition-colors duration-state-change"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            {isAdmin && (
              <Link
                to="/admin"
                className="hidden lg:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-soft-lime-cream text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-fresh-mint transition-colors"
              >
                <Icon name="layout-dashboard" className="w-4 h-4" />
                <span>Dashboard Admin</span>
              </Link>
            )}

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setEditProfileOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-soft-lime-cream transition-colors"
                  title="Edit Profil Akun"
                >
                  <Icon name="user" className="w-4 h-4" />
                  <span className="max-w-[130px] truncate">{user.name}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-unpaid-bg hover:text-unpaid-text transition-colors"
                  title={`${user.name} (${user.role})`}
                >
                  <Icon name="log-out" className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-soft-lime-cream transition-colors"
              >
                <Icon name="log-in" className="w-4 h-4" />
                <span>Masuk</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => scrollToSection('catat-kas')}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary hover:-translate-y-0.5 transition-transform transition-colors duration-state-change ease-state-change"
            >
              <Icon name="plus-circle" className="w-4 h-4" />
              <span>Catat Transaksi</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Buka menu navigasi"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant"
            >
              <Icon name={mobileMenuOpen ? 'x' : 'menu'} className="w-5 h-5" />
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-surface-white border-t border-light-outline-variant px-4 py-4 space-y-2">
            {[
              { id: 'beranda', label: 'Beranda' },
              { id: 'tentang', label: 'Tentang' },
              { id: 'catat-kas', label: 'Catat Kas' },
              { id: 'laporan', label: 'Laporan' },
              { id: 'kontak', label: 'Kontak' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full text-left px-4 py-2.5 rounded-DEFAULT text-label-lg text-warm-charcoal hover:bg-soft-lime-cream transition-colors"
              >
                {item.label}
              </button>
            ))}
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-soft-lime-cream text-warm-charcoal border border-light-outline-variant text-label-lg"
              >
                <Icon name="layout-dashboard" className="w-4 h-4" />
                <span>Dashboard Admin</span>
              </Link>
            )}
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setEditProfileOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg"
                >
                  <Icon name="user" className="w-4 h-4" />
                  <span>Edit Profil ({user.name})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg"
                >
                  <Icon name="log-out" className="w-4 h-4" />
                  <span>Keluar ({user.role})</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg"
              >
                <Icon name="log-in" className="w-4 h-4" />
                <span>Masuk Akun</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => scrollToSection('catat-kas')}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg"
            >
              <Icon name="plus-circle" className="w-4 h-4" />
              <span>Catat Transaksi</span>
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 2. HERO SECTION */}
        <section id="beranda" className="py-12 md:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 animate__animated animate__fadeInUp">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-soft-lime-cream border border-light-outline-variant">
                <span className="w-2.5 h-2.5 rounded-full bg-modern-teal"></span>
                <span className="text-label-sm text-warm-charcoal">
                  RT 09 • Transparansi Keuangan Warga
                </span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-warm-charcoal text-balance">
                Uang Kas Komplek 9 Gang Arab, Rapi &amp; Transparan!
              </h1>

              <p className="text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                Pantau iuran keamanan, kebersihan lingkungan, dan dana sosial warga secara real-time. Semua pemasukan dan pengeluaran tercatat terbuka, cepat, dan tersimpan di database terpusat.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => scrollToSection('laporan')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary hover:-translate-y-0.5 transition-transform transition-colors duration-state-change ease-state-change"
                >
                  <Icon name="bar-chart" className="w-4 h-4" />
                  <span>Lihat Laporan</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('catat-kas')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant font-body text-label-lg shadow-sm hover:bg-soft-lime-cream hover:-translate-y-0.5 transition-transform transition-colors duration-state-change ease-state-change"
                >
                  <Icon name="plus-circle" className="w-4 h-4" />
                  <span>Input Kas Baru</span>
                </button>
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="lg:col-span-5 animate__animated animate__fadeInRight anim-delay-100">
              <div className="bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      Ringkasan Kas Live
                    </span>
                    <h2 className="font-headline text-title-lg text-warm-charcoal mt-0.5">
                      {summary.periodLabel || formatPeriodLong(summary.period)}
                    </h2>
                  </div>
                  <div className="w-12 h-12 rounded-md bg-soft-lime-cream flex items-center justify-center text-light-primary">
                    <Icon name="wallet" className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-soft-lime-cream rounded-lg p-5 border border-light-outline-variant">
                  <span className="text-label-sm text-warm-charcoal">
                    Total Saldo Saat Ini
                  </span>
                  <p className="font-headline text-headline-lg text-warm-charcoal tabular-nums mt-1">
                    {loadingData ? '...' : formatRupiah(summary.balance)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-fresh-mint text-light-on-secondary-container text-label-sm">
                      <Icon name="check-circle" className="w-3.5 h-3.5" />
                      <span>{summary.paidCount} dari {summary.totalResidents} Rumah Lunas</span>
                    </span>
                    {summary.totalArrears > 0 && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-unpaid-bg text-unpaid-text text-label-sm border border-light-error-container tabular-nums">
                        Tunggakan: {formatRupiah(summary.totalArrears)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-teal-tint rounded-md p-4 border border-light-outline-variant">
                    <div className="flex items-center gap-2 text-light-primary mb-1">
                      <Icon name="arrow-up-right" className="w-4 h-4" />
                      <span className="text-label-sm">Pemasukan Bln Ini</span>
                    </div>
                    <p className="font-headline text-title-lg text-warm-charcoal tabular-nums">
                      {formatRupiah(summary.monthIncome)}
                    </p>
                  </div>

                  <div className="bg-light-surface-variant rounded-md p-4 border border-light-outline-variant">
                    <div className="flex items-center gap-2 text-light-on-surface-variant mb-1">
                      <Icon name="arrow-down-right" className="w-4 h-4" />
                      <span className="text-label-sm">Pengeluaran Bln Ini</span>
                    </div>
                    <p className="font-headline text-title-lg text-warm-charcoal tabular-nums">
                      {formatRupiah(summary.monthExpense)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. ABOUT SECTION */}
        <section id="tentang" className="py-16 px-4 sm:px-6 lg:px-8 bg-lime-tint border-y border-light-outline-variant">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-10">
              <span className="text-label-sm text-light-primary uppercase tracking-wider">
                Tentang Sistem Kas
              </span>
              <h2 className="font-headline text-headline-lg text-warm-charcoal mt-1 mb-3">
                Kelola Dana Komplek Tanpa Ribet
              </h2>
              <p className="text-body-lg text-light-on-surface-variant">
                Sistem kas digital Komplek 9 Gang Arab hadir menggantikan catatan buku manual agar setiap warga dapat mengecek aliran dana kapan saja dengan jelas.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              <RevealOnScroll className="h-full">
                <article className="h-full bg-surface-white rounded-lg p-6 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-1 transition-transform duration-state-change ease-state-change flex flex-col justify-between">
                  <div>
                    <div className="w-12 h-12 rounded-md bg-teal-tint text-light-primary flex items-center justify-center mb-4">
                      <Icon name="shield-check" className="w-6 h-6" />
                    </div>
                    <h3 className="font-headline text-title-lg text-warm-charcoal mb-2">
                      Transparan 100%
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Setiap iuran warga, donasi, hingga biaya kebersihan dan keamanan tercatat lengkap dengan nominal dan tanggal transaksi.
                    </p>
                  </div>
                </article>
              </RevealOnScroll>

              <RevealOnScroll delayClass="anim-delay-100" className="h-full">
                <article className="h-full bg-surface-white rounded-lg p-6 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-1 transition-transform duration-state-change ease-state-change flex flex-col justify-between">
                  <div>
                    <div className="w-12 h-12 rounded-md bg-mint-tint text-light-secondary flex items-center justify-center mb-4">
                      <Icon name="database" className="w-6 h-6" />
                    </div>
                    <h3 className="font-headline text-title-lg text-warm-charcoal mb-2">
                      Tersimpan Terpusat
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Seluruh data transaksi, iuran bulanan, dan tunggakan tersimpan aman di database server dengan audit trail yang rapi.
                    </p>
                  </div>
                </article>
              </RevealOnScroll>

              <RevealOnScroll delayClass="anim-delay-200" className="h-full">
                <article className="h-full bg-surface-white rounded-lg p-6 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-1 transition-transform duration-state-change ease-state-change flex flex-col justify-between">
                  <div>
                    <div className="w-12 h-12 rounded-md bg-soft-lime-cream text-warm-charcoal flex items-center justify-center mb-4">
                      <Icon name="users" className="w-6 h-6" />
                    </div>
                    <h3 className="font-headline text-title-lg text-warm-charcoal mb-2">
                      Mudah Diakses Warga
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant">
                      Tampilan responsif untuk HP maupun laptop, dilengkapi pencarian cepat, grafik bulanan, dan status bayar per rumah.
                    </p>
                  </div>
                </article>
              </RevealOnScroll>
            </div>
          </div>
        </section>

        {/* 4. KALKULATOR & INPUT KAS SECTION */}
        <section id="catat-kas" className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <RevealOnScroll>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <span className="text-label-sm text-light-primary uppercase tracking-wider">
                Kalkulator &amp; Input Kas
              </span>
              <h2 className="font-headline text-headline-lg text-warm-charcoal">
                Catat Transaksi Baru
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                Tambahkan pemasukan iuran warga, donasi, atau pengeluaran operasional komplek. Saldo dan grafik laporan akan langsung diperbarui.
              </p>

              <div className="bg-soft-lime-cream rounded-lg p-5 border border-light-outline-variant space-y-3">
                <p className="text-label-lg text-warm-charcoal">
                  Mulai pencatatan periode baru?
                </p>
                <p className="text-body-md text-warm-charcoal">
                  Admin Bendahara dapat mengosongkan seluruh catatan transaksi, data rumah warga, dan pesan masuk jika ingin memulai pembukuan dari nol.
                </p>
                <button
                  type="button"
                  onClick={handleClearAllData}
                  disabled={!isAdmin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-DEFAULT bg-surface-white text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-unpaid-bg hover:text-unpaid-text transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Icon name="rotate-ccw" className="w-4 h-4" />
                  <span>Kosongkan Semua Data</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow">
              {!isAdmin && (
                <div className="mb-5 p-4 rounded-DEFAULT bg-teal-tint border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-body-md text-warm-charcoal">
                    <strong>Mode Lihat Warga:</strong> Pencatatan &amp; perubahan kas hanya dapat dilakukan oleh <strong>Admin (Bendahara)</strong>.
                  </div>
                  <Link
                    to="/login"
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-sm hover:bg-light-primary hover:text-light-on-primary transition-colors"
                  >
                    <Icon name="log-in" className="w-4 h-4" />
                    <span>Masuk Admin</span>
                  </Link>
                </div>
              )}

              <form onSubmit={handleAddTransaction} className="space-y-5">
                <div>
                  <label className="block text-label-lg text-warm-charcoal mb-2">Tipe Transaksi</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleTypeSwitch('Pemasukan')}
                      className={`py-3 px-4 rounded-DEFAULT text-label-lg border transition-colors duration-state-change flex items-center justify-center gap-2 ${txType === 'Pemasukan'
                          ? 'bg-modern-teal text-light-on-primary-container border-modern-teal font-bold'
                          : 'bg-light-surface-variant text-warm-charcoal border-light-outline-variant hover:bg-teal-tint'
                        }`}
                    >
                      <Icon name="arrow-up-right" className="w-4 h-4" />
                      <span>Pemasukan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTypeSwitch('Pengeluaran')}
                      className={`py-3 px-4 rounded-DEFAULT text-label-lg border transition-colors duration-state-change flex items-center justify-center gap-2 ${txType === 'Pengeluaran'
                          ? 'bg-deep-slate-teal text-light-on-tertiary border-deep-slate-teal font-bold'
                          : 'bg-light-surface-variant text-warm-charcoal border-light-outline-variant hover:bg-light-surface-variant'
                        }`}
                    >
                      <Icon name="arrow-down-right" className="w-4 h-4" />
                      <span>Pengeluaran</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="tx-category" className="block text-label-lg text-warm-charcoal mb-1.5">
                      Kategori
                    </label>
                    <select
                      id="tx-category"
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                    >
                      {txType === 'Pemasukan' ? (
                        <>
                          <option value="Iuran Warga">Iuran Warga</option>
                          <option value="Donasi">Donasi</option>
                        </>
                      ) : (
                        <>
                          <option value="Kebersihan">Kebersihan</option>
                          <option value="Keamanan">Keamanan</option>
                          <option value="Perbaikan">Perbaikan</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tx-date" className="block text-label-lg text-warm-charcoal mb-1.5">
                      Tanggal
                    </label>
                    <input
                      id="tx-date"
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="tx-desc" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Nama Warga / Keterangan
                  </label>
                  <input
                    id="tx-desc"
                    type="text"
                    placeholder={txType === 'Pemasukan' ? 'Contoh: Iuran Bulanan — Rumah No. 09' : 'Contoh: Beli Sapu & Lampu Pos Ronda'}
                    value={txDesc}
                    onChange={(e) => setTxDesc(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>

                <div>
                  <label htmlFor="tx-amount" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Nominal (Rp)
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    min="1000"
                    step="1000"
                    placeholder="300000"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md tabular-nums focus:border-modern-teal focus:ring-modern-teal"
                  />
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {[100000, 150000, 300000, 600000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTxAmount(String(preset))}
                        className="px-3 py-1 rounded-full bg-soft-lime-cream text-warm-charcoal text-label-sm hover:bg-fresh-mint transition-colors tabular-nums"
                      >
                        {formatRupiah(preset)}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!isAdmin || submittingTx}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container font-body text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary hover:-translate-y-0.5 transition-transform transition-colors duration-state-change ease-state-change disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Icon name="plus-circle" className="w-5 h-5" />
                  <span>{submittingTx ? 'Menyimpan...' : 'Simpan Transaksi Kas'}</span>
                </button>
              </form>
            </div>
          </div>
          </RevealOnScroll>
        </section>

        {/* 5. STATUS IURAN WARGA SECTION */}
        <section id="status-iuran" className="py-16 px-4 sm:px-6 lg:px-8 bg-teal-tint border-y border-light-outline-variant">
          <RevealOnScroll className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <span className="text-label-sm text-light-primary uppercase tracking-wider">
                  Status Iuran Bulan {summary.periodLabel || formatPeriodLong(summary.period)}
                </span>
                <h2 className="font-headline text-headline-lg text-warm-charcoal mt-1">
                  Daftar Rumah Warga ({residents.length} Rumah)
                </h2>
                <p className="text-body-md text-light-on-surface-variant mt-1">
                  {isAdmin
                    ? 'Iuran wajib Rp 300.000/bulan per rumah. Klik badge status untuk mengubah Lunas / Belum Bayar.'
                    : 'Pantauan status Lunas / Belum Bayar iuran wajib Rp 300.000/bulan per rumah warga.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-soft-lime-cream border border-light-outline-variant shadow-sm">
                  <Icon name="wallet" className="w-4 h-4 text-light-primary" />
                  <span className="text-label-lg text-warm-charcoal tabular-nums">
                    Wajib: Rp 300.000 / bln
                  </span>
                </div>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-white border border-light-outline-variant shadow-sm">
                  <span className="w-3 h-3 rounded-full bg-fresh-mint"></span>
                  <span className="text-label-lg text-warm-charcoal tabular-nums">
                    {summary.paidCount} / {summary.totalResidents} Lunas
                  </span>
                </div>
              </div>
            </div>

            {/* Banner Pertanyaan Kendala Pembayaran untuk Warga yang Belum Lunas */}
            {residents.some((r) => !r.paid) && (
              <div className="bg-surface-white rounded-xl p-5 border border-light-error-container soft-card-shadow flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-md bg-unpaid-bg text-unpaid-text flex items-center justify-center shrink-0">
                    <Icon name="clock" className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-headline text-title-md text-warm-charcoal">
                      Belum melunasi Kas Bulanan Rp 300.000? Apakah ada kendala dalam membayar Kas Bulanan?
                    </h3>
                    <p className="text-body-md text-light-on-surface-variant mt-0.5">
                      Terdapat <strong>{residents.filter((r) => !r.paid).length} rumah</strong> berstatus <strong>Belum Bayar</strong> pada {summary.periodLabel || formatPeriodLong(summary.period)}. Jika ada kendala atau butuh penjadwalan, silakan beri tahu pengurus RT.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const matched = user?.houseNo
                      ? residents.find(
                          (r) =>
                            !r.paid &&
                            r.houseNo.trim().toLowerCase() === user.houseNo.trim().toLowerCase()
                        )
                      : null;
                    openObstacleModal(matched || null);
                  }}
                  className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-unpaid-bg text-unpaid-text border border-light-error-container text-label-lg hover:bg-light-error-container transition-colors"
                >
                  <Icon name="message-square" className="w-4 h-4" />
                  <span>Sampaikan Kendala</span>
                </button>
              </div>
            )}

            {residents.length === 0 ? (
              <div className="bg-surface-white rounded-xl p-8 border border-light-outline-variant text-center space-y-3">
                <p className="font-headline text-title-md text-warm-charcoal">
                  Belum ada data rumah warga yang terdaftar.
                </p>
                <p className="text-body-md text-light-on-surface-variant">
                  Admin Bendahara dapat menambahkan daftar rumah warga (iuran wajib Rp 300.000/bulan) melalui Dashboard Admin → tab Data Warga.
                </p>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors"
                  >
                    <Icon name="users" className="w-4 h-4" />
                    <span>Tambah Warga di Dashboard Admin</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {residents.map((res) => (
                  <div
                    key={res.id}
                    className={`bg-surface-white rounded-md p-4 border transition-colors shadow-sm flex flex-col justify-between gap-3 ${
                      res.paid
                        ? 'border-light-outline-variant hover:bg-lime-tint'
                        : 'border-light-error-container/80 hover:bg-unpaid-bg/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-label-sm text-light-primary block">
                          Rumah {res.houseNo}
                        </span>
                        <span className="font-headline text-title-md text-warm-charcoal block truncate">
                          {res.name}
                        </span>
                        <span className="text-body-md text-light-on-surface-variant tabular-nums block">
                          {formatRupiah(res.amount)} / bln
                        </span>
                        {res.arrearsMonths > 0 && (
                          <span className="text-label-sm text-unpaid-text tabular-nums block mt-0.5">
                            Tunggakan: {res.arrearsMonths} bln ({formatRupiah(res.arrearsAmount)})
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleResidentPaid(res)}
                        title={isAdmin ? 'Klik untuk ubah status Lunas / Belum Bayar' : undefined}
                        className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-label-sm transition-colors ${
                          res.paid
                            ? 'bg-fresh-mint text-light-on-secondary-container'
                            : 'bg-unpaid-bg text-unpaid-text border border-light-error-container'
                        } ${isAdmin ? 'cursor-pointer hover:opacity-85' : 'cursor-default'}`}
                      >
                        <Icon name={res.paid ? 'check-circle' : 'clock'} className="w-3.5 h-3.5" />
                        <span>{res.paid ? 'Lunas' : 'Belum Bayar'}</span>
                      </button>
                    </div>

                    {!res.paid && (
                      <div className="pt-2.5 border-t border-light-outline-variant/70 space-y-2">
                        {res.obstacleReport ? (
                          <div className="flex items-center justify-between gap-2 text-label-sm">
                            <span className="text-warm-charcoal truncate" title={res.obstacleReport.reason}>
                              Kendala: {res.obstacleReport.reason}
                            </span>
                            <button
                              type="button"
                              onClick={() => openObstacleModal(res)}
                              className="shrink-0 text-light-primary hover:underline"
                            >
                              Ubah
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-label-sm text-light-on-surface-variant">
                              Ada kendala membayar kas?
                            </span>
                            <button
                              type="button"
                              onClick={() => openObstacleModal(res)}
                              className="shrink-0 px-2.5 py-1 rounded-DEFAULT bg-unpaid-bg text-unpaid-text border border-light-error-container text-label-sm hover:bg-light-error-container transition-colors"
                            >
                              Isi Kendala
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </RevealOnScroll>
        </section>

        {/* 6. REPORT SECTION (Laporan Keuangan) */}
        <section id="laporan" className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
          <RevealOnScroll className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-label-sm text-light-primary uppercase tracking-wider">
                Laporan Keuangan
              </span>
              <h2 className="font-headline text-headline-lg text-warm-charcoal mt-1">
                Grafik &amp; Riwayat Transaksi
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter Bulan"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="rounded-DEFAULT border-light-outline-variant bg-surface-white text-warm-charcoal text-label-lg py-2.5 px-4 focus:border-modern-teal focus:ring-modern-teal"
              >
                <option value="ALL">Semua Bulan</option>
                {(summary.availablePeriods || []).map((p) => (
                  <option key={p} value={p}>
                    {formatPeriodLong(p)}
                  </option>
                ))}
              </select>

              <div className="inline-flex rounded-DEFAULT bg-light-surface-variant p-1 border border-light-outline-variant">
                {['Semua', 'Pemasukan', 'Pengeluaran'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterType(tab)}
                    className={`px-3.5 py-1.5 rounded-sm text-label-sm transition-colors ${filterType === tab
                        ? 'bg-modern-teal text-light-on-primary-container font-bold shadow-sm'
                        : 'text-warm-charcoal hover:bg-surface-white'
                      }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h3 className="font-headline text-title-lg text-warm-charcoal">
                  Perbandingan Pemasukan vs Pengeluaran Bulanan
                </h3>
                <p className="text-body-md text-light-on-surface-variant">
                  Arahkan kursor ke batang grafik untuk melihat detail nominal Rupiah.
                </p>
              </div>
              <div className="flex items-center gap-4 text-label-sm">
                <span className="inline-flex items-center gap-1.5 text-warm-charcoal">
                  <span className="w-3 h-3 rounded-sm bg-modern-teal"></span>
                  Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5 text-warm-charcoal">
                  <span className="w-3 h-3 rounded-sm bg-deep-slate-teal"></span>
                  Pengeluaran
                </span>
              </div>
            </div>

            <div className="w-full h-72">
              {summary.monthlySeries && summary.monthlySeries.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.monthlySeries} margin={{ top: 10, right: 16, left: 8, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#D5E2E0" vertical={false} />
                    <XAxis dataKey="bulan" tick={{ fill: '#594F4F', fontSize: 13 }} axisLine={{ stroke: '#D5E2E0' }} />
                    <YAxis
                      tick={{ fill: '#547980', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `Rp ${(v / 1000).toLocaleString('id-ID')}rb`}
                    />
                    <Tooltip
                      formatter={(val) => formatRupiah(val)}
                      contentStyle={{
                        borderRadius: '16px',
                        border: '1px solid #D5E2E0',
                        backgroundColor: '#FFFFFF',
                        color: '#594F4F',
                      }}
                    />
                    <Bar dataKey="Pemasukan" fill="#45ADA8" radius={[8, 8, 0, 0]} maxBarSize={48} />
                    <Bar dataKey="Pengeluaran" fill="#547980" radius={[8, 8, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center rounded-md bg-light-surface-variant text-body-md text-light-on-surface-variant">
                  Belum ada data transaksi untuk ditampilkan pada grafik.
                </div>
              )}
            </div>
          </div>

          <div className="bg-surface-white rounded-xl border border-light-outline-variant soft-card-shadow overflow-hidden">
            <div className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant">
                  <Icon name="search" className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  placeholder="Cari nama warga atau keterangan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                />
              </div>

              <button
                type="button"
                onClick={handleOpenExport}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-DEFAULT bg-light-primary text-light-on-primary font-body text-label-lg hover:bg-deep-slate-teal hover:-translate-y-0.5 transition-transform transition-colors duration-state-change"
              >
                <Icon name="download" className="w-4 h-4" />
                <span>Export CSV / Cetak Laporan</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-variant border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase tracking-wider">Tanggal</th>
                    <th scope="col" className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase tracking-wider">Keterangan / Warga</th>
                    <th scope="col" className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase tracking-wider">Kategori</th>
                    <th scope="col" className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase tracking-wider text-right">Nominal</th>
                    <th scope="col" className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase tracking-wider text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-10 px-4 text-center text-body-md text-light-on-surface-variant">
                        Tidak ada transaksi yang sesuai dengan filter atau pencarian Anda.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-lime-tint transition-colors duration-state-change">
                        <td className="py-3.5 px-4 text-body-md text-light-on-surface-variant whitespace-nowrap tabular-nums">
                          {formatDateID(tx.date)}
                        </td>
                        <td className="py-3.5 px-4 text-body-md font-semibold text-warm-charcoal">
                          {tx.description}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-3 py-1 rounded-full text-label-sm ${tx.type === 'Pemasukan'
                                ? 'bg-mint-tint text-light-secondary'
                                : 'bg-light-surface-variant text-light-on-surface-variant'
                              }`}
                          >
                            {tx.category}
                          </span>
                        </td>
                        <td
                          className={`py-3.5 px-4 text-body-md font-bold text-right whitespace-nowrap tabular-nums ${tx.type === 'Pemasukan' ? 'text-light-primary' : 'text-warm-charcoal'
                            }`}
                        >
                          {tx.type === 'Pemasukan' ? '+ ' : '- '}
                          {formatRupiah(tx.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteTransaction(tx.id)}
                            disabled={!isAdmin}
                            aria-label={`Hapus ${tx.description}`}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-unpaid-bg text-unpaid-text hover:bg-light-error-container transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Icon name="trash-2" className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </RevealOnScroll>
        </section>

        {/* 7. CONTACT SECTION */}
        <section id="kontak" className="py-16 px-4 sm:px-6 lg:px-8 bg-lime-tint border-t border-light-outline-variant">
          <RevealOnScroll className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <span className="text-label-sm text-light-primary uppercase tracking-wider">
                Kontak Pengurus RT
              </span>
              <h2 className="font-headline text-headline-lg text-warm-charcoal">
                Ada Pertanyaan atau Konfirmasi Iuran?
              </h2>
              <p className="text-body-md text-light-on-surface-variant">
                Hubungi Bendahara RT 09 Komplek 9 Gang Arab secara langsung atau kirimkan saran untuk perbaikan lingkungan kita.
              </p>

              <div className="bg-surface-white rounded-lg p-6 border border-light-outline-variant soft-card-shadow space-y-4">
                <div>
                  <span className="text-label-sm text-light-on-surface-variant">Bendahara RT 09</span>
                  <h3 className="font-headline text-title-lg text-warm-charcoal">Hafidz Nurfikri Ramadhani</h3>
                </div>
                <div className="text-body-md text-warm-charcoal space-y-1">
                  <p><strong>WhatsApp:</strong> +62 815-5072-777</p>
                  <p className="text-balance"><strong>Jam Layanan:</strong> Senin – Minggu, 08.00 – 22.00 WIB</p>
                </div>
                <a
                  href="https://wa.me/628155072777"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-DEFAULT bg-fresh-mint text-light-on-secondary-container text-label-lg hover:bg-modern-teal hover:text-light-on-primary-container transition-colors"
                >
                  <Icon name="phone" className="w-4 h-4" />
                  <span>Chat WhatsApp Bendahara</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow">
              <h3 className="font-headline text-title-lg text-warm-charcoal mb-4">
                Kirim Pesan atau Saran Warga
              </h3>
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="c-name" className="block text-label-lg text-warm-charcoal mb-1.5">
                      Nama Warga
                    </label>
                    <input
                      id="c-name"
                      type="text"
                      placeholder="Contoh: Ibu Sari"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-house" className="block text-label-lg text-warm-charcoal mb-1.5">
                      Nomor Rumah
                    </label>
                    <input
                      id="c-house"
                      type="text"
                      placeholder="Contoh: No. 02"
                      value={contactHouse}
                      onChange={(e) => setContactHouse(e.target.value)}
                      className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="c-msg" className="block text-label-lg text-warm-charcoal mb-1.5">
                    Pesan / Saran
                  </label>
                  <textarea
                    id="c-msg"
                    rows="4"
                    placeholder="Tuliskan konfirmasi transfer atau usulan kegiatan komplek..."
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingMsg}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors disabled:opacity-60"
                >
                  <Icon name="send" className="w-4 h-4" />
                  <span>{submittingMsg ? 'Mengirim...' : 'Kirim Pesan Warga'}</span>
                </button>
              </form>
            </div>
          </RevealOnScroll>
        </section>
      </main>

      {/* 8. FOOTER */}
      <footer className="bg-deep-slate-teal text-surface-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <SpeedCoinLogo size={42} />
            <div>
              <span className="font-headline text-title-lg text-surface-white block">
                Komplek 9 Gang Arab
              </span>
              <span className="text-body-md text-surface-white">
                Transparan, Rapi, &amp; Terpercaya untuk Warga
              </span>
            </div>
          </div>

          <nav className="flex flex-wrap gap-6" aria-label="Tautan Cepat Footer">
            {[
              { id: 'beranda', label: 'Beranda' },
              { id: 'tentang', label: 'Tentang' },
              { id: 'catat-kas', label: 'Catat Kas' },
              { id: 'status-iuran', label: 'Status Iuran' },
              { id: 'laporan', label: 'Laporan' },
              { id: 'kontak', label: 'Kontak' },
            ].map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(link.id);
                }}
                className="text-label-lg text-surface-white hover:text-soft-lime-cream transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-surface-white/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-body-md text-surface-white">
          <p>© 2026 Komplek 9 Gang Arab</p>
          <p>Platform Kas Bulanan Warga RT 09</p>
        </div>
      </footer>

      <ExportCsvModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        csvContent={csvContent}
        rowCount={transactions.length}
        onCopy={handleCopyCSV}
      />

      <EditProfileModal
        isOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={user}
        onSubmit={async (payload) => {
          const updated = await updateProfile(payload);
          showToast(`Profil berhasil diperbarui (${updated.name}).`);
        }}
        onError={(msg) => showToast(msg, 'error')}
      />

      <PaymentObstacleModal
        isOpen={obstacleModalOpen}
        onClose={() => setObstacleModalOpen(false)}
        resident={obstacleTargetResident}
        period={summary.period}
        periodLabel={summary.periodLabel || formatPeriodLong(summary.period)}
        currentUser={user}
        onSubmit={handleSubmitObstacle}
        onError={(msg) => showToast(msg, 'error')}
      />

      <Toast toast={toast} />
    </div>
  );
}
