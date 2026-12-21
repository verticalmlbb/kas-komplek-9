import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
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
import { AddTransactionModal } from '../components/AddTransactionModal';
import { EditProfileModal } from '../components/EditProfileModal';
import { EditResidentModal } from '../components/EditResidentModal';
import { ExportCsvModal } from '../components/ExportCsvModal';
import { Icon } from '../components/Icon';
import { SpeedCoinLogo } from '../components/SpeedCoinLogo';
import { Toast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { formatDateID, formatPeriodLong, formatRupiah } from '../utils/format';

export function AdminDashboardPage() {
  const { user, loading: authLoading, isAdmin, logout, updateProfile } = useAuth();
  const currentPeriod = new Date().toISOString().slice(0, 7);

  const [activeTab, setActiveTab] = useState('ringkasan');
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [residents, setResidents] = useState([]);
  const [messages, setMessages] = useState([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('Semua');
  const [residentFilter, setResidentFilter] = useState('Semua');

  // Add Resident form state
  const [newHouseNo, setNewHouseNo] = useState('');
  const [newResName, setNewResName] = useState('');
  const [newMonthlyDues, setNewMonthlyDues] = useState('300000');
  const [newStartPeriod, setNewStartPeriod] = useState(currentPeriod);
  const [addingResident, setAddingResident] = useState(false);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [csvContent, setCsvContent] = useState('');
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editingResident, setEditingResident] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, tone = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAllAdminData = useCallback(async (periodOverride) => {
    if (!isAdmin) return;
    const periodParam = periodOverride !== undefined ? periodOverride : (selectedPeriod || undefined);
    try {
      const [sumData, txData, resData, msgData] = await Promise.all([
        api.dashboard.summary(periodParam),
        api.transactions.list({ type: filterType, q: searchQuery.trim() }),
        api.residents.list({ period: periodParam, status: residentFilter, q: searchQuery.trim() }),
        api.messages.list(),
      ]);
      setSummary(sumData);
      setTransactions(txData.items || []);
      setResidents(resData.items || []);
      setMessages(msgData.items || []);
      setUnreadMessagesCount(msgData.unreadCount || 0);
    } catch (err) {
      showToast(err.message || 'Gagal memuat data dashboard admin.', 'error');
    }
  }, [isAdmin, selectedPeriod, filterType, residentFilter, searchQuery, showToast]);

  useEffect(() => {
    if (isAdmin) {
      loadAllAdminData();
    }
  }, [isAdmin, loadAllAdminData]);

  const unpaidResidents = useMemo(() => residents.filter((r) => !r.paid), [residents]);

  const handleToggleResidentPaid = async (res) => {
    const next = !res.paid;
    try {
      await api.residents.updateDues(res.id, {
        period: summary.period,
        paid: next,
      });
      showToast(`Status ${res.houseNo} (${res.name}) diubah menjadi ${next ? 'Lunas' : 'Belum Bayar'}.`);
      await loadAllAdminData(summary.period);
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui status iuran.', 'error');
    }
  };

  const handleToggleMessageResolved = async (m) => {
    const next = !m.resolved;
    try {
      await api.messages.updateResolved(m.id, next);
      showToast(`Pesan dari ${m.sender} ditandai ${next ? 'Selesai' : 'Perlu Tindak Lanjut'}.`);
      await loadAllAdminData(summary.period);
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui status pesan.', 'error');
    }
  };

  const handleDeleteTx = async (id) => {
    try {
      const res = await api.transactions.remove(id);
      showToast(
        res.revertedDues
          ? 'Transaksi dihapus dan status iuran terkait dikembalikan ke Belum Bayar.'
          : 'Transaksi berhasil dihapus.'
      );
      await loadAllAdminData(summary.period);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus transaksi.', 'error');
    }
  };

  const handleAddTx = async (payload) => {
    if (!payload.description || !payload.amount || payload.amount < 1000) {
      showToast('Lengkapi keterangan dan nominal transaksi minimal Rp 1.000.', 'error');
      return false;
    }
    setSubmittingTx(true);
    try {
      await api.transactions.create(payload);
      setAddModalOpen(false);
      showToast(`${payload.type} ${formatRupiah(payload.amount)} ditambahkan!`);
      await loadAllAdminData(summary.period);
      return true;
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan transaksi.', 'error');
      return false;
    } finally {
      setSubmittingTx(false);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Yakin ingin mengosongkan seluruh data transaksi, warga, iuran, dan pesan?')) {
      return;
    }
    try {
      await api.admin.clear();
      setSelectedPeriod('');
      showToast('Seluruh data operasional berhasil dikosongkan. Siap diisi data warga komplek Anda.');
      await loadAllAdminData('');
    } catch (err) {
      showToast(err.message || 'Gagal mengosongkan data admin.', 'error');
    }
  };

  const handleAddResident = async (e) => {
    e.preventDefault();
    const duesAmt = parseInt(String(newMonthlyDues).replace(/\D/g, ''), 10);
    if (!newHouseNo.trim() || !newResName.trim() || !duesAmt || duesAmt < 1000) {
      showToast('Lengkapi nomor rumah, nama warga, dan nominal iuran minimal Rp 1.000.', 'error');
      return;
    }
    setAddingResident(true);
    try {
      await api.residents.create({
        houseNo: newHouseNo.trim(),
        name: newResName.trim(),
        monthlyDues: duesAmt,
        startPeriod: newStartPeriod || currentPeriod,
      });
      setNewHouseNo('');
      setNewResName('');
      showToast(`Warga ${newHouseNo.trim()} (${newResName.trim()}) berhasil ditambahkan.`);
      await loadAllAdminData(summary.period);
    } catch (err) {
      showToast(err.message || 'Gagal menambahkan warga.', 'error');
    } finally {
      setAddingResident(false);
    }
  };

  const handleDeleteResident = async (res) => {
    if (!window.confirm(`Hapus data warga ${res.houseNo} (${res.name})?`)) {
      return;
    }
    try {
      await api.residents.remove(res.id);
      showToast(`Data warga ${res.houseNo} berhasil dihapus.`);
      await loadAllAdminData(summary.period);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus data warga.', 'error');
    }
  };

  const handleUpdateResident = async (residentId, payload) => {
    await api.residents.update(residentId, payload);
    showToast(`Data warga ${payload.houseNo} (${payload.name}) berhasil diperbarui.`);
    await loadAllAdminData(summary.period);
  };

  const handleOpenExport = async () => {
    try {
      const text = await api.transactions.exportCsvText({
        period: 'ALL',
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
        () => showToast('CSV laporan berhasil disalin!'),
        () => showToast('Silakan salin teks CSV dari pratinjau.')
      );
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-background text-warm-charcoal font-body">
        <div className="bg-surface-white rounded-xl px-6 py-4 border border-light-outline-variant soft-card-shadow text-label-lg">
          Memeriksa sesi Admin...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-lime-tint text-warm-charcoal font-body p-4">
        <div className="max-w-md w-full bg-surface-white rounded-xl p-6 sm:p-8 border border-light-outline-variant soft-card-shadow space-y-4 text-center">
          <div className="w-12 h-12 rounded-full bg-unpaid-bg text-unpaid-text flex items-center justify-center mx-auto">
            <Icon name="shield-check" className="w-6 h-6" />
          </div>
          <h1 className="font-headline text-title-lg text-warm-charcoal">
            Akses Khusus Admin (Bendahara)
          </h1>
          <p className="text-body-md text-light-on-surface-variant">
            Akun Anda ({user.email}) berstatus <strong>{user.role}</strong>. Silakan kembali ke Portal Kas Warga atau masuk dengan akun Admin.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors"
            >
              Ke Portal Kas Warga
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-lg hover:bg-soft-lime-cream transition-colors"
            >
              Ganti Akun
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'ringkasan', label: 'Ringkasan', icon: 'layout-dashboard' },
    { id: 'transaksi', label: 'Transaksi Kas', icon: 'receipt' },
    { id: 'warga', label: 'Data Warga', icon: 'users', badge: unpaidResidents.length },
    { id: 'pesan', label: 'Pesan Warga', icon: 'message-square', badge: unreadMessagesCount },
  ];

  const tabTitles = {
    ringkasan: 'Ringkasan Monitoring Kas',
    transaksi: 'Kelola Transaksi Kas',
    warga: 'Monitoring Iuran Warga',
    pesan: 'Kotak Masuk Pesan Warga',
  };

  return (
    <div className="min-h-screen flex bg-light-background text-warm-charcoal font-body antialiased">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-warm-charcoal/40 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Left Admin Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 min-h-screen bg-deep-slate-teal text-surface-white flex flex-col justify-between transition-transform duration-surface-enter lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-20 px-5 flex items-center justify-between border-b border-surface-white/15">
            <div className="flex items-center gap-3">
              <SpeedCoinLogo size={36} />
              <div>
                <span className="font-headline text-title-md text-surface-white block leading-tight">
                  Admin RT 09
                </span>
                <span className="text-label-sm text-surface-white block">
                  Komplek 9 Gang Arab
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup sidebar"
              className="lg:hidden p-1.5 rounded-DEFAULT text-surface-white hover:bg-surface-white/10"
            >
              <Icon name="x" className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-1.5" aria-label="Menu Admin">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-DEFAULT text-label-lg transition-colors duration-state-change ${
                    active
                      ? 'bg-modern-teal text-light-on-primary-container font-bold shadow-sm'
                      : 'text-surface-white hover:bg-surface-white/10'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon name={item.icon} className="w-5 h-5" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-label-sm tabular-nums ${
                        active
                          ? 'bg-surface-white text-warm-charcoal'
                          : 'bg-soft-lime-cream text-warm-charcoal'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-surface-white/15 space-y-2.5">
          <Link
            to="/"
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-DEFAULT bg-surface-white/10 text-surface-white text-label-sm hover:bg-surface-white/20 transition-colors"
          >
            <Icon name="wallet" className="w-4 h-4" />
            <span>Lihat Portal Warga</span>
          </Link>
          <button
            type="button"
            onClick={handleClearAll}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-DEFAULT bg-surface-white text-warm-charcoal text-label-sm hover:bg-unpaid-bg hover:text-unpaid-text transition-colors"
          >
            <Icon name="rotate-ccw" className="w-4 h-4" />
            <span>Kosongkan Semua Data</span>
          </button>
          <div className="px-2 pt-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-label-sm text-surface-white font-semibold truncate">{user.name}</p>
              <p className="text-label-sm text-surface-white/80">Bendahara Komplek</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setEditProfileOpen(true)}
                aria-label="Edit profil akun"
                className="px-2.5 py-1.5 rounded-DEFAULT bg-surface-white/15 text-surface-white text-label-sm hover:bg-modern-teal hover:text-light-on-primary-container transition-colors"
                title="Edit Profil"
              >
                Edit Profil
              </button>
              <button
                type="button"
                onClick={logout}
                aria-label="Keluar dari akun Admin"
                className="p-2 rounded-DEFAULT text-surface-white hover:bg-surface-white/15"
                title="Keluar"
              >
                <Icon name="log-out" className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-20 bg-surface-white/90 backdrop-blur-md border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu admin"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant"
            >
              <Icon name="menu" className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-headline text-title-lg text-warm-charcoal">
                {tabTitles[activeTab]}
              </h1>
              <p className="text-label-sm text-light-on-surface-variant hidden sm:block">
                Pemantauan real-time kas, iuran warga, dan laporan website
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="Pilih Periode"
              value={selectedPeriod || summary.period}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="hidden sm:block rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-label-sm py-2 px-3 focus:border-modern-teal focus:ring-modern-teal"
            >
              {(summary.availablePeriods || [summary.period]).map((p) => (
                <option key={p} value={p}>
                  {formatPeriodLong(p)}
                </option>
              ))}
            </select>

            <div className="relative hidden md:block w-56">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant">
                <Icon name="search" className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Cari transaksi / warga..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
              />
            </div>

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg shadow-sm hover:bg-light-primary hover:text-light-on-primary transition-colors"
            >
              <Icon name="plus-circle" className="w-4 h-4" />
              <span className="hidden sm:inline">Catat Transaksi</span>
              <span className="sm:hidden">Catat</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* KPI Bento Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <article className="bg-soft-lime-cream rounded-lg p-5 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-0.5 transition-all duration-state-change animate__animated animate__fadeInUp">
              <div className="flex items-center justify-between mb-2">
                <span className="text-label-sm text-warm-charcoal uppercase tracking-wide">Total Saldo Kas</span>
                <Icon name="wallet" className="w-5 h-5 text-light-primary" />
              </div>
              <p className="font-headline text-headline-md text-warm-charcoal tabular-nums">
                {formatRupiah(summary.balance)}
              </p>
              <span className="text-label-sm text-light-primary mt-1 block tabular-nums">
                Saldo akhir {summary.periodLabel}: {formatRupiah(summary.closingBalance)}
              </span>
            </article>

            <article className="bg-surface-white rounded-lg p-5 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-0.5 transition-all duration-state-change animate__animated animate__fadeInUp anim-delay-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-label-sm text-light-on-surface-variant uppercase tracking-wide">
                  Pemasukan {summary.periodLabel}
                </span>
                <Icon name="arrow-up-right" className="w-5 h-5 text-light-primary" />
              </div>
              <p className="font-headline text-headline-md text-warm-charcoal tabular-nums">
                {formatRupiah(summary.monthIncome)}
              </p>
              <span className="text-label-sm text-light-secondary mt-1 block">Iuran &amp; donasi bulan ini</span>
            </article>

            <article className="bg-surface-white rounded-lg p-5 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-0.5 transition-all duration-state-change animate__animated animate__fadeInUp anim-delay-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-label-sm text-light-on-surface-variant uppercase tracking-wide">
                  Pengeluaran {summary.periodLabel}
                </span>
                <Icon name="arrow-down-right" className="w-5 h-5 text-light-on-surface-variant" />
              </div>
              <p className="font-headline text-headline-md text-warm-charcoal tabular-nums">
                {formatRupiah(summary.monthExpense)}
              </p>
              <span className="text-label-sm text-light-on-surface-variant mt-1 block">Kebersihan, keamanan, perbaikan</span>
            </article>

            <article className="bg-surface-white rounded-lg p-5 border border-light-outline-variant soft-card-shadow soft-card-shadow-hover hover:-translate-y-0.5 transition-all duration-state-change animate__animated animate__fadeInUp anim-delay-300">
              <div className="flex items-center justify-between mb-2">
                <span className="text-label-sm text-light-on-surface-variant uppercase tracking-wide">Kepatuhan Iuran</span>
                <Icon name="users" className="w-5 h-5 text-light-primary" />
              </div>
              <p className="font-headline text-headline-md text-warm-charcoal tabular-nums">
                {summary.paidCount} / {summary.totalResidents} Lunas
              </p>
              <div className="w-full h-2 rounded-full bg-light-surface-variant mt-2 overflow-hidden">
                <div
                  className="h-full bg-modern-teal rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${summary.compliancePercent || 0}%` }}
                />
              </div>
              {summary.totalArrears > 0 && (
                <span className="text-label-sm text-unpaid-text mt-1.5 block tabular-nums">
                  Total Tunggakan: {formatRupiah(summary.totalArrears)}
                </span>
              )}
            </article>
          </section>

          {/* TAB: RINGKASAN */}
          {activeTab === 'ringkasan' && (
            <div key="tab-ringkasan" className="space-y-6 animate__animated animate__fadeIn anim-fast">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-surface-white rounded-xl p-6 border border-light-outline-variant soft-card-shadow">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div>
                      <h2 className="font-headline text-title-lg text-warm-charcoal">Arus Kas Bulanan</h2>
                      <p className="text-body-md text-light-on-surface-variant">Pemasukan vs Pengeluaran per bulan</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenExport}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal text-label-sm border border-light-outline-variant hover:bg-soft-lime-cream"
                    >
                      <Icon name="download" className="w-4 h-4" />
                      <span>Export CSV</span>
                    </button>
                  </div>

                  <div className="w-full h-64">
                    {summary.monthlySeries && summary.monthlySeries.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={summary.monthlySeries} margin={{ top: 10, right: 12, left: 4, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#D5E2E0" vertical={false} />
                          <XAxis dataKey="bulan" tick={{ fill: '#594F4F', fontSize: 12 }} axisLine={{ stroke: '#D5E2E0' }} />
                          <YAxis
                            tick={{ fill: '#53787E', fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `Rp ${(v / 1000).toLocaleString('id-ID')}rb`}
                          />
                          <Tooltip
                            formatter={(val) => formatRupiah(val)}
                            contentStyle={{
                              borderRadius: '14px',
                              border: '1px solid #D5E2E0',
                              backgroundColor: '#FFFFFF',
                              color: '#594F4F',
                            }}
                          />
                          <Bar dataKey="Pemasukan" fill="#45ADA8" radius={[8, 8, 0, 0]} maxBarSize={44} />
                          <Bar dataKey="Pengeluaran" fill="#547980" radius={[8, 8, 0, 0]} maxBarSize={44} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center rounded-md bg-light-surface-variant text-body-md text-light-on-surface-variant">
                        Belum ada transaksi tercatat untuk grafik arus kas.
                      </div>
                    )}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-surface-white rounded-xl p-6 border border-light-outline-variant soft-card-shadow flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div>
                        <h2 className="font-headline text-title-lg text-warm-charcoal">Menunggu Pembayaran</h2>
                        <p className="text-body-md text-light-on-surface-variant text-balance">
                          Warga yang belum melunasi iuran {summary.periodLabel}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-unpaid-bg text-unpaid-text text-label-sm border border-light-error-container tabular-nums">
                        {unpaidResidents.length} Rumah
                      </span>
                    </div>

                    <div className="space-y-3">
                      {summary.totalResidents === 0 ? (
                        <div className="p-4 rounded-md bg-light-surface-variant text-light-on-surface-variant text-body-md">
                          Belum ada warga terdaftar. Tambahkan warga komplek Anda di tab Data Warga.
                        </div>
                      ) : unpaidResidents.length === 0 ? (
                        <div className="p-4 rounded-md bg-mint-tint text-light-secondary text-body-md">
                          Semua rumah ({summary.totalResidents}/{summary.totalResidents}) sudah melunasi iuran bulan ini!
                        </div>
                      ) : (
                        unpaidResidents.map((res) => (
                          <div
                            key={res.id}
                            className="p-3.5 rounded-md bg-light-surface-variant border border-light-outline-variant flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="text-label-sm text-light-primary block">
                                {res.houseNo} • {formatRupiah(res.amount)}/bln
                              </span>
                              <span className="font-semibold text-body-md text-warm-charcoal block truncate">{res.name}</span>
                              {res.arrearsMonths > 0 && (
                                <span className="text-label-sm text-unpaid-text tabular-nums block">
                                  Tunggakan: {res.arrearsMonths} bln ({formatRupiah(res.arrearsAmount)})
                                </span>
                              )}
                              {res.obstacleReport ? (
                                <span className="text-label-sm text-warm-charcoal block truncate" title={res.obstacleReport.text}>
                                  Kendala: {res.obstacleReport.reason}
                                </span>
                              ) : (
                                <span className="text-label-sm text-light-on-surface-variant block">
                                  Belum ada laporan kendala
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleResidentPaid(res)}
                              className="shrink-0 px-3 py-1.5 rounded-DEFAULT bg-fresh-mint text-light-on-secondary-container text-label-sm hover:bg-modern-teal hover:text-light-on-primary-container transition-colors"
                            >
                              Tandai Lunas
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('warga')}
                    className="mt-4 w-full py-2.5 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal text-label-lg border border-light-outline-variant hover:bg-soft-lime-cream transition-colors"
                  >
                    Lihat Semua {summary.totalResidents} Rumah
                  </button>
                </section>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-5 bg-surface-white rounded-xl p-6 border border-light-outline-variant soft-card-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-headline text-title-lg text-warm-charcoal">Pesan Warga Terbaru</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pesan')}
                      className="text-label-sm text-light-primary hover:underline"
                    >
                      Semua Pesan
                    </button>
                  </div>
                  <div className="space-y-3">
                    {messages.length === 0 ? (
                      <div className="p-4 rounded-md bg-light-surface-variant text-light-on-surface-variant text-body-md">
                        Belum ada pesan masuk dari warga.
                      </div>
                    ) : (
                      messages.slice(0, 3).map((m) => (
                        <div key={m.id} className="p-3.5 rounded-md bg-light-surface-variant border border-light-outline-variant space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-label-lg text-warm-charcoal">{m.sender} ({m.house})</span>
                            <div className="flex items-center gap-1.5">
                              {m.category === 'kendala_pembayaran' && (
                                <span className="px-2 py-0.5 rounded-full bg-unpaid-bg text-unpaid-text text-label-sm border border-light-error-container">
                                  Kendala Kas
                                </span>
                              )}
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-label-sm ${
                                  m.resolved
                                    ? 'bg-fresh-mint text-light-on-secondary-container'
                                    : 'bg-soft-lime-cream text-warm-charcoal'
                                }`}
                              >
                                {m.resolved ? 'Selesai' : 'Baru'}
                              </span>
                            </div>
                          </div>
                          <p className="text-body-md text-light-on-surface-variant">{m.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="lg:col-span-7 bg-surface-white rounded-xl p-6 border border-light-outline-variant soft-card-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-headline text-title-lg text-warm-charcoal">5 Transaksi Terakhir</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('transaksi')}
                      className="text-label-sm text-light-primary hover:underline"
                    >
                      Kelola Semua
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="border-b border-light-outline-variant">
                        <tr>
                          <th className="py-2.5 px-3 text-label-sm text-light-on-surface-variant">Tanggal</th>
                          <th className="py-2.5 px-3 text-label-sm text-light-on-surface-variant">Keterangan</th>
                          <th className="py-2.5 px-3 text-label-sm text-light-on-surface-variant text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {transactions.length === 0 ? (
                          <tr>
                            <td colSpan="3" className="py-6 px-3 text-center text-body-md text-light-on-surface-variant">
                              Belum ada transaksi kas tercatat.
                            </td>
                          </tr>
                        ) : (
                          transactions.slice(0, 5).map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-3 px-3 text-body-md text-light-on-surface-variant whitespace-nowrap tabular-nums">
                                {formatDateID(tx.date)}
                              </td>
                              <td className="py-3 px-3 text-body-md font-medium text-warm-charcoal">{tx.description}</td>
                              <td
                                className={`py-3 px-3 text-body-md font-bold text-right whitespace-nowrap tabular-nums ${
                                  tx.type === 'Pemasukan' ? 'text-light-primary' : 'text-warm-charcoal'
                                }`}
                              >
                                {tx.type === 'Pemasukan' ? '+ ' : '- '}
                                {formatRupiah(tx.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB: TRANSAKSI KAS */}
          {activeTab === 'transaksi' && (
            <section key="tab-transaksi" className="bg-surface-white rounded-xl border border-light-outline-variant soft-card-shadow overflow-hidden animate__animated animate__fadeIn anim-fast">
              <div className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="inline-flex rounded-DEFAULT bg-light-surface-variant p-1 border border-light-outline-variant">
                  {['Semua', 'Pemasukan', 'Pengeluaran'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilterType(tab)}
                      className={`px-4 py-1.5 rounded-sm text-label-sm transition-colors ${
                        filterType === tab
                          ? 'bg-modern-teal text-light-on-primary-container font-bold'
                          : 'text-warm-charcoal hover:bg-surface-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleOpenExport}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-DEFAULT bg-light-primary text-light-on-primary text-label-lg hover:bg-deep-slate-teal transition-colors"
                >
                  <Icon name="download" className="w-4 h-4" />
                  <span>Export CSV Laporan</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-variant border-b border-light-outline-variant">
                    <tr>
                      <th className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase">Tanggal</th>
                      <th className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase">Keterangan / Warga</th>
                      <th className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase">Kategori</th>
                      <th className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase text-right">Nominal</th>
                      <th className="py-3.5 px-4 text-label-sm text-light-on-surface-variant uppercase text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {transactions.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="py-10 px-4 text-center text-body-md text-light-on-surface-variant">
                          Tidak ada transaksi yang sesuai filter.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-lime-tint transition-colors">
                          <td className="py-3.5 px-4 text-body-md text-light-on-surface-variant whitespace-nowrap tabular-nums">
                            {formatDateID(tx.date)}
                          </td>
                          <td className="py-3.5 px-4 text-body-md font-semibold text-warm-charcoal">{tx.description}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-3 py-1 rounded-full text-label-sm ${
                                tx.type === 'Pemasukan'
                                  ? 'bg-mint-tint text-light-secondary'
                                  : 'bg-light-surface-variant text-light-on-surface-variant'
                              }`}
                            >
                              {tx.category}
                            </span>
                          </td>
                          <td
                            className={`py-3.5 px-4 text-body-md font-bold text-right whitespace-nowrap tabular-nums ${
                              tx.type === 'Pemasukan' ? 'text-light-primary' : 'text-warm-charcoal'
                            }`}
                          >
                            {tx.type === 'Pemasukan' ? '+ ' : '- '}
                            {formatRupiah(tx.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteTx(tx.id)}
                              aria-label={`Hapus ${tx.description}`}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-unpaid-bg text-unpaid-text hover:bg-light-error-container"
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
            </section>
          )}

          {/* TAB: DATA WARGA */}
          {activeTab === 'warga' && (
            <section key="tab-warga" className="space-y-6 animate__animated animate__fadeIn anim-fast">
              {/* Form Tambah Warga Komplek */}
              <form
                onSubmit={handleAddResident}
                className="bg-surface-white rounded-xl p-5 border border-light-outline-variant soft-card-shadow grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="res-house" className="block text-label-sm text-warm-charcoal mb-1">
                    Nomor Rumah
                  </label>
                  <input
                    id="res-house"
                    type="text"
                    required
                    placeholder="Contoh: No. 01 / Blok A1"
                    value={newHouseNo}
                    onChange={(e) => setNewHouseNo(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
                <div>
                  <label htmlFor="res-name" className="block text-label-sm text-warm-charcoal mb-1">
                    Nama Warga
                  </label>
                  <input
                    id="res-name"
                    type="text"
                    required
                    placeholder="Nama Kepala Keluarga"
                    value={newResName}
                    onChange={(e) => setNewResName(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
                <div>
                  <label htmlFor="res-dues" className="block text-label-sm text-warm-charcoal mb-1">
                    Iuran Bulanan (Rp)
                  </label>
                  <input
                    id="res-dues"
                    type="number"
                    min="1000"
                    step="1000"
                    required
                    value={newMonthlyDues}
                    onChange={(e) => setNewMonthlyDues(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md tabular-nums focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
                <div>
                  <label htmlFor="res-start" className="block text-label-sm text-warm-charcoal mb-1">
                    Mulai Bulan
                  </label>
                  <input
                    id="res-start"
                    type="month"
                    value={newStartPeriod}
                    onChange={(e) => setNewStartPeriod(e.target.value)}
                    className="w-full rounded-DEFAULT border-light-outline-variant bg-light-surface-variant text-warm-charcoal text-body-md focus:border-modern-teal focus:ring-modern-teal"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingResident}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-DEFAULT bg-modern-teal text-light-on-primary-container text-label-lg hover:bg-light-primary hover:text-light-on-primary transition-colors disabled:opacity-60"
                >
                  <Icon name="plus-circle" className="w-4 h-4" />
                  <span>{addingResident ? 'Menambah...' : 'Tambah Warga'}</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-DEFAULT bg-surface-white p-1 border border-light-outline-variant">
                  {['Semua', 'Lunas', 'Belum Bayar'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setResidentFilter(f)}
                      className={`px-4 py-1.5 rounded-sm text-label-sm transition-colors ${
                        residentFilter === f
                          ? 'bg-modern-teal text-light-on-primary-container font-bold'
                          : 'text-warm-charcoal hover:bg-light-surface-variant'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <span className="text-body-md text-light-on-surface-variant">
                  Standar iuran: <strong>Rp 300.000/bulan</strong> • Klik status Lunas / Belum Bayar ({summary.periodLabel}).
                </span>
              </div>

              {residents.length === 0 ? (
                <div className="bg-surface-white rounded-xl p-8 border border-light-outline-variant text-center text-body-md text-light-on-surface-variant">
                  Belum ada data warga. Gunakan formulir di atas untuk menambahkan warga komplek Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {residents.map((res) => (
                    <div
                      key={res.id}
                      className="bg-surface-white rounded-md p-4 border border-light-outline-variant hover:bg-lime-tint transition-colors shadow-sm flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleResidentPaid(res)}
                          className="text-left min-w-0 flex-1 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <span className="text-label-sm text-light-primary block">Rumah {res.houseNo}</span>
                            <span className="font-headline text-title-md text-warm-charcoal block truncate">{res.name}</span>
                            <span className="text-body-md text-light-on-surface-variant tabular-nums block">
                              {formatRupiah(res.amount)} / bln
                            </span>
                            {res.arrearsMonths > 0 && (
                              <span className="text-label-sm text-unpaid-text tabular-nums block mt-0.5">
                                Tunggakan: {res.arrearsMonths} bln ({formatRupiah(res.arrearsAmount)})
                              </span>
                            )}
                          </div>
                          {res.paid ? (
                            <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-fresh-mint text-light-on-secondary-container text-label-sm">
                              <Icon name="check-circle" className="w-3.5 h-3.5" />
                              <span>Lunas</span>
                            </span>
                          ) : (
                            <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-unpaid-bg text-unpaid-text text-label-sm border border-light-error-container">
                              <Icon name="clock" className="w-3.5 h-3.5" />
                              <span>Belum Bayar</span>
                            </span>
                          )}
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-light-outline-variant/70 flex items-center justify-between gap-2">
                        <div className="min-w-0 text-label-sm">
                          {!res.paid ? (
                            res.obstacleReport ? (
                              <span className="text-unpaid-text block truncate" title={res.obstacleReport.text}>
                                Kendala: {res.obstacleReport.reason}
                              </span>
                            ) : (
                              <span className="text-light-on-surface-variant block">Belum ada kendala tercatat</span>
                            )
                          ) : (
                            <span className="text-light-secondary block">Pembayaran bulan ini beres</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingResident(res)}
                            className="px-2.5 py-1 rounded-DEFAULT bg-light-surface-variant text-warm-charcoal border border-light-outline-variant text-label-sm hover:bg-soft-lime-cream transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteResident(res)}
                            aria-label={`Hapus warga ${res.houseNo}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-DEFAULT bg-unpaid-bg text-unpaid-text hover:bg-light-error-container transition-colors"
                          >
                            <Icon name="trash-2" className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB: PESAN WARGA */}
          {activeTab === 'pesan' && (
            <section key="tab-pesan" className="space-y-4 animate__animated animate__fadeIn anim-fast">
              {messages.length === 0 ? (
                <div className="bg-surface-white rounded-lg p-8 border border-light-outline-variant text-center text-body-md text-light-on-surface-variant">
                  Belum ada pesan masuk dari warga.
                </div>
              ) : (
                messages.map((m) => (
                  <article
                    key={m.id}
                    className="bg-surface-white rounded-lg p-5 border border-light-outline-variant soft-card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-headline text-title-md text-warm-charcoal">{m.sender}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-soft-lime-cream text-warm-charcoal text-label-sm">
                          Rumah {m.house}
                        </span>
                        {m.category === 'kendala_pembayaran' && (
                          <span className="px-2.5 py-0.5 rounded-full bg-unpaid-bg text-unpaid-text border border-light-error-container text-label-sm">
                            Kendala Pembayaran{m.period ? ` • ${m.period}` : ''}
                          </span>
                        )}
                        <span className="text-label-sm text-light-on-surface-variant tabular-nums">
                          {formatDateID(m.date)}
                        </span>
                      </div>
                      {m.reason && (
                        <p className="text-label-sm text-unpaid-text">Alasan: {m.reason}</p>
                      )}
                      <p className="text-body-md text-warm-charcoal">{m.text}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleMessageResolved(m)}
                      className={`shrink-0 px-4 py-2 rounded-DEFAULT text-label-sm transition-colors ${
                        m.resolved
                          ? 'bg-fresh-mint text-light-on-secondary-container'
                          : 'bg-modern-teal text-light-on-primary-container hover:bg-light-primary hover:text-light-on-primary'
                      }`}
                    >
                      {m.resolved ? 'Sudah Selesai' : 'Tandai Selesai'}
                    </button>
                  </article>
                ))
              )}
            </section>
          )}
        </main>
      </div>

      <AddTransactionModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSubmit={handleAddTx}
        submitting={submittingTx}
      />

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

      <EditResidentModal
        isOpen={Boolean(editingResident)}
        onClose={() => setEditingResident(null)}
        resident={editingResident}
        onSubmit={handleUpdateResident}
        onError={(msg) => showToast(msg, 'error')}
      />

      <Toast toast={toast} />
    </div>
  );
}
