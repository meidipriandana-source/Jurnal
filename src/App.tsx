/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Upload, 
  Database,
  Sparkles,
  Info,
  FileSpreadsheet,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Calculator,
  Download,
  Keyboard
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade } from './types';
import { getMockTrades, calculateStats } from './utils';
import StatsGrid from './components/StatsGrid';
import ChartsDashboard from './components/ChartsDashboard';
import MonthlyPnLChart from './components/MonthlyPnLChart';
import EquityCurve from './components/EquityCurve';
import ExcelUpload from './components/ExcelUpload';
import TradeForm from './components/TradeForm';
import TradeTable from './components/TradeTable';
import TradingCalendar from './components/TradingCalendar';
import PositionSizeCalculator from './components/PositionSizeCalculator';
import CapitalProtector from './components/CapitalProtector';
import GoalRoadmap from './components/GoalRoadmap';
import SmartTradeReview from './components/SmartTradeReview';
import EconomicCalendar from './components/EconomicCalendar';

export default function App() {
  // Try loading trades from local storage, if empty use premium mock trades for instant preview interactive feel!
  const [trades, setTrades] = useState<Trade[]>(() => {
    const saved = localStorage.getItem('jurnal_trading_trades');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse trades from localStorage', e);
      }
    }
    return getMockTrades();
  });

  // User preference state
  const [currency, setCurrency] = useState<'IDR' | 'USD'>(() => {
    const saved = localStorage.getItem('jurnal_trading_currency');
    return (saved === 'IDR' || saved === 'USD') ? saved : 'USD';
  });

  // Theme state: dark (default) or light
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('jurnal_trading_theme');
    return (saved === 'dark' || saved === 'light') ? saved : 'dark';
  });

  // Apply theme to HTML root element
  useEffect(() => {
    localStorage.setItem('jurnal_trading_theme', theme);
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
    } else {
      root.classList.remove('light');
    }
  }, [theme]);

  const [dailyTarget, setDailyTarget] = useState<number>(() => {
    const saved = localStorage.getItem('jurnal_trading_daily_target');
    if (saved) {
      return parseFloat(saved);
    }
    const savedCurrency = localStorage.getItem('jurnal_trading_currency') || 'USD';
    return savedCurrency === 'IDR' ? 1500000 : 100;
  });

  // UI state managers
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [tradeToEdit, setTradeToEdit] = useState<Trade | null>(null);
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'danger' } | null>(null);

  // Focus mode: hide dashboard elements (stats, curves, charts, calendar)
  const [hideDashboard, setHideDashboard] = useState<boolean>(() => {
    const saved = localStorage.getItem('jurnal_trading_hide_dashboard');
    return saved === 'true';
  });

  useEffect(() => {
    localStorage.setItem('jurnal_trading_hide_dashboard', String(hideDashboard));
  }, [hideDashboard]);

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem('jurnal_trading_trades', JSON.stringify(trades));
  }, [trades]);

  useEffect(() => {
    localStorage.setItem('jurnal_trading_currency', currency);
  }, [currency]);

  useEffect(() => {
    localStorage.setItem('jurnal_trading_daily_target', dailyTarget.toString());
  }, [dailyTarget]);

  // Toast auto-dismiss helper
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Calculate today's closed trades total P&L
  const todayStr = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const todayPnL = useMemo(() => {
    return trades
      .filter((t) => t.date === todayStr && t.status !== 'OPEN')
      .reduce((sum, t) => sum + t.pnl, 0);
  }, [trades, todayStr]);

  // Track whether target achieved toast has been shown
  const [hasShownTargetToast, setHasShownTargetToast] = useState<boolean>(() => {
    const saved = localStorage.getItem(`target_toast_shown_${todayStr}`);
    return saved === 'true';
  });

  useEffect(() => {
    if (dailyTarget > 0 && todayPnL >= dailyTarget) {
      if (!hasShownTargetToast) {
        const formattedTarget = dailyTarget.toLocaleString(undefined, {
          minimumFractionDigits: currency === 'USD' ? 2 : 0,
          maximumFractionDigits: currency === 'USD' ? 2 : 0,
        });
        showToast(`Target profit harian Anda sebesar ${currency === 'USD' ? '$' : 'Rp '}${formattedTarget} telah tercapai hari ini! Luar biasa! 🎉🎯`, 'success');
        setHasShownTargetToast(true);
        localStorage.setItem(`target_toast_shown_${todayStr}`, 'true');
      }
    } else {
      if (hasShownTargetToast && (dailyTarget === 0 || todayPnL < dailyTarget)) {
        setHasShownTargetToast(false);
        localStorage.removeItem(`target_toast_shown_${todayStr}`);
      }
    }
  }, [todayPnL, dailyTarget, hasShownTargetToast, todayStr, currency]);

  // Calculate high-level stats memoized
  const stats = useMemo(() => calculateStats(trades), [trades]);

  // Form actions
  const handleSaveTrade = (savedTrade: Trade) => {
    if (tradeToEdit) {
      // Edit existing
      setTrades(prev => prev.map(t => t.id === savedTrade.id ? savedTrade : t));
      showToast('Transaksi berhasil diperbarui.', 'success');
    } else {
      // Create new
      setTrades(prev => [savedTrade, ...prev]);
      showToast('Transaksi baru berhasil ditambahkan.', 'success');
    }
    setIsFormOpen(false);
    setTradeToEdit(null);
  };

  const handleSaveInline = (savedTrade: Trade) => {
    setTrades(prev => prev.map(t => t.id === savedTrade.id ? savedTrade : t));
    showToast('Transaksi berhasil diperbarui langsung di baris.', 'success');
  };

  const handleDeleteTrade = (id: string) => {
    setTrades(prev => prev.filter(t => t.id !== id));
    showToast('Transaksi telah dihapus.', 'info');
  };

  const handleDeleteMultiple = (ids: string[]) => {
    setTrades(prev => prev.filter(t => !ids.includes(t.id)));
    showToast(`${ids.length} transaksi berhasil dihapus sekaligus.`, 'info');
  };

  const handleClearAll = () => {
    setTrades([]);
    showToast('Seluruh data transaksi di jurnal telah dibersihkan.', 'info');
  };

  const handleExcelDataUploaded = (newTrades: Trade[], mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      setTrades(newTrades);
      showToast(`Berhasil mengimpor ${newTrades.length} transaksi baru menggantikan data lama.`, 'success');
    } else {
      setTrades(prev => [...newTrades, ...prev]);
      showToast(`Berhasil menggabungkan ${newTrades.length} transaksi baru ke dalam jurnal.`, 'success');
    }
    setIsExcelOpen(false);
  };

  const handleEditClick = (trade: Trade) => {
    setTradeToEdit(trade);
    setIsFormOpen(true);
  };

  const handleAddNewClick = () => {
    setTradeToEdit(null);
    setIsFormOpen(true);
  };

  const showToast = (message: string, type: 'success' | 'info' | 'danger') => {
    setToast({ message, type });
  };

  const loadMockDataFresh = () => {
    if (confirm('Muat ulang data contoh trading profesional untuk simulasi analitik? Data Anda saat ini akan ditimpa.')) {
      setTrades(getMockTrades());
      showToast('Data simulasi berhasil dimuat ulang.', 'success');
    }
  };

  // Global Hotkeys Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid triggering shortcuts when typing in inputs or textareas
      const activeElement = document.activeElement;
      if (
        activeElement &&
        (activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.getAttribute('contenteditable') === 'true'
        )
      ) {
        return;
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const isMetaOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (isMetaOrCtrl && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        setTradeToEdit(null);
        setIsFormOpen(true);
        showToast('Hotkey: Membuka formulir transaksi baru ⌨️', 'info');
      }

      if (isMetaOrCtrl && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        setIsCalculatorOpen(true);
        showToast('Hotkey: Membuka Kalkulator Lot posisi ⌨️', 'info');
      }

      if (e.key === 'Escape') {
        if (isFormOpen) {
          setIsFormOpen(false);
          setTradeToEdit(null);
        }
        if (isCalculatorOpen) {
          setIsCalculatorOpen(false);
        }
        if (isExcelOpen) {
          setIsExcelOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFormOpen, isCalculatorOpen, isExcelOpen]);

  const handleExportCSV = () => {
    if (trades.length === 0) {
      showToast('Tidak ada data transaksi untuk diekspor.', 'danger');
      return;
    }

    // Header row
    const headers = [
      'ID',
      'Tanggal',
      'Jam Entri',
      'Simbol/Pair',
      'Tipe',
      'Harga Masuk',
      'Harga Keluar',
      'Ukuran Posisi',
      'Status',
      'P&L',
      'ROI (%)',
      'Strategi',
      'Catatan',
      'Tags'
    ];

    const rows = trades.map(t => [
      t.id,
      t.date,
      t.time || '',
      t.symbol,
      t.type,
      t.entryPrice,
      t.exitPrice || '',
      t.positionSize || '',
      t.status,
      t.pnl,
      t.roi,
      t.strategy || '',
      t.notes ? t.notes.replace(/\r?\n/g, ' ').replace(/"/g, '""') : '',
      t.tags ? t.tags.join('; ') : ''
    ]);

    // Convert to CSV format with semicolon-delimited or comma-delimited based on standard CSV guidelines
    const csvContent = [
      headers.join(','),
      ...rows.map(row => 
        row.map(val => {
          const text = String(val);
          // If there's a comma, newline, or double quote, wrap in double quotes
          if (text.includes(',') || text.includes('\n') || text.includes('"')) {
            return `"${text.replace(/"/g, '""')}"`;
          }
          return text;
        }).join(',')
      )
    ].join('\n');

    try {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `jurnal_trading_ekspor_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast(`Berhasil mengekspor ${trades.length} transaksi ke file CSV!`, 'success');
    } catch (e) {
      console.error(e);
      showToast('Gagal mengekspor data ke CSV.', 'danger');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased pb-16 selection:bg-indigo-500/30 selection:text-indigo-200">
      
      {/* Toast Alert Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-2xl border text-xs font-semibold flex items-center gap-2.5 max-w-sm ${
              toast.type === 'success' 
                ? 'bg-emerald-600/95 text-white border-emerald-500 shadow-emerald-500/10' 
                : toast.type === 'danger'
                  ? 'bg-rose-600/95 text-white border-rose-500 shadow-rose-500/10'
                  : 'bg-slate-900/95 text-white border-slate-800 shadow-slate-900/10'
            }`}
          >
            {toast.type === 'success' && <Sparkles size={16} className="animate-bounce shrink-0" />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 bg-slate-950/70 backdrop-blur-md border-b border-slate-900/80 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600/10 text-indigo-400 rounded-xl border border-indigo-500/20 shadow-lg shadow-indigo-500/5">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <span className="font-bold font-display text-slate-100 text-sm tracking-tight sm:text-base">Jurnal Trading</span>
              <span className="text-[10px] font-semibold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md ml-2.5 hidden sm:inline">PRO EDITION</span>
            </div>
          </div>

          {/* Right Header Options */}
          <div className="flex items-center gap-3">
            {/* Position Size Calculator Shortcut */}
            <button
              onClick={() => setIsCalculatorOpen(true)}
              className="p-2 sm:p-2.5 rounded-xl bg-slate-900/80 text-slate-400 hover:text-indigo-400 border border-slate-800/60 hover:border-indigo-500/30 transition-all cursor-pointer shadow-xs inline-flex items-center justify-center gap-1.5 text-xs font-bold"
              title="Kalkulator Ukuran Posisi"
              id="header-calculator-trigger-btn"
            >
              <Calculator size={14} className="text-indigo-400" />
              <span className="hidden lg:inline">Kalkulator</span>
            </button>

            {/* Toggle Focus Mode */}
            <button
              onClick={() => {
                setHideDashboard(!hideDashboard);
                showToast(
                  hideDashboard 
                    ? 'Dashboard & grafik analisis telah ditampilkan kembali.' 
                    : 'Mode Fokus aktif! Grafik disembunyikan untuk fokus review tabel transaksi.', 
                  'info'
                );
              }}
              className={`p-2 sm:p-2.5 rounded-xl border transition-all cursor-pointer shadow-xs inline-flex items-center justify-center gap-1.5 text-xs font-bold ${
                hideDashboard
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/10'
                  : 'bg-slate-900/80 text-slate-400 hover:text-indigo-400 border-slate-800/60 hover:border-indigo-500/30'
              }`}
              title={hideDashboard ? 'Tampilkan Dashboard' : 'Mode Fokus (Sembunyikan Grafik)'}
            >
              {hideDashboard ? <Eye size={14} /> : <EyeOff size={14} />}
              <span className="hidden md:inline">
                {hideDashboard ? 'Tampilkan Dashboard' : 'Mode Fokus'}
              </span>
            </button>

            {/* Theme Selector Toggle */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 sm:p-2.5 rounded-xl bg-slate-900/80 text-slate-400 hover:text-indigo-400 border border-slate-800/60 hover:border-indigo-500/30 transition-all cursor-pointer shadow-xs inline-flex items-center justify-center"
              title={theme === 'dark' ? 'Aktifkan Tema Terang' : 'Aktifkan Tema Gelap'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            {/* Currency Selector Toggle */}
            <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800/60">
              <button
                onClick={() => setCurrency('USD')}
                className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  currency === 'USD' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                USD
              </button>
              <button
                onClick={() => setCurrency('IDR')}
                className={`px-3 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  currency === 'IDR' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                IDR
              </button>
            </div>

            {/* Offline status badge */}
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 bg-slate-900/50 px-3 py-1.5 rounded-xl border border-slate-800/80">
              <Database size={11} className="text-emerald-400 animate-pulse" />
              <span className="hidden sm:inline font-bold uppercase tracking-wider text-[9px] text-slate-300">Local DB Active</span>
            </div>

            {/* Global Hotkey Badge */}
            <div className="hidden md:flex items-center gap-1.5 text-[10px] text-slate-400 bg-slate-900/50 px-3 py-1.5 rounded-xl border border-slate-800/80 cursor-help" title="Ctrl+N: Tambah Transaksi | Ctrl+S: Kalkulator Lot | Esc: Tutup Modul">
              <Keyboard size={11} className="text-indigo-400" />
              <span className="font-bold uppercase tracking-wider text-[9px] text-slate-300">Hotkeys Aktif</span>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* WELCOME HERO SECTION */}
        <div className="relative bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/80 rounded-3xl p-6 sm:p-8 text-white shadow-2xl mb-8 border border-slate-800/50 overflow-hidden">
          {/* Ambient vector glow circles */}
          <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl -z-10 pointer-events-none" />
          <div className="absolute left-1/4 bottom-0 w-72 h-72 bg-emerald-500/5 rounded-full blur-3xl -z-10 pointer-events-none" />

          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold tracking-wider uppercase mb-3.5 text-indigo-300">
                <Sparkles size={11} />
                Analitik Portofolio Cerdas
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-display text-slate-100">Disiplin Trading Dimulai dari Sini</h2>
              <p className="text-slate-400 text-xs sm:text-sm mt-2 leading-relaxed">
                Catat setiap transaksi, hitung win rate otomatis, pantau efektivitas strategi, dan unggah laporan spreadsheet Excel Anda dalam hitungan detik untuk analisis data performa yang maksimal.
              </p>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap gap-3 shrink-0 w-full lg:w-auto">
              <button
                onClick={() => setIsCalculatorOpen(true)}
                className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800/80 rounded-xl text-xs font-bold transition-all cursor-pointer"
                id="hero-calculator-trigger-btn"
                title="Tekan Ctrl+S untuk membuka instan"
              >
                <Calculator size={14} className="text-indigo-400" />
                <span>Kalkulator Lot</span>
                <span className="hidden md:inline-flex items-center justify-center px-1.5 py-0.5 ml-1 text-[9px] bg-slate-800 text-slate-400 rounded border border-slate-700 font-mono font-medium">Ctrl+S</span>
              </button>

              <button
                onClick={handleAddNewClick}
                className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-100 cursor-pointer"
                title="Tekan Ctrl+N untuk membuka instan"
              >
                <Plus size={16} />
                <span>Tambah Transaksi</span>
                <span className="hidden md:inline-flex items-center justify-center px-1.5 py-0.5 ml-1 text-[9px] bg-indigo-700 text-indigo-200 rounded border border-indigo-500 font-mono font-medium">Ctrl+N</span>
              </button>
              
              <button
                onClick={() => setIsExcelOpen(!isExcelOpen)}
                className={`flex-1 lg:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  isExcelOpen 
                    ? 'bg-slate-200 text-slate-900 border-slate-200 hover:bg-slate-100' 
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800/80'
                }`}
              >
                <Upload size={14} />
                {isExcelOpen ? 'Tutup Excel' : 'Impor dari Excel'}
              </button>

              <button
                onClick={handleExportCSV}
                className="flex-1 lg:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-indigo-900/40 hover:bg-indigo-900/70 text-indigo-200 border border-indigo-800/60 rounded-xl text-xs font-bold transition-all cursor-pointer"
                title="Ekspor seluruh data transaksi ke file CSV"
                id="export-csv-btn"
              >
                <Download size={14} className="text-indigo-400" />
                Ekspor CSV
              </button>
            </div>
          </div>
        </div>

        {/* DYNAMIC COLLAPSIBLE EXCEL UPLOAD PANEL */}
        {isExcelOpen && (
          <div className="transition-all duration-300 animate-slide-up">
            <ExcelUpload onDataUploaded={handleExcelDataUploaded} />
          </div>
        )}

        {/* DASHBOARD ELEMENTS (Hidable for Focus Mode) */}
        <AnimatePresence initial={false}>
          {!hideDashboard && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {/* HIGH-LEVEL STATISTICS CARDS */}
              <StatsGrid 
                stats={stats} 
                currency={currency} 
                trades={trades}
                dailyTarget={dailyTarget}
                onDailyTargetChange={setDailyTarget}
              />

              {/* CAPITAL PROTECTOR & RISK MANAGER SECTION */}
              <CapitalProtector trades={trades} currency={currency} />

              {/* SMART TRADE REVIEW & ADVISORY COACH */}
              <SmartTradeReview trades={trades} currency={currency} />

              {/* ECONOMIC CALENDAR (REAL-TIME VOLATILITY SCHEDULES) */}
              <EconomicCalendar />

              {/* EQUITY CURVE TRACKER SECTION */}
              <EquityCurve trades={trades} currency={currency} />

              {/* GOAL ROADMAP & PROJECTIONS SECTION */}
              <GoalRoadmap trades={trades} currency={currency} />

              {/* ANALYTIC CHARTS SECTION */}
              <ChartsDashboard trades={trades} currency={currency} />

              {/* LONG-TERM MONTHLY TRENDS SECTION */}
              <MonthlyPnLChart trades={trades} currency={currency} />

              {/* TRADING CALENDAR & DAILY PSYCHOLOGICAL JOURNAL */}
              <TradingCalendar trades={trades} currency={currency} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* TRANSACTIONS TABLE LOG SECTION */}
        <TradeTable 
          trades={trades} 
          currency={currency} 
          onEdit={handleEditClick} 
          onDelete={handleDeleteTrade} 
          onDeleteMultiple={handleDeleteMultiple}
          onClearAll={handleClearAll} 
          onSaveInline={handleSaveInline}
        />

        {/* DEMO / RESET COMPONENT BAR */}
        <div className="mt-8 flex flex-col sm:flex-row justify-between items-center bg-slate-900/30 border border-slate-800/80 rounded-2xl p-5 text-xs text-slate-400 gap-3">
          <div className="flex items-center gap-2.5">
            <Info size={14} className="text-indigo-400 shrink-0" />
            <span>Melihat data simulasi? Anda bisa memulihkan atau mereset data jurnal ini ke data demo profesional bawaan kami kapan saja.</span>
          </div>
          <button
            onClick={loadMockDataFresh}
            className="text-indigo-400 hover:text-indigo-300 font-bold transition-all shrink-0 cursor-pointer hover:underline"
          >
            Muat Ulang Data Contoh
          </button>
        </div>

      </main>

      {/* MANUALLY ADD / EDIT TRADE MODAL */}
      {isFormOpen && (
        <TradeForm 
          tradeToEdit={tradeToEdit} 
          trades={trades}
          currency={currency}
          onSave={handleSaveTrade} 
          onClose={() => setIsFormOpen(false)} 
        />
      )}

      {/* POSITION SIZE SIDEBAR CALCULATOR */}
      <PositionSizeCalculator 
        isOpen={isCalculatorOpen} 
        onClose={() => setIsCalculatorOpen(false)} 
        currency={currency} 
      />

      {/* FOOTER */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-8 border-t border-slate-900/80 text-center text-slate-500 text-xs space-y-2">
        <p>© 2026 Jurnal Trading Profesional. Dipoles dengan presisi tinggi dan desain eksklusif.</p>
        <p className="text-[10px] text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Semua data Anda tersimpan secara lokal dan aman di browser Anda menggunakan Web Storage. Tidak ada data finansial Anda yang dikirim ke server luar, menjaga privasi trading Anda 100% aman.
        </p>
      </footer>
    </div>
  );
}
