/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Percent,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  ChevronDown,
  Calendar,
  Layers,
  Sparkles,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade } from '../types';
import { formatCurrency } from '../utils';

interface EquityCurveProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

type TimelineMode = 'TRADE' | 'DAILY';

export default function EquityCurve({ trades: allTrades, currency }: EquityCurveProps) {
  // Configurable starting balance, persistent via localStorage
  const storageKey = `trading_journal_starting_balance_${currency}`;
  const defaultStartingBalance = currency === 'IDR' ? 100000000 : 10000;
  
  const [startingBalanceInput, setStartingBalanceInput] = useState<string>(() => {
    const saved = localStorage.getItem(storageKey);
    return saved !== null ? saved : String(defaultStartingBalance);
  });

  const [startingBalance, setStartingBalance] = useState<number>(() => {
    const saved = localStorage.getItem(storageKey);
    return saved !== null ? parseFloat(saved) : defaultStartingBalance;
  });

  const [timelineMode, setTimelineMode] = useState<TimelineMode>('TRADE');
  const [showConfig, setShowConfig] = useState(false);

  // Update when currency changes or localStorage updates
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    const initialVal = saved !== null ? parseFloat(saved) : defaultStartingBalance;
    setStartingBalance(initialVal);
    setStartingBalanceInput(String(initialVal));
  }, [currency]);

  const handleSaveStartingBalance = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(startingBalanceInput);
    if (!isNaN(parsed) && parsed >= 0) {
      setStartingBalance(parsed);
      localStorage.setItem(storageKey, String(parsed));
      setShowConfig(false);
    }
  };

  // Filter closed trades
  const closedTrades = useMemo(() => {
    return allTrades.filter(t => t.status !== 'OPEN');
  }, [allTrades]);

  // Main calculations for Equity Curve and Drawdown
  const equityData = useMemo(() => {
    if (closedTrades.length === 0) return [];

    // Sort chronologically
    const sortedTrades = [...closedTrades].sort((a, b) => a.date.localeCompare(b.date));

    if (timelineMode === 'TRADE') {
      let currentBalance = startingBalance;
      let peak = startingBalance;
      let maxDrawdown = 0;
      let maxDrawdownPercent = 0;

      const data = [{
        index: 0,
        tradeId: 'start',
        date: 'Awal',
        pnl: 0,
        balance: startingBalance,
        drawdown: 0,
        drawdownPercent: 0,
        symbol: '-',
        type: '-',
        displayLabel: 'Modal Awal'
      }];

      sortedTrades.forEach((trade, idx) => {
        currentBalance += trade.pnl;
        if (currentBalance > peak) {
          peak = currentBalance;
        }
        const drawdown = peak - currentBalance;
        const drawdownPercent = peak > 0 ? (drawdown / peak) * 100 : 0;
        
        if (drawdown > maxDrawdown) {
          maxDrawdown = drawdown;
        }
        if (drawdownPercent > maxDrawdownPercent) {
          maxDrawdownPercent = drawdownPercent;
        }

        data.push({
          index: idx + 1,
          tradeId: trade.id,
          date: trade.date,
          pnl: trade.pnl,
          balance: parseFloat(currentBalance.toFixed(2)),
          drawdown: parseFloat(drawdown.toFixed(2)),
          drawdownPercent: parseFloat(drawdownPercent.toFixed(2)),
          symbol: trade.symbol,
          type: trade.type,
          displayLabel: `Trade #${idx + 1} (${trade.symbol})`
        });
      });

      return {
        chartData: data,
        stats: {
          endingBalance: currentBalance,
          peakBalance: peak,
          maxDrawdown,
          maxDrawdownPercent,
          totalGrowth: currentBalance - startingBalance,
          growthPercent: startingBalance > 0 ? ((currentBalance - startingBalance) / startingBalance) * 100 : 0
        }
      };
    } else {
      // Group by Date for Daily Curve
      const dailyPnLMap: { [date: string]: number } = {};
      sortedTrades.forEach(t => {
        dailyPnLMap[t.date] = (dailyPnLMap[t.date] || 0) + t.pnl;
      });

      const sortedDates = Object.keys(dailyPnLMap).sort();

      let currentBalance = startingBalance;
      let peak = startingBalance;
      let maxDrawdown = 0;
      let maxDrawdownPercent = 0;

      const data = [{
        index: 0,
        date: 'Awal',
        pnl: 0,
        balance: startingBalance,
        drawdown: 0,
        drawdownPercent: 0,
        displayLabel: 'Modal Awal'
      }];

      sortedDates.forEach((dateStr, idx) => {
        const dailyPnL = dailyPnLMap[dateStr];
        currentBalance += dailyPnL;
        if (currentBalance > peak) {
          peak = currentBalance;
        }
        const drawdown = peak - currentBalance;
        const drawdownPercent = peak > 0 ? (drawdown / peak) * 100 : 0;
        
        if (drawdown > maxDrawdown) {
          maxDrawdown = drawdown;
        }
        if (drawdownPercent > maxDrawdownPercent) {
          maxDrawdownPercent = drawdownPercent;
        }

        data.push({
          index: idx + 1,
          date: dateStr,
          pnl: dailyPnL,
          balance: parseFloat(currentBalance.toFixed(2)),
          drawdown: parseFloat(drawdown.toFixed(2)),
          drawdownPercent: parseFloat(drawdownPercent.toFixed(2)),
          displayLabel: dateStr
        });
      });

      return {
        chartData: data,
        stats: {
          endingBalance: currentBalance,
          peakBalance: peak,
          maxDrawdown,
          maxDrawdownPercent,
          totalGrowth: currentBalance - startingBalance,
          growthPercent: startingBalance > 0 ? ((currentBalance - startingBalance) / startingBalance) * 100 : 0
        }
      };
    }
  }, [closedTrades, startingBalance, timelineMode]);

  // Custom tooltips for elegant dark-slate design
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/95 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans text-left">
          <p className="font-bold text-indigo-400 font-display mb-2 flex items-center gap-1.5">
            <Sparkles size={13} />
            {data.displayLabel}
          </p>
          <div className="space-y-1.5">
            <div className="flex justify-between gap-6 text-slate-400">
              <span>Saldo Akumulatif:</span>
              <span className="font-extrabold text-slate-100 font-mono">
                {formatCurrency(data.balance, currency)}
              </span>
            </div>
            
            {data.date !== 'Awal' && (
              <>
                <div className="flex justify-between gap-6 text-slate-400">
                  <span>Hasil Transaksi:</span>
                  <span className={`font-bold font-mono ${data.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {data.pnl >= 0 ? '+' : ''}{formatCurrency(data.pnl, currency)}
                  </span>
                </div>
                <div className="flex justify-between gap-6 text-slate-400">
                  <span>Drawdown:</span>
                  <span className={`font-medium font-mono ${data.drawdown > 0 ? 'text-rose-400' : 'text-slate-500'}`}>
                    {data.drawdown > 0 ? `-${formatCurrency(data.drawdown, currency)} (${data.drawdownPercent}%)` : '0'}
                  </span>
                </div>
                <div className="flex justify-between gap-6 text-slate-500 text-[10px]">
                  <span>Tanggal:</span>
                  <span>{data.date}</span>
                </div>
              </>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  if (allTrades.length === 0 || closedTrades.length === 0) {
    return null;
  }

  const { chartData, stats } = equityData as {
    chartData: any[];
    stats: {
      endingBalance: number;
      peakBalance: number;
      maxDrawdown: number;
      maxDrawdownPercent: number;
      totalGrowth: number;
      growthPercent: number;
    };
  };

  const isProfitable = stats.totalGrowth >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-slate-900/40 rounded-3xl p-6 sm:p-8 border border-slate-800/80 backdrop-blur-md mb-8"
      id="equity-curve-dashboard-container"
    >
      {/* Top Header and Control Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-850/60">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold tracking-wider uppercase mb-2 text-indigo-300">
            <Wallet size={11} className="animate-pulse" />
            Portofolio & Kurva Ekuitas
          </div>
          <h3 id="equity-curve-title" className="text-xl sm:text-2xl font-bold font-display text-slate-100 tracking-tight">
            Real-Time Equity Curve
          </h3>
          <p className="text-slate-400 text-xs mt-1">
            Melacak akumulasi saldo portofolio Anda secara kronologis berdasarkan profit dan loss bersih dari setiap posisi perdagangan.
          </p>
        </div>

        {/* Buttons and controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Mode Switcher */}
          <div className="bg-slate-950 p-1 rounded-xl border border-slate-800/80 flex shrink-0">
            <button
              onClick={() => setTimelineMode('TRADE')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold tracking-wider uppercase cursor-pointer transition-all ${
                timelineMode === 'TRADE'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Tampilkan per urutan transaksi"
            >
              Per Transaksi
            </button>
            <button
              onClick={() => setTimelineMode('DAILY')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold tracking-wider uppercase cursor-pointer transition-all ${
                timelineMode === 'DAILY'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
              title="Tampilkan berdasarkan akumulasi harian"
            >
              Per Hari
            </button>
          </div>

          {/* Starting Capital Button */}
          <div className="relative">
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="px-3.5 py-2 bg-slate-950 hover:bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-slate-300 inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <Wallet size={13} className="text-indigo-400" />
              <span>Modal Awal: {formatCurrency(startingBalance, currency)}</span>
              <ChevronDown size={12} className={`text-slate-500 transition-transform ${showConfig ? 'rotate-180' : ''}`} />
            </button>

            {/* Modal / Popover settings dropdown */}
            <AnimatePresence>
              {showConfig && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-72 bg-slate-950 border border-slate-800 rounded-2xl p-4 shadow-2xl z-50 text-left"
                >
                  <form onSubmit={handleSaveStartingBalance} className="space-y-3">
                    <h4 className="text-xs font-extrabold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Wallet size={12} className="text-indigo-400" />
                      Atur Modal / Saldo Awal
                    </h4>
                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      Masukkan saldo awal modal portofolio Anda untuk menghitung kurva ekuitas secara real-time.
                    </p>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-2 text-xs font-bold text-slate-500 font-mono">
                          {currency}
                        </span>
                        <input
                          type="number"
                          value={startingBalanceInput}
                          onChange={(e) => setStartingBalanceInput(e.target.value)}
                          className="w-full pl-12 pr-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-xl text-slate-100 focus:outline-hidden focus:border-indigo-500 font-mono font-bold"
                          placeholder="0"
                          min="0"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold rounded-xl transition-all cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Metrics Row Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {/* Net Growth */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col justify-between min-h-[90px]">
          <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block flex items-center gap-1">
            Akumulasi Hasil Bersih
          </span>
          <div className="mt-1.5">
            <span className={`text-lg sm:text-xl font-black font-mono block tracking-tight ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isProfitable ? '+' : ''}{formatCurrency(stats.totalGrowth, currency)}
            </span>
            <span className={`text-[10px] font-extrabold font-mono inline-flex items-center gap-0.5 mt-0.5 ${isProfitable ? 'text-emerald-400/80' : 'text-rose-400/80'}`}>
              {isProfitable ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
              {stats.growthPercent.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Current Balance */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col justify-between min-h-[90px]">
          <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block">Saldo Akhir Saat Ini</span>
          <div className="mt-1.5">
            <span className="text-lg sm:text-xl font-black font-mono text-slate-100 block tracking-tight">
              {formatCurrency(stats.endingBalance, currency)}
            </span>
            <span className="text-[10px] text-slate-500 block mt-1 font-semibold">
              Dari {closedTrades.length} Trade ditutup
            </span>
          </div>
        </div>

        {/* Peak Balance */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col justify-between min-h-[90px]">
          <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block">Puncak Ekuitas Tertinggi</span>
          <div className="mt-1.5">
            <span className="text-lg sm:text-xl font-black font-mono text-indigo-300 block tracking-tight">
              {formatCurrency(stats.peakBalance, currency)}
            </span>
            <span className="text-[10px] text-indigo-400/70 block mt-1 font-bold tracking-wide uppercase text-[8px]">
              High Watermark
            </span>
          </div>
        </div>

        {/* Maximum Drawdown */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col justify-between min-h-[90px]">
          <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block flex items-center gap-1">
            Maximum Drawdown (Max DD)
            <span className="group relative cursor-pointer" title="Penurunan terdalam dari titik puncak historis">
              <Info size={10} className="text-slate-600 hover:text-indigo-400" />
            </span>
          </span>
          <div className="mt-1.5">
            <span className={`text-lg sm:text-xl font-black font-mono block tracking-tight ${stats.maxDrawdown > 0 ? 'text-amber-500' : 'text-slate-400'}`}>
              {stats.maxDrawdown > 0 ? '-' : ''}{formatCurrency(stats.maxDrawdown, currency)}
            </span>
            <span className={`text-[10px] font-extrabold font-mono inline-flex items-center gap-0.5 mt-0.5 ${stats.maxDrawdown > 0 ? 'text-amber-500/80' : 'text-slate-500'}`}>
              {stats.maxDrawdown > 0 ? <ShieldAlert size={11} /> : null}
              {stats.maxDrawdownPercent.toFixed(2)}% Maks. DD
            </span>
          </div>
        </div>
      </div>

      {/* Recharts AreaChart visual display */}
      <div className="bg-slate-950/45 border border-slate-900 rounded-2xl p-5 relative overflow-hidden">
        {/* Subtle decorative glowing spot */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-600/5 blur-3xl rounded-full pointer-events-none" />

        <div className="h-72 w-full relative z-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 15, right: 15, left: -5, bottom: 5 }}>
              <defs>
                <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-900)" strokeOpacity={0.5} vertical={false} />
              <XAxis
                dataKey="date"
                stroke="var(--slate-500)"
                fontSize={10}
                tickLine={false}
                dy={6}
                fontWeight="medium"
                tickFormatter={(val) => {
                  if (val === 'Awal') return val;
                  // format date if needed
                  return val.length > 10 ? val.substring(2) : val;
                }}
              />
              <YAxis
                stroke="var(--slate-500)"
                fontSize={10}
                tickLine={false}
                dx={-6}
                fontWeight="medium"
                domain={['auto', 'auto']}
                tickFormatter={(val) => {
                  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
                  if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
                  return val;
                }}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#6366f1', strokeWidth: 1, strokeDasharray: '4 4' }} />
              
              {/* Modal baseline reference */}
              <ReferenceLine
                y={startingBalance}
                stroke="rgba(99, 102, 241, 0.4)"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: 'Modal',
                  position: 'insideBottomRight',
                  fill: 'var(--indigo-400)',
                  fontSize: 9,
                  fontWeight: 'bold',
                  offset: 8
                }}
              />
              
              <Area
                type="monotone"
                dataKey="balance"
                stroke="#6366f1"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#equityGradient)"
                activeDot={{ r: 6, stroke: '#818cf8', strokeWidth: 1, fill: '#312e81' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Informative Footer explanation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[10px] text-slate-500 mt-4 pt-4 border-t border-slate-900/50 relative z-10">
          <div className="flex items-center gap-1.5">
            <Info size={11} className="text-indigo-400 shrink-0" />
            <span>
              Kurva ekuitas memetakan portofolio Anda secara progresif. Garis putus-putus menunjukkan baseline modal awal Anda.
            </span>
          </div>
          <span className="text-indigo-400/80 font-semibold uppercase tracking-wider block bg-indigo-500/5 px-2 py-0.5 rounded border border-indigo-500/10">
            {timelineMode === 'TRADE' ? 'Mode: Transaksi per Transaksi' : 'Mode: Rentang Akumulasi Harian'}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
