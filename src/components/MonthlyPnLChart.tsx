/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine
} from 'recharts';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Calendar, 
  ArrowUpRight, 
  ArrowDownRight,
  ChevronRight,
  Info,
  Printer,
  X,
  FileText,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade } from '../types';
import { formatCurrency } from '../utils';

interface MonthlyPnLChartProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

export default function MonthlyPnLChart({ trades: allTrades, currency }: MonthlyPnLChartProps) {
  // Filter closed trades
  const closedTrades = useMemo(() => {
    return allTrades.filter(t => t.status !== 'OPEN');
  }, [allTrades]);

  // Print Report States
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [reportTitle, setReportTitle] = useState('Laporan Hasil Performa Bulanan');
  const [traderName, setTraderName] = useState('meidipriandana@gmail.com');
  const [reportPeriod, setReportPeriod] = useState('Semua Data Historis');
  const [reportNotes, setReportNotes] = useState(
    'Pertumbuhan hasil bersih bulanan menunjukkan performa yang cukup konsisten. Sangat direkomendasikan untuk mempertahankan disiplin trading, disiplin risk-to-reward ratio, serta melakukan pembatasan kuantitas trade harian.'
  );

  // Aggregate trades chronologically by Year and Month (long term trend)
  const monthlyTimelineData = useMemo(() => {
    if (closedTrades.length === 0) return [];

    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];

    const groups: { [key: string]: { year: number; month: number; pnl: number; count: number; wins: number; losses: number } } = {};

    closedTrades.forEach(t => {
      if (!t.date) return;
      const d = new Date(t.date);
      if (isNaN(d.getTime())) return;

      const year = d.getFullYear();
      const month = d.getMonth();
      const key = `${year}-${String(month + 1).padStart(2, '0')}`;

      if (!groups[key]) {
        groups[key] = { year, month, pnl: 0, count: 0, wins: 0, losses: 0 };
      }

      groups[key].pnl += t.pnl;
      groups[key].count += 1;
      if (t.status === 'WIN') {
        groups[key].wins += 1;
      } else if (t.status === 'LOSS') {
        groups[key].losses += 1;
      }
    });

    // Sort chronologically
    const sortedKeys = Object.keys(groups).sort();

    return sortedKeys.map(key => {
      const g = groups[key];
      const winRate = (g.wins + g.losses) > 0 ? (g.wins / (g.wins + g.losses)) * 100 : 0;
      return {
        key,
        year: g.year,
        monthIndex: g.month,
        monthLabel: `${monthNames[g.month]} ${String(g.year).substring(2)}`,
        fullMonthName: `${monthNames[g.month]} ${g.year}`,
        totalPnL: parseFloat(g.pnl.toFixed(2)),
        tradeCount: g.count,
        wins: g.wins,
        losses: g.losses,
        winRate: parseFloat(winRate.toFixed(1))
      };
    });
  }, [closedTrades]);

  // Long term monthly stats
  const longTermStats = useMemo(() => {
    if (monthlyTimelineData.length === 0) {
      return {
        totalPnL: 0,
        profitableMonths: 0,
        unprofitableMonths: 0,
        avgMonthlyPnL: 0,
        bestMonth: null,
        worstMonth: null
      };
    }

    let totalPnL = 0;
    let profitableMonths = 0;
    let unprofitableMonths = 0;
    let bestMonth = monthlyTimelineData[0];
    let worstMonth = monthlyTimelineData[0];

    monthlyTimelineData.forEach(m => {
      totalPnL += m.totalPnL;
      if (m.totalPnL > 0) {
        profitableMonths += 1;
      } else if (m.totalPnL < 0) {
        unprofitableMonths += 1;
      }

      if (m.totalPnL > bestMonth.totalPnL) {
        bestMonth = m;
      }
      if (m.totalPnL < worstMonth.totalPnL) {
        worstMonth = m;
      }
    });

    const avgMonthlyPnL = totalPnL / monthlyTimelineData.length;

    return {
      totalPnL: parseFloat(totalPnL.toFixed(2)),
      profitableMonths,
      unprofitableMonths,
      avgMonthlyPnL: parseFloat(avgMonthlyPnL.toFixed(2)),
      bestMonth: bestMonth.totalPnL !== 0 || monthlyTimelineData.length > 0 ? bestMonth : null,
      worstMonth: worstMonth.totalPnL !== 0 || monthlyTimelineData.length > 0 ? worstMonth : null
    };
  }, [monthlyTimelineData]);

  // Render custom premium dark tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/95 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans text-left">
          <p className="font-bold text-slate-300 font-display mb-2 flex items-center gap-1.5">
            <Calendar size={13} className="text-indigo-400" />
            {data.fullMonthName}
          </p>
          <div className="space-y-1.5">
            <div className="flex justify-between gap-6 text-slate-400">
              <span>Hasil Bersih:</span>
              <span className={`font-bold font-mono ${data.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {data.totalPnL >= 0 ? '+' : ''}{formatCurrency(data.totalPnL, currency)}
              </span>
            </div>
            <div className="flex justify-between gap-6 text-slate-400">
              <span>Total Trade:</span>
              <span className="text-slate-200 font-medium font-mono">{data.tradeCount} Trade</span>
            </div>
            <div className="flex justify-between gap-6 text-slate-400">
              <span>Win / Loss:</span>
              <span className="text-slate-300 font-medium font-mono">{data.wins}W - {data.losses}L</span>
            </div>
            <div className="flex justify-between gap-6 text-slate-400 pt-1.5 mt-1 border-t border-slate-800/60">
              <span>Win Rate:</span>
              <span className="text-indigo-400 font-bold font-mono">{data.winRate}%</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  if (allTrades.length === 0 || closedTrades.length === 0) {
    return null; // Don't render if there are no closed trades to calculate monthly P&L
  }

  return (
    <>
      <motion.div 
        initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      id="long-term-monthly-pnl-container"
      className="bg-slate-900/40 rounded-3xl p-6 sm:p-8 border border-slate-800/80 backdrop-blur-md mb-8"
    >
      {/* Header and description */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold tracking-wider uppercase mb-2 text-indigo-300">
            <BarChart3 size={11} />
            Tren Jangka Panjang
          </div>
          <h3 id="long-term-monthly-pnl-title" className="text-lg sm:text-xl font-bold font-display text-slate-100 tracking-tight">
            Perbandingan P&L Bulanan Jangka Panjang
          </h3>
          <p className="text-slate-500 text-xs mt-1">
            Visualisasi historis hasil profit & loss bulanan untuk memantau performa, konsistensi, dan tren pertumbuhan dari waktu ke waktu.
          </p>
        </div>
        
        {/* Quick summary stats pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowPrintModal(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-500/20 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-all shadow-md cursor-pointer flex items-center gap-1.5 active:scale-95"
            title="Cetak Laporan Bulanan"
          >
            <Printer size={13} />
            <span>Cetak PDF</span>
          </button>
          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl px-3 py-2 text-center shrink-0">
            <span className="text-slate-500 text-[10px] block font-bold uppercase tracking-wider">Durasi</span>
            <span className="text-slate-200 text-xs font-extrabold font-mono mt-0.5 block">{monthlyTimelineData.length} Bulan</span>
          </div>
          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl px-3 py-2 text-center shrink-0">
            <span className="text-slate-500 text-[10px] block font-bold uppercase tracking-wider">Bulan Hijau</span>
            <span className="text-emerald-400 text-xs font-extrabold font-mono mt-0.5 block flex items-center gap-1">
              <TrendingUp size={11} />
              {longTermStats.profitableMonths} M
            </span>
          </div>
          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl px-3 py-2 text-center shrink-0">
            <span className="text-slate-500 text-[10px] block font-bold uppercase tracking-wider">Bulan Merah</span>
            <span className="text-rose-400 text-xs font-extrabold font-mono mt-0.5 block flex items-center gap-1">
              <TrendingDown size={11} />
              {longTermStats.unprofitableMonths} M
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left Stats Insights Sidebar */}
        <div className="lg:col-span-1 space-y-4">
          
          {/* Net Return Card */}
          <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col justify-between h-24">
            <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block">Akumulasi Hasil Historis</span>
            <div>
              <span className={`text-xl font-black font-mono tracking-tight block ${longTermStats.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {longTermStats.totalPnL >= 0 ? '+' : ''}{formatCurrency(longTermStats.totalPnL, currency)}
              </span>
              <span className="text-[10px] text-slate-500 block mt-0.5 font-medium">Dari {closedTrades.length} trade yang telah ditutup</span>
            </div>
          </div>

          {/* Average monthly profit/loss */}
          <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col justify-between h-24">
            <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block">Rata-Rata P&L Bulanan</span>
            <div>
              <span className={`text-base font-extrabold font-mono tracking-tight block ${longTermStats.avgMonthlyPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {longTermStats.avgMonthlyPnL >= 0 ? '+' : ''}{formatCurrency(longTermStats.avgMonthlyPnL, currency)}
              </span>
              <span className="text-[10px] text-slate-500 block mt-0.5 font-medium">Rata-rata bersih per bulan aktif</span>
            </div>
          </div>

          {/* Best vs Worst Month */}
          <div className="bg-slate-950/30 border border-slate-900/40 rounded-2xl p-4 space-y-3">
            <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block border-b border-slate-900/60 pb-1.5">Bulan Ekstrem</span>
            
            {longTermStats.bestMonth && (
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="p-1 rounded-lg bg-emerald-500/10 text-emerald-400">
                    <ArrowUpRight size={13} />
                  </div>
                  <div>
                    <span className="text-slate-300 font-bold block">{longTermStats.bestMonth.monthLabel}</span>
                    <span className="text-[9px] text-slate-500 block">Terbaik</span>
                  </div>
                </div>
                <span className="text-emerald-400 font-bold font-mono text-[11px]">
                  +{formatCurrency(longTermStats.bestMonth.totalPnL, currency)}
                </span>
              </div>
            )}

            {longTermStats.worstMonth && (
              <div className="flex justify-between items-center text-xs pt-1.5 border-t border-slate-900/40">
                <div className="flex items-center gap-1.5">
                  <div className="p-1 rounded-lg bg-rose-500/10 text-rose-400">
                    <ArrowDownRight size={13} />
                  </div>
                  <div>
                    <span className="text-slate-300 font-bold block">{longTermStats.worstMonth.monthLabel}</span>
                    <span className="text-[9px] text-slate-500 block">Terburuk</span>
                  </div>
                </div>
                <span className="text-rose-400 font-bold font-mono text-[11px]">
                  {formatCurrency(longTermStats.worstMonth.totalPnL, currency)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Recharts BarChart container */}
        <div className="lg:col-span-3 bg-slate-950/40 border border-slate-900/60 rounded-2xl p-5 flex flex-col justify-between">
          <div className="h-64 w-full">
            {monthlyTimelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTimelineData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-900)" strokeOpacity={0.6} vertical={false} />
                  <XAxis 
                    dataKey="monthLabel" 
                    stroke="var(--slate-500)" 
                    fontSize={10} 
                    tickLine={false} 
                    dy={5}
                    fontWeight="medium"
                  />
                  <YAxis 
                    stroke="var(--slate-500)" 
                    fontSize={10} 
                    tickLine={false} 
                    dx={-5}
                    fontWeight="medium"
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.04)' }} />
                  <ReferenceLine y={0} stroke="var(--slate-800)" strokeWidth={1.5} />
                  <Bar dataKey="totalPnL" maxBarSize={32} radius={[4, 4, 0, 0]}>
                    {monthlyTimelineData.map((entry, index) => {
                      const isProfit = entry.totalPnL >= 0;
                      return (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={isProfit ? '#10b981' : '#f43f5e'} 
                          fillOpacity={isProfit ? 0.85 : 0.85}
                          stroke={isProfit ? '#34d399' : '#fb7185'}
                          strokeWidth={1}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs gap-2">
                <Info size={18} className="text-indigo-400/80" />
                <span>Belum ada data bulanan dari posisi trade tertutup.</span>
              </div>
            )}
          </div>

          {/* Quick descriptive footer */}
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-4 pt-4 border-t border-slate-900/50">
            <Info size={11} className="text-indigo-500/70 shrink-0" />
            <span>
              Batangan hijau menunjukkan bulan dengan total keuntungan bersih positif. Batangan merah menunjukkan kerugian bersih bulanan.
            </span>
          </div>
        </div>
      </div>
    </motion.div>

    {/* PRINT PREVIEW MODAL */}
    <AnimatePresence>
      {showPrintModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto no-print">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowPrintModal(false)}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs cursor-pointer"
          />

          {/* Modal Content */}
          <div className="flex min-h-screen items-center justify-center p-4 sm:p-6 lg:p-8">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col lg:flex-row max-h-[85vh] lg:h-[750px]"
            >
              {/* Left Column: Form Settings */}
              <div className="lg:w-2/5 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-slate-800/80 overflow-y-auto flex flex-col gap-5">
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-display text-slate-100 flex items-center gap-2">
                    <Printer className="text-indigo-400" size={18} />
                    Konfigurasi Cetak Laporan
                  </h3>
                  <p className="text-slate-500 text-xs mt-1">
                    Sesuaikan rincian di bawah untuk memformat lembar laporan bulanan pribadi Anda sebelum dicetak atau disimpan ke PDF.
                  </p>
                </div>

                {/* Form fields */}
                <div className="space-y-4">
                  {/* Title Field */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Judul Laporan</label>
                    <input
                      type="text"
                      value={reportTitle}
                      onChange={(e) => setReportTitle(e.target.value)}
                      placeholder="Masukkan judul laporan"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-medium"
                    />
                  </div>

                  {/* Trader Name Field */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Nama Trader / Reviewer</label>
                    <input
                      type="text"
                      value={traderName}
                      onChange={(e) => setTraderName(e.target.value)}
                      placeholder="Masukkan nama trader"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                    />
                  </div>

                  {/* Period Field */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Periode Evaluasi</label>
                    <input
                      type="text"
                      value={reportPeriod}
                      onChange={(e) => setReportPeriod(e.target.value)}
                      placeholder="Contoh: Q2 2026 atau Semua Data"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-medium"
                    />
                  </div>

                  {/* Commentary Field */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Catatan Evaluasi Pribadi</label>
                    <textarea
                      value={reportNotes}
                      onChange={(e) => setReportNotes(e.target.value)}
                      placeholder="Tuliskan ulasan hasil trading bulanan Anda..."
                      rows={5}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all resize-none leading-relaxed italic"
                    />
                  </div>
                </div>

                {/* Print button & Close */}
                <div className="mt-auto pt-4 flex flex-col gap-2.5">
                  <button
                    onClick={() => {
                      setTimeout(() => {
                        window.print();
                      }, 150);
                    }}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg cursor-pointer transition-all flex items-center justify-center gap-2 active:scale-95"
                  >
                    <Printer size={14} />
                    Cetak / Simpan PDF Sekarang
                  </button>
                  <button
                    onClick={() => setShowPrintModal(false)}
                    className="w-full py-2.5 bg-slate-950 hover:bg-slate-900 text-slate-400 hover:text-slate-200 font-bold text-xs rounded-xl border border-slate-800 cursor-pointer transition-all flex items-center justify-center gap-1.5"
                  >
                    <X size={13} />
                    Tutup Preview
                  </button>
                </div>
              </div>

              {/* Right Column: Live Paper Preview */}
              <div className="lg:w-3/5 bg-slate-950 p-6 sm:p-8 overflow-y-auto flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                    <FileText size={12} className="text-indigo-400" />
                    Pratinjau Hasil Cetak Kertas (Light Theme)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[10px] text-slate-400 font-bold">Siap Cetak</span>
                  </div>
                </div>

                {/* Paper Representation (Eco/Light Styled for printer friendliness) */}
                <div className="bg-white text-slate-900 p-6 rounded-2xl border border-slate-250 shadow-xl space-y-5 text-left select-none text-[10px] leading-normal font-sans">
                  
                  {/* Paper Header */}
                  <div className="border-b border-slate-300 pb-4 flex justify-between items-start">
                    <div>
                      <h4 className="text-xs font-black uppercase text-slate-900 tracking-tight">{reportTitle || 'Laporan Hasil Performa Bulanan'}</h4>
                      <p className="text-[8px] text-slate-500 mt-0.5">Automated Report • Jurnal Trading PRO</p>
                    </div>
                    <div className="text-right text-[8px] text-slate-400 font-medium">
                      <p>Trader: <span className="font-mono text-slate-600 font-bold">{traderName}</span></p>
                      <p className="mt-0.5">Periode: {reportPeriod}</p>
                    </div>
                  </div>

                  {/* Paper Stats */}
                  <div className="grid grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <div>
                      <span className="text-[7px] text-slate-400 font-bold uppercase block">Total P&L</span>
                      <span className={`text-[10px] font-black font-mono block ${longTermStats.totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {longTermStats.totalPnL >= 0 ? '+' : ''}{formatCurrency(longTermStats.totalPnL, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[7px] text-slate-400 font-bold uppercase block">Durasi</span>
                      <span className="text-[10px] font-black font-mono block text-slate-800">{monthlyTimelineData.length} Bulan</span>
                    </div>
                    <div>
                      <span className="text-[7px] text-slate-400 font-bold uppercase block">Rerata Bulanan</span>
                      <span className={`text-[10px] font-black font-mono block ${longTermStats.avgMonthlyPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {longTermStats.avgMonthlyPnL >= 0 ? '+' : ''}{formatCurrency(longTermStats.avgMonthlyPnL, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[7px] text-slate-400 font-bold uppercase block">Konsistensi WR</span>
                      <span className="text-[10px] font-black font-mono block text-indigo-600">
                        {((longTermStats.profitableMonths / Math.max(1, monthlyTimelineData.length)) * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {/* Table */}
                  <div>
                    <h5 className="text-[8px] font-bold uppercase text-slate-500 mb-1.5">Tabel Rincian Historis</h5>
                    <div className="border border-slate-200 rounded-md overflow-hidden">
                      <table className="w-full border-collapse text-left text-[8px]">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-250 text-slate-700 font-bold">
                            <th className="p-1.5 border-r border-slate-200">Bulan</th>
                            <th className="p-1.5 border-r border-slate-200 text-right">Hasil P&L</th>
                            <th className="p-1.5 border-r border-slate-200 text-center">Trade</th>
                            <th className="p-1.5 text-center">Win Rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthlyTimelineData.slice(0, 5).map((row) => (
                            <tr key={row.key} className="border-b border-slate-150">
                              <td className="p-1 border-r border-slate-200 font-bold text-slate-700">{row.fullMonthName}</td>
                              <td className={`p-1 border-r border-slate-200 text-right font-black font-mono ${row.totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {row.totalPnL >= 0 ? '+' : ''}{formatCurrency(row.totalPnL, currency)}
                              </td>
                              <td className="p-1 border-r border-slate-200 text-center font-mono">{row.tradeCount}</td>
                              <td className="p-1 text-center font-bold font-mono">{row.winRate}%</td>
                            </tr>
                          ))}
                          {monthlyTimelineData.length > 5 && (
                            <tr>
                              <td colSpan={4} className="p-1 text-center text-slate-400 text-[7px] italic font-medium bg-slate-50/50">
                                + {monthlyTimelineData.length - 5} bulan lainnya akan terlampir lengkap di lembar cetak penuh
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Notes Preview */}
                  {reportNotes.trim() && (
                    <div className="bg-slate-50 border border-slate-150 p-2 rounded-lg italic text-slate-600 text-[8px] leading-relaxed">
                      <strong className="text-slate-500 block not-italic uppercase text-[6px] tracking-wider mb-0.5">Catatan Evaluasi:</strong>
                      "{reportNotes}"
                    </div>
                  )}

                  {/* Signature block preview */}
                  <div className="pt-4 border-t border-slate-200 flex justify-between text-[7px] text-slate-400">
                    <span>Generated: {new Date().toLocaleDateString('id-ID')}</span>
                    <span className="font-bold text-slate-700 font-mono">Tanda Tangan Reviewer</span>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-slate-500 text-[10px] mt-2 bg-slate-900/40 p-3 rounded-xl border border-slate-800/80">
                  <Info size={13} className="text-indigo-400 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Penting:</strong> Kertas pratinjau di atas menggunakan layout solid hitam-putih untuk hemat tinta printer, sementara cetakan fisik Anda akan menyertakan seluruh rincian bulan secara penuh dan rapi.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>

    {/* EXTREMELY STYLED, DEDICATED OFF-SCREEN PRINT DOM ROOT */}
    <div id="print-report-root" className="hidden print:block bg-white text-black p-12 font-sans min-h-screen">
      {/* Header Laporan */}
      <div className="border-b-4 border-slate-900 pb-6 mb-6 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-black tracking-tight uppercase text-slate-900">{reportTitle || 'Laporan Hasil Performa Bulanan'}</h1>
          <p className="text-xs text-slate-500 mt-1">Laporan Resmi Performa Bulanan Jurnal Trading Pribadi</p>
        </div>
        <div className="text-right text-xs text-slate-700">
          <p className="font-bold text-slate-800">Tanggal Cetak: <span className="font-mono">{new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></p>
          <p className="text-slate-500 mt-0.5">Sistem: Jurnal Trading PRO Automated</p>
        </div>
      </div>

      {/* Informasi Trader */}
      <div className="grid grid-cols-2 gap-6 bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
        <div>
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold block">Trader / Pemilik Akun</span>
          <span className="text-sm font-bold text-slate-800 font-mono">{traderName}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold block">Periode Evaluasi</span>
          <span className="text-sm font-bold text-slate-800">{reportPeriod}</span>
        </div>
      </div>

      {/* Statistik Kumulatif */}
      <div className="mb-8">
        <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 mb-3">1. Ringkasan Statistik Utama</h2>
        <div className="grid grid-cols-4 gap-4">
          <div className="border border-slate-200 rounded-xl p-3 bg-white">
            <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block">Total Hasil Bersih (P&L)</span>
            <span className={`text-base font-black font-mono block ${longTermStats.totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {longTermStats.totalPnL >= 0 ? '+' : ''}{formatCurrency(longTermStats.totalPnL, currency)}
            </span>
          </div>
          <div className="border border-slate-200 rounded-xl p-3 bg-white">
            <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block">Total Transaksi Selesai</span>
            <span className="text-base font-black font-mono block text-slate-800">{closedTrades.length} Trades</span>
          </div>
          <div className="border border-slate-200 rounded-xl p-3 bg-white">
            <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block">Rata-Rata P&L Bulanan</span>
            <span className={`text-base font-black font-mono block ${longTermStats.avgMonthlyPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {longTermStats.avgMonthlyPnL >= 0 ? '+' : ''}{formatCurrency(longTermStats.avgMonthlyPnL, currency)}
            </span>
          </div>
          <div className="border border-slate-200 rounded-xl p-3 bg-white">
            <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block">Konsistensi Bulanan (Win Rate)</span>
            <span className="text-base font-black font-mono block text-indigo-600">
              {((longTermStats.profitableMonths / Math.max(1, monthlyTimelineData.length)) * 100).toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Perbandingan Bulan Ekstrem */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="border border-slate-200 rounded-xl p-4 bg-emerald-50/20 border-l-4 border-l-emerald-500">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block">Bulan Terbaik</span>
          {longTermStats.bestMonth ? (
            <div>
              <span className="text-sm font-bold text-slate-800 block mt-0.5">{longTermStats.bestMonth.fullMonthName}</span>
              <span className="text-xs font-bold font-mono text-emerald-600">
                +{formatCurrency(longTermStats.bestMonth.totalPnL, currency)} ({longTermStats.bestMonth.tradeCount} trades, {longTermStats.bestMonth.winRate}% WR)
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-400">-</span>
          )}
        </div>
        <div className="border border-slate-200 rounded-xl p-4 bg-rose-50/20 border-l-4 border-l-rose-500">
          <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block">Bulan Terburuk</span>
          {longTermStats.worstMonth ? (
            <div>
              <span className="text-sm font-bold text-slate-800 block mt-0.5">{longTermStats.worstMonth.fullMonthName}</span>
              <span className="text-xs font-bold font-mono text-rose-600">
                {formatCurrency(longTermStats.worstMonth.totalPnL, currency)} ({longTermStats.worstMonth.tradeCount} trades, {longTermStats.worstMonth.winRate}% WR)
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-400">-</span>
          )}
        </div>
      </div>

      {/* Tabel Rincian Bulanan */}
      <div className="mb-8">
        <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 mb-3">2. Tabel Rincian Hasil Performa Bulanan</h2>
        <table className="w-full border-collapse border border-slate-300 text-left text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
              <th className="p-3 border-r border-slate-300">Bulan & Tahun</th>
              <th className="p-3 border-r border-slate-300 text-right">Hasil Bersih (P&L)</th>
              <th className="p-3 border-r border-slate-300 text-center">Total Trades</th>
              <th className="p-3 border-r border-slate-300 text-center">Win / Loss</th>
              <th className="p-3 text-center">Win Rate (%)</th>
            </tr>
          </thead>
          <tbody>
            {monthlyTimelineData.map((data, idx) => (
              <tr key={data.key} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                <td className="p-3 border-r border-b border-slate-200 font-semibold text-slate-800">{data.fullMonthName}</td>
                <td className={`p-3 border-r border-b border-slate-200 text-right font-bold font-mono ${data.totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {data.totalPnL >= 0 ? '+' : ''}{formatCurrency(data.totalPnL, currency)}
                </td>
                <td className="p-3 border-r border-b border-slate-200 text-center font-mono text-slate-800">{data.tradeCount}</td>
                <td className="p-3 border-r border-b border-slate-200 text-center font-mono text-slate-600">{data.wins}W - {data.losses}L</td>
                <td className="p-3 border-b border-slate-200 text-center font-bold font-mono text-slate-800">{data.winRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Catatan Reviewer */}
      {reportNotes.trim() && (
        <div className="mb-12 border border-slate-200 rounded-xl p-5 bg-slate-50">
          <h2 className="text-xs uppercase tracking-wider font-bold text-slate-500 mb-2">3. Catatan Evaluasi & Analisis Psikologis</h2>
          <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed italic">
            "{reportNotes}"
          </p>
        </div>
      )}

      {/* Footer Tanda Tangan */}
      <div className="mt-20 pt-12 border-t border-slate-300 grid grid-cols-2 gap-12 text-center text-xs">
        <div>
          <p className="text-slate-400">Sistem Pencatatan Jurnal</p>
          <div className="h-16"></div>
          <p className="font-bold text-slate-800">Jurnal Trading PRO Automated</p>
        </div>
        <div>
          <p className="text-slate-400">Trader Penanggung Jawab</p>
          <div className="h-16 flex items-end justify-center">
            <span className="font-mono text-[10px] text-slate-400 border-b border-dashed border-slate-300 pb-1 px-8">{traderName}</span>
          </div>
          <p className="font-bold text-slate-800 mt-1">({traderName.split('@')[0]})</p>
        </div>
      </div>
    </div>
  </>
  );
}
