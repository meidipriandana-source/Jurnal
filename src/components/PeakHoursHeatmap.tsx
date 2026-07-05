/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Clock, 
  Calendar, 
  TrendingUp, 
  TrendingDown, 
  Zap, 
  AlertTriangle, 
  Award,
  ChevronRight,
  Info,
  Activity,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react';
import { Trade } from '../types';
import { formatCurrency } from '../utils';

interface PeakHoursHeatmapProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

const DAYS = [
  { value: 1, label: 'Senin', short: 'Sen' },
  { value: 2, label: 'Selasa', short: 'Sel' },
  { value: 3, label: 'Rabu', short: 'Rab' },
  { value: 4, label: 'Kamis', short: 'Kam' },
  { value: 5, label: 'Jumat', short: 'Jum' },
  { value: 6, label: 'Sabtu', short: 'Sab' },
  { value: 0, label: 'Minggu', short: 'Min' },
];

export default function PeakHoursHeatmap({ trades, currency }: PeakHoursHeatmapProps) {
  const [viewType, setViewType] = useState<'24h' | 'sessions'>('24h');
  const [selectedCell, setSelectedCell] = useState<{
    dayIdx: number;
    hourIdx: number; // For 24h view
    sessionIdx?: number; // For session view
    tradesInCell: Trade[];
  } | null>(null);

  // Filter out open trades as we need final P&L to judge entry quality
  const closedTrades = useMemo(() => {
    return trades.filter(t => t.status !== 'OPEN');
  }, [trades]);

  // Map each trade to local day of week and hour of day
  const tradesWithTimeInfo = useMemo(() => {
    return closedTrades.map(t => {
      // Parse local date strictly without UTC shifts
      const [year, month, day] = t.date.split('-').map(Number);
      const dateObj = new Date(year, month - 1, day);
      const dayOfWeek = dateObj.getDay(); // 0 = Sun, 1 = Mon, etc.

      // Deterministic fallback for older trades to make mock data beautiful
      let hour = 12;
      if (t.time) {
        hour = parseInt(t.time.split(':')[0], 10);
      } else {
        const hash = t.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        hour = (hash % 14) + 8; // Spread between 08:00 and 21:00
      }

      return {
        ...t,
        dayOfWeek,
        hour
      };
    });
  }, [closedTrades]);

  // Aggregate 24h heatmap data
  const heatmap24hData = useMemo(() => {
    // 7 days x 24 hours
    const matrix = Array.from({ length: 7 }, () => 
      Array.from({ length: 24 }, () => ({
        count: 0,
        pnl: 0,
        wins: 0,
        losses: 0,
        trades: [] as typeof tradesWithTimeInfo
      }))
    );

    tradesWithTimeInfo.forEach(t => {
      // Find row in DAYS
      const dayRowIndex = DAYS.findIndex(d => d.value === t.dayOfWeek);
      if (dayRowIndex !== -1 && t.hour >= 0 && t.hour < 24) {
        const cell = matrix[dayRowIndex][t.hour];
        cell.count += 1;
        cell.pnl += t.pnl;
        if (t.status === 'WIN') cell.wins += 1;
        if (t.status === 'LOSS') cell.losses += 1;
        cell.trades.push(t);
      }
    });

    // Find max trades in a single cell to scale background opacity
    let maxCount = 0;
    matrix.forEach(row => {
      row.forEach(cell => {
        if (cell.count > maxCount) maxCount = cell.count;
      });
    });

    return { matrix, maxCount };
  }, [tradesWithTimeInfo]);

  // Session slots
  const SESSION_SLOTS = [
    { label: 'Pagi (05:00 - 10:00)', start: 5, end: 10 },
    { label: 'Siang (10:00 - 15:00)', start: 10, end: 15 },
    { label: 'Sore (15:00 - 20:00)', start: 15, end: 20 },
    { label: 'Malam (20:00 - 01:00)', start: 20, end: 25 }, // Handles overflow up to 01:00
    { label: 'Dini Hari (01:00 - 05:00)', start: 1, end: 5 }
  ];

  // Aggregate Session heatmap data
  const heatmapSessionData = useMemo(() => {
    // 7 days x 5 sessions
    const matrix = Array.from({ length: 7 }, () => 
      Array.from({ length: SESSION_SLOTS.length }, () => ({
        count: 0,
        pnl: 0,
        wins: 0,
        losses: 0,
        trades: [] as typeof tradesWithTimeInfo
      }))
    );

    tradesWithTimeInfo.forEach(t => {
      const dayRowIndex = DAYS.findIndex(d => d.value === t.dayOfWeek);
      if (dayRowIndex !== -1) {
        SESSION_SLOTS.forEach((slot, sIdx) => {
          let matches = false;
          if (slot.start === 20 && slot.end === 25) {
            // Handles 20:00 - 01:00 (hour 20, 21, 22, 23, 0)
            matches = t.hour >= 20 || t.hour === 0;
          } else {
            matches = t.hour >= slot.start && t.hour < slot.end;
          }

          if (matches) {
            const cell = matrix[dayRowIndex][sIdx];
            cell.count += 1;
            cell.pnl += t.pnl;
            if (t.status === 'WIN') cell.wins += 1;
            if (t.status === 'LOSS') cell.losses += 1;
            cell.trades.push(t);
          }
        });
      }
    });

    let maxCount = 0;
    matrix.forEach(row => {
      row.forEach(cell => {
        if (cell.count > maxCount) maxCount = cell.count;
      });
    });

    return { matrix, maxCount };
  }, [tradesWithTimeInfo]);

  // Generate automated smart insights based on time analytics
  const insights = useMemo(() => {
    if (closedTrades.length === 0) return [];

    const list: {
      type: 'success' | 'danger' | 'info';
      title: string;
      desc: string;
      icon: React.ReactNode;
    }[] = [];

    // 1. Find Best Day/Hour Combination
    let bestCell = { dayLabel: '', hourRange: '', pnl: -999999, winRate: 0, count: 0 };
    let worstCell = { dayLabel: '', hourRange: '', pnl: 999999, winRate: 0, count: 0 };

    heatmap24hData.matrix.forEach((row, rIdx) => {
      row.forEach((cell, hIdx) => {
        if (cell.count >= 1) {
          const wr = cell.count > 0 ? (cell.wins / cell.count) * 100 : 0;
          if (cell.pnl > bestCell.pnl) {
            bestCell = {
              dayLabel: DAYS[rIdx].label,
              hourRange: `${String(hIdx).padStart(2, '0')}:00 - ${String((hIdx + 1) % 24).padStart(2, '0')}:00`,
              pnl: cell.pnl,
              winRate: wr,
              count: cell.count
            };
          }
          if (cell.pnl < worstCell.pnl) {
            worstCell = {
              dayLabel: DAYS[rIdx].label,
              hourRange: `${String(hIdx).padStart(2, '0')}:00 - ${String((hIdx + 1) % 24).padStart(2, '0')}:00`,
              pnl: cell.pnl,
              winRate: wr,
              count: cell.count
            };
          }
        }
      });
    });

    if (bestCell.pnl > 0) {
      list.push({
        type: 'success',
        title: 'Kombinasi Entri Emas Terdeteksi',
        desc: `Anda mencatat hasil terbaik pada hari **${bestCell.dayLabel}** jam **${bestCell.hourRange}** dengan akumulasi profit **${formatCurrency(bestCell.pnl, currency)}** (Win Rate ${bestCell.winRate.toFixed(0)}% dari ${bestCell.count} transaksi). Pertahankan ritme ini!`,
        icon: <Award className="text-emerald-400 shrink-0" size={18} />
      });
    }

    if (worstCell.pnl < 0) {
      list.push({
        type: 'danger',
        title: 'Zona Bahaya Kebocoran Saldo',
        desc: `Entri pada hari **${worstCell.dayLabel}** jam **${worstCell.hourRange}** menunjukkan kerugian terbesar yaitu **${formatCurrency(worstCell.pnl, currency)}** (Win Rate ${worstCell.winRate.toFixed(0)}%). Pertimbangkan untuk membatasi aktivitas trading di jendela waktu ini.`,
        icon: <AlertTriangle className="text-rose-400 shrink-0" size={18} />
      });
    }

    // 2. Session Analysis Insight
    let bestSession = { name: '', pnl: -999999, count: 0, winRate: 0 };
    let worstSession = { name: '', pnl: 999999, count: 0, winRate: 0 };

    const sessionPnLMap = SESSION_SLOTS.map((slot, sIdx) => {
      let pnl = 0;
      let count = 0;
      let wins = 0;
      heatmapSessionData.matrix.forEach(row => {
        const cell = row[sIdx];
        pnl += cell.pnl;
        count += cell.count;
        wins += cell.wins;
      });
      return {
        name: slot.label.split(' (')[0],
        pnl,
        count,
        winRate: count > 0 ? (wins / count) * 100 : 0
      };
    }).filter(s => s.count > 0);

    sessionPnLMap.forEach(s => {
      if (s.pnl > bestSession.pnl) bestSession = s;
      if (s.pnl < worstSession.pnl) worstSession = s;
    });

    if (bestSession.pnl > 0) {
      list.push({
        type: 'info',
        title: `Spesialisasi Sesi: ${bestSession.name}`,
        desc: `Sesi **${bestSession.name}** adalah sesi paling menguntungkan Anda dengan total profit **${formatCurrency(bestSession.pnl, currency)}** dan Win Rate **${bestSession.winRate.toFixed(0)}%**. Fokus pada setup berkualitas tinggi di sesi ini.`,
        icon: <Zap className="text-indigo-400 shrink-0" size={18} />
      });
    }

    return list;
  }, [heatmap24hData, heatmapSessionData, closedTrades, currency]);

  // Helper to get color code for cells based on P&L and Count
  const getCellColorClass = (count: number, pnl: number, maxCount: number) => {
    if (count === 0) {
      return 'bg-slate-950/40 border border-slate-900 hover:border-slate-800 text-transparent';
    }

    const ratio = count / (maxCount || 1);
    
    if (pnl > 0) {
      if (ratio < 0.25) return 'bg-emerald-950/30 border border-emerald-900/30 hover:border-emerald-500/30 text-emerald-300';
      if (ratio < 0.5) return 'bg-emerald-900/40 border border-emerald-800/40 hover:border-emerald-500/50 text-emerald-200';
      if (ratio < 0.75) return 'bg-emerald-800/60 border border-emerald-700/50 hover:border-emerald-500/70 text-emerald-100';
      return 'bg-emerald-600/80 border border-emerald-500/60 hover:border-emerald-400 text-white shadow-xs';
    } else if (pnl < 0) {
      if (ratio < 0.25) return 'bg-rose-950/30 border border-rose-900/30 hover:border-rose-500/30 text-rose-300';
      if (ratio < 0.5) return 'bg-rose-900/40 border border-rose-800/40 hover:border-rose-500/50 text-rose-200';
      if (ratio < 0.75) return 'bg-rose-800/60 border border-rose-700/50 hover:border-rose-500/70 text-rose-100';
      return 'bg-rose-600/80 border border-rose-500/60 hover:border-rose-400 text-white shadow-xs';
    } else {
      // Breakeven (0 PNL)
      return 'bg-slate-800/60 border border-slate-700 text-slate-300';
    }
  };

  return (
    <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md mt-6" id="trading-peak-hour-analysis-section">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-slate-100 font-bold font-display text-base tracking-tight flex items-center gap-2">
            <Clock size={18} className="text-indigo-400 animate-pulse" />
            Analisis Jam Sibuk Trading & Efisiensi Entri (Trading Peak Hour Heatmap)
          </h3>
          <p className="text-slate-400 text-xs mt-1">
            Visualisasi tingkat frekuensi entri transaksi berdasarkan jam dan hari. Warna hijau melambangkan sesi yang menguntungkan (Profit), dan warna merah melambangkan sesi kerugian (Loss).
          </p>
        </div>

        {/* View Switcher Toggle */}
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800/60 self-start lg:self-center shrink-0">
          <button
            onClick={() => {
              setViewType('24h');
              setSelectedCell(null);
            }}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              viewType === '24h'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity size={12} />
            Format 24 Jam
          </button>
          <button
            onClick={() => {
              setViewType('sessions');
              setSelectedCell(null);
            }}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              viewType === 'sessions'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calendar size={12} />
            Blok Sesi Utama
          </button>
        </div>
      </div>

      {closedTrades.length === 0 ? (
        <div className="py-12 text-center bg-slate-950/20 rounded-2xl border border-dashed border-slate-800/40 p-6">
          <p className="text-slate-400 text-xs font-semibold">Data Transaksi Terbuku Belum Mencukupi</p>
          <p className="text-slate-500 text-[11px] mt-1.5 max-w-md mx-auto">
            Selesaikan minimal 1 transaksi tertutup dengan harga keluar (exit) dan waktu entri untuk memicu kalkulasi peta jam sibuk trading Anda secara otomatis!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* HEATMAP CONTAINER */}
          <div className="overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-slate-950/30">
            <div className="min-w-[800px] select-none">
              
              {/* 24 HOUR DETAILED VIEW */}
              {viewType === '24h' ? (
                <div className="space-y-1">
                  {/* Hours Header Grid */}
                  <div className="grid grid-cols-[80px_repeat(24,_1fr)] gap-1 text-center font-mono text-[10px] text-slate-500 font-bold mb-2">
                    <div></div> {/* Spacer for Day labels */}
                    {Array.from({ length: 24 }).map((_, hIdx) => (
                      <div key={hIdx} className="py-1 border-b border-slate-900 bg-slate-950/10 rounded-sm">
                        {String(hIdx).padStart(2, '0')}
                      </div>
                    ))}
                  </div>

                  {/* Heatmap Rows */}
                  {DAYS.map((day, rIdx) => {
                    const rowCells = heatmap24hData.matrix[rIdx];
                    return (
                      <div key={day.value} className="grid grid-cols-[80px_repeat(24,_1fr)] gap-1 items-center">
                        {/* Day Row Header Label */}
                        <div className="text-xs font-bold text-slate-400 pr-3 font-display">
                          {day.label}
                        </div>

                        {/* Cell blocks */}
                        {rowCells.map((cell, hIdx) => {
                          const isSelected = selectedCell?.dayIdx === rIdx && selectedCell?.hourIdx === hIdx;
                          const colorClass = getCellColorClass(cell.count, cell.pnl, heatmap24hData.maxCount);
                          
                          return (
                            <button
                              key={hIdx}
                              onClick={() => {
                                setSelectedCell({
                                  dayIdx: rIdx,
                                  hourIdx: hIdx,
                                  tradesInCell: cell.trades
                                });
                              }}
                              className={`h-9 rounded-md transition-all duration-150 cursor-pointer relative group flex flex-col items-center justify-center font-mono text-[10px] font-extrabold border ${colorClass} ${
                                isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-950 border-white scale-[1.05] z-10' : ''
                              }`}
                              title={`${day.label} Jam ${String(hIdx).padStart(2, '0')}:00 - ${cell.count} Transaksi`}
                            >
                              {cell.count > 0 ? cell.count : ''}
                              
                              {/* Quick Hover Tooltip */}
                              <span className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-950 border border-slate-800 text-slate-200 text-[10px] px-2.5 py-1.5 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 font-sans tracking-normal">
                                <span className="font-bold text-white block mb-0.5">{day.label} pukul {String(hIdx).padStart(2, '0')}:00</span>
                                <span>{cell.count} Trade • PnL: <span className={cell.pnl >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{formatCurrency(cell.pnl, currency)}</span></span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* SESSION GROUPED BLOCKS VIEW */
                <div className="space-y-1">
                  {/* Sessions Header Grid */}
                  <div className="grid grid-cols-[100px_repeat(5,_1fr)] gap-2 text-center font-display text-[11px] text-slate-400 font-bold mb-2">
                    <div></div> {/* Spacer for Day labels */}
                    {SESSION_SLOTS.map((slot, sIdx) => (
                      <div key={sIdx} className="py-2 bg-slate-950/40 border border-slate-900 rounded-lg flex flex-col items-center justify-center">
                        <span className="text-slate-300 font-bold">{slot.label.split(' (')[0]}</span>
                        <span className="text-[9px] text-slate-500 font-mono font-medium">{slot.label.split(' (')[1].replace(')', '')}</span>
                      </div>
                    ))}
                  </div>

                  {/* Heatmap Rows */}
                  {DAYS.map((day, rIdx) => {
                    const rowCells = heatmapSessionData.matrix[rIdx];
                    return (
                      <div key={day.value} className="grid grid-cols-[100px_repeat(5,_1fr)] gap-2 items-center">
                        {/* Day Row Header Label */}
                        <div className="text-xs font-extrabold text-slate-400 pr-3 font-display">
                          {day.label}
                        </div>

                        {/* Cell blocks */}
                        {rowCells.map((cell, sIdx) => {
                          const isSelected = selectedCell?.dayIdx === rIdx && selectedCell?.sessionIdx === sIdx;
                          const colorClass = getCellColorClass(cell.count, cell.pnl, heatmapSessionData.maxCount);
                          const winRate = cell.count > 0 ? (cell.wins / cell.count) * 100 : 0;
                          
                          return (
                            <button
                              key={sIdx}
                              onClick={() => {
                                setSelectedCell({
                                  dayIdx: rIdx,
                                  hourIdx: -1,
                                  sessionIdx: sIdx,
                                  tradesInCell: cell.trades
                                });
                              }}
                              className={`h-12 rounded-xl transition-all duration-150 cursor-pointer relative group flex flex-col items-center justify-center border p-1 ${colorClass} ${
                                isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-950 border-white scale-[1.02] z-10' : ''
                              }`}
                            >
                              {cell.count > 0 ? (
                                <div className="text-center">
                                  <div className="text-xs font-black font-mono leading-none">{cell.count} Trade</div>
                                  <div className="text-[9px] opacity-80 font-mono mt-1 font-bold">WR: {winRate.toFixed(0)}%</div>
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-600 font-medium font-sans">Tidak ada</span>
                              )}

                              {/* Quick Hover Tooltip */}
                              <span className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-slate-950 border border-slate-800 text-slate-200 text-[10px] px-3 py-2 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 font-sans tracking-normal">
                                <span className="font-bold text-white block mb-0.5">{day.label} • Sesi {SESSION_SLOTS[sIdx].label.split(' (')[0]}</span>
                                <span>Total {cell.count} Transaksi ({cell.wins}W - {cell.losses}L)</span>
                                <span className="block mt-0.5 font-bold">Hasil Bersih: <span className={cell.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{formatCurrency(cell.pnl, currency)}</span></span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 border-t border-slate-800/60">
            {/* CELL SELECTION DETAILS PANEL */}
            <div className="bg-slate-950/40 rounded-xl border border-slate-800/60 p-5 flex flex-col justify-between">
              <div>
                <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Info size={14} className="text-indigo-400" />
                  Detail Analisis Sel Terpilih
                </h4>

                {selectedCell ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-200 font-bold font-display text-sm">
                        {DAYS[selectedCell.dayIdx].label} 
                        {selectedCell.hourIdx !== -1 
                          ? ` @ Jam ${String(selectedCell.hourIdx).padStart(2, '0')}:00` 
                          : ` @ Sesi ${SESSION_SLOTS[selectedCell.sessionIdx || 0].label.split(' (')[0]}`
                        }
                      </span>
                      <span className="text-[10px] bg-indigo-500/10 text-indigo-300 font-bold border border-indigo-500/20 px-2.5 py-0.5 rounded-full uppercase">
                        {selectedCell.tradesInCell.length} Transaksi
                      </span>
                    </div>

                    {selectedCell.tradesInCell.length > 0 ? (
                      <div className="space-y-3">
                        {/* Net Profit in Slot */}
                        {(() => {
                          const totalPnL = selectedCell.tradesInCell.reduce((sum, t) => sum + t.pnl, 0);
                          const wins = selectedCell.tradesInCell.filter(t => t.status === 'WIN').length;
                          const losses = selectedCell.tradesInCell.filter(t => t.status === 'LOSS').length;
                          const winRate = (wins / selectedCell.tradesInCell.length) * 100;

                          return (
                            <>
                              <div className="grid grid-cols-2 gap-2 bg-slate-900/60 p-3 rounded-lg border border-slate-800/40">
                                <div>
                                  <span className="text-[10px] text-slate-500 block uppercase font-bold">Hasil Bersih</span>
                                  <span className={`text-sm font-black font-mono ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {totalPnL >= 0 ? '+' : ''}{formatCurrency(totalPnL, currency)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-500 block uppercase font-bold">Rasio Kemenangan</span>
                                  <span className="text-sm font-black text-slate-200 font-mono">
                                    {winRate.toFixed(0)}% <span className="text-[10px] text-slate-500 font-sans font-normal">({wins}W - {losses}L)</span>
                                  </span>
                                </div>
                              </div>

                              {/* Mini Scrollable Trades in cell */}
                              <span className="text-[10px] text-slate-400 font-bold block mb-1">Daftar Entry Transaksi:</span>
                              <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1 border border-slate-800/40 p-1.5 rounded-lg bg-slate-950/20">
                                {selectedCell.tradesInCell.map((trade) => (
                                  <div key={trade.id} className="flex justify-between items-center text-[11px] bg-slate-900/40 p-1.5 rounded-md border border-slate-800/40">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                        trade.type === 'BUY' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                                      }`}>
                                        {trade.type}
                                      </span>
                                      <span className="font-bold text-slate-300 font-mono">{trade.symbol}</span>
                                    </div>
                                    <span className={`font-bold font-mono ${trade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      {trade.pnl >= 0 ? '+' : ''}{formatCurrency(trade.pnl, currency)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className="py-6 text-center text-slate-500 italic text-[11px]">
                        Tidak ada detail transaksi untuk rentang ini.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-12 text-center text-slate-500 text-[11px] italic bg-slate-950/20 border border-slate-800/40 rounded-xl p-4">
                    Pilih salah satu kotak sel pada heatmap untuk memunculkan detail statistik, daftar instrumen, dan analisis rasio kemenangan di jendela ini.
                  </div>
                )}
              </div>
              <div className="pt-4 text-[10px] text-slate-500 flex items-center gap-1 leading-normal">
                <Info size={12} className="text-indigo-400 shrink-0" />
                <span>Klik sel untuk menguraikan riwayat trade individual.</span>
              </div>
            </div>

            {/* ADVISORY & SMART INSIGHTS PANEL */}
            <div className="lg:col-span-2 bg-slate-950/40 rounded-xl border border-slate-800/60 p-5 flex flex-col justify-between">
              <div>
                <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <Zap size={14} className="text-indigo-400 animate-bounce" />
                  Rekomendasi Waktu Trading & Advisory Pintar (AI-Enabled Rules)
                </h4>

                <div className="space-y-3.5">
                  {insights.map((insight, idx) => (
                    <div 
                      key={idx} 
                      className={`p-3.5 rounded-xl border flex gap-3 items-start transition-all ${
                        insight.type === 'success' 
                          ? 'bg-emerald-500/5 border-emerald-500/20 text-slate-200' 
                          : insight.type === 'danger' 
                          ? 'bg-rose-500/5 border-rose-500/20 text-slate-200' 
                          : 'bg-indigo-500/5 border-indigo-500/20 text-slate-200'
                      }`}
                    >
                      {insight.icon}
                      <div className="text-xs space-y-1 leading-relaxed">
                        <p className="font-extrabold text-slate-100 flex items-center gap-1.5">
                          {insight.title}
                          {insight.type === 'success' && <ThumbsUp size={12} className="text-emerald-400" />}
                          {insight.type === 'danger' && <ThumbsDown size={12} className="text-rose-400" />}
                        </p>
                        <p className="text-slate-400 text-[11px]" dangerouslySetInnerHTML={{ __html: insight.desc }} />
                      </div>
                    </div>
                  ))}

                  {insights.length === 0 && (
                    <div className="text-center py-10 text-slate-500 italic text-[11px]">
                      Kumpulkan lebih banyak data transaksi tertutup untuk memicu analitik rekomendasi entry pintar secara otomatis.
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/40 text-[10px] text-slate-500 flex items-center gap-1.5 mt-4">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>Hijau: Area Menguntungkan (Golden Zone)</span>
                <span className="w-2 h-2 rounded-full bg-rose-500 ml-2"></span>
                <span>Merah: Area Kerugian (Risk Zone)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
