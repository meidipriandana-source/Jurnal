/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Target,
  TrendingUp,
  Compass,
  Calendar,
  ChevronRight,
  Info,
  Sparkles,
  TrendingDown,
  Award,
  AlertCircle,
  PiggyBank,
  Flag,
  Zap,
  Clock,
  ArrowUpRight,
  BarChart3,
  HelpCircle,
  CheckCircle2,
  Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Trade } from '../types';
import { formatCurrency } from '../utils';

interface GoalRoadmapProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

export default function GoalRoadmap({ trades, currency }: GoalRoadmapProps) {
  // 1. Storage keys
  const targetStorageKey = `trading_journal_goal_target_${currency}`;
  const monthsStorageKey = `trading_journal_goal_months_${currency}`;
  const simulationModeStorageKey = `trading_journal_goal_sim_mode_${currency}`;
  const simMonthlyProfitStorageKey = `trading_journal_goal_sim_profit_${currency}`;

  // Default values
  const defaultTarget = currency === 'IDR' ? 150000000 : 15000;
  const defaultMonths = 6;

  // 2. States
  const [targetBalance, setTargetBalance] = useState<number>(() => {
    const saved = localStorage.getItem(targetStorageKey);
    return saved ? parseFloat(saved) : defaultTarget;
  });

  const [targetMonths, setTargetMonths] = useState<number>(() => {
    const saved = localStorage.getItem(monthsStorageKey);
    return saved ? parseInt(saved, 10) : defaultMonths;
  });

  // 'historical' = use real monthly average; 'simulation' = use custom target monthly profit
  const [projectionMode, setProjectionMode] = useState<'historical' | 'simulation'>(() => {
    const saved = localStorage.getItem(simulationModeStorageKey);
    return (saved as 'historical' | 'simulation') || 'historical';
  });

  const [simMonthlyProfit, setSimMonthlyProfit] = useState<number>(() => {
    const saved = localStorage.getItem(simMonthlyProfitStorageKey);
    if (saved) return parseFloat(saved);
    return currency === 'IDR' ? 10000000 : 1000;
  });

  const [showConfig, setShowConfig] = useState(false);

  // 3. Persist settings
  useEffect(() => {
    localStorage.setItem(targetStorageKey, String(targetBalance));
  }, [targetBalance, targetStorageKey]);

  useEffect(() => {
    localStorage.setItem(monthsStorageKey, String(targetMonths));
  }, [targetMonths, monthsStorageKey]);

  useEffect(() => {
    localStorage.setItem(simulationModeStorageKey, projectionMode);
  }, [projectionMode, simulationModeStorageKey]);

  useEffect(() => {
    localStorage.setItem(simMonthlyProfitStorageKey, String(simMonthlyProfit));
  }, [simMonthlyProfit, simMonthlyProfitStorageKey]);

  // 4. Calculate Current Portfolio Balance
  const startingBalance = useMemo(() => {
    const storageKey = `trading_journal_starting_balance_${currency}`;
    const defaultStarting = currency === 'IDR' ? 100000000 : 10000;
    const saved = localStorage.getItem(storageKey);
    return saved !== null ? parseFloat(saved) : defaultStarting;
  }, [currency, trades]);

  const closedTrades = useMemo(() => {
    return trades.filter(t => t.status !== 'OPEN');
  }, [trades]);

  const currentBalance = useMemo(() => {
    const netPnL = closedTrades.reduce((sum, t) => sum + t.pnl, 0);
    return startingBalance + netPnL;
  }, [closedTrades, startingBalance]);

  // 5. Calculate Historical Monthly P&L
  const historicalMonthlyPnL = useMemo(() => {
    if (closedTrades.length === 0) return 0;

    // Sort trades by date
    const sortedTrades = [...closedTrades].sort((a, b) => a.date.localeCompare(b.date));
    const firstTradeDateStr = sortedTrades[0].date;
    const lastTradeDateStr = sortedTrades[sortedTrades.length - 1].date;

    const firstDate = new Date(firstTradeDateStr);
    const lastDate = new Date(lastTradeDateStr);
    const today = new Date();

    // Use time elapsed in days, minimum 15 days to avoid extreme statistical skew
    const diffTime = Math.abs(today.getTime() - firstDate.getTime());
    const diffDays = Math.max(15, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    const totalPnL = closedTrades.reduce((sum, t) => sum + t.pnl, 0);
    
    // Average monthly P&L = (Total P&L / Days) * 30.4 days per month
    const avgMonthly = (totalPnL / diffDays) * 30.42;
    return parseFloat(avgMonthly.toFixed(2));
  }, [closedTrades]);

  // Effective Monthly Growth for projection calculations
  const effectiveMonthlyProfit = useMemo(() => {
    if (projectionMode === 'simulation') {
      return simMonthlyProfit;
    }
    return historicalMonthlyPnL;
  }, [projectionMode, simMonthlyProfit, historicalMonthlyPnL]);

  // 6. Generate Projections over the next X months
  const monthlyProjections = useMemo(() => {
    const list = [];
    let runningBalance = currentBalance;
    
    // Month 0 (Now)
    list.push({
      monthIndex: 0,
      label: 'Sekarang',
      balance: runningBalance,
      growth: 0,
      percentOfGoal: Math.min(100, Math.max(0, (runningBalance / targetBalance) * 100))
    });

    for (let i = 1; i <= targetMonths; i++) {
      // Linear compound / add-on projection
      runningBalance += effectiveMonthlyProfit;
      const pct = Math.min(100, Math.max(0, (runningBalance / targetBalance) * 100));

      list.push({
        monthIndex: i,
        label: `Bulan ${i}`,
        balance: parseFloat(runningBalance.toFixed(2)),
        growth: effectiveMonthlyProfit * i,
        percentOfGoal: parseFloat(pct.toFixed(1))
      });
    }

    return list;
  }, [currentBalance, targetMonths, effectiveMonthlyProfit, targetBalance]);

  // Time estimate to reach the target balance
  const monthsToTargetEstimate = useMemo(() => {
    const gap = targetBalance - currentBalance;
    if (gap <= 0) return 0; // Already reached!
    if (effectiveMonthlyProfit <= 0) return Infinity; // Will never reach with current negative/zero performance

    return parseFloat((gap / effectiveMonthlyProfit).toFixed(1));
  }, [currentBalance, targetBalance, effectiveMonthlyProfit]);

  // Progress calculations
  const currentProgressPercent = useMemo(() => {
    if (targetBalance <= 0) return 0;
    return Math.min(100, Math.max(0, (currentBalance / targetBalance) * 100));
  }, [currentBalance, targetBalance]);

  const targetGap = useMemo(() => {
    return Math.max(0, targetBalance - currentBalance);
  }, [targetBalance, currentBalance]);

  return (
    <div className="bg-slate-900/40 rounded-3xl p-6 border border-slate-800/80 backdrop-blur-md mb-8" id="goal-roadmap-section">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-5 border-b border-slate-855/40">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold tracking-wider uppercase mb-2 text-indigo-300">
            <Compass size={11} className="text-indigo-400" />
            Financial Target & Goal Roadmap
          </div>
          <h3 className="text-lg font-bold font-display text-slate-100 tracking-tight flex items-center gap-2">
            Peta Jalan & Proyeksi Target Trading
          </h3>
          <p className="text-slate-400 text-xs mt-1">
            Tetapkan sasaran finansial jangka panjang dan pantau proyeksi waktu pencapaian berdasarkan laju rata-rata pertumbuhan portofolio riil atau simulasi Anda.
          </p>
        </div>

        <button
          onClick={() => setShowConfig(!showConfig)}
          className={`px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
            showConfig 
              ? 'bg-indigo-600 text-white border-indigo-500 shadow-md' 
              : 'bg-slate-950 hover:bg-slate-900 text-slate-300 border-slate-800'
          }`}
        >
          <Sliders size={14} />
          <span>Atur Target Jurnal</span>
        </button>
      </div>

      {/* Interactive Settings Collapsible Panel */}
      <AnimatePresence>
        {showConfig && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-slate-900 mb-6 pb-5"
          >
            <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-900/60 grid grid-cols-1 md:grid-cols-3 gap-5">
              
              {/* Setting 1: Target Balance */}
              <div>
                <label className="block text-slate-300 text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Target size={12} className="text-indigo-400" />
                  Target Saldo Akhir ({currency})
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-500 font-mono">
                    {currency}
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={targetBalance || ''}
                    onChange={(e) => setTargetBalance(Math.max(1, parseFloat(e.target.value) || 1))}
                    className="w-full pl-12 pr-3.5 py-2.5 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-100 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono font-extrabold"
                  />
                </div>
                <span className="text-[9px] text-slate-500 mt-1.5 block">
                  Nominal portofolio sasaran utama yang ingin Anda capai di masa depan.
                </span>
              </div>

              {/* Setting 2: Time Horizon (Months) */}
              <div>
                <label className="block text-slate-300 text-[10px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Calendar size={12} className="text-indigo-400" />
                  Rentang Waktu (Horizon Bulan)
                </label>
                <select
                  value={targetMonths}
                  onChange={(e) => setTargetMonths(parseInt(e.target.value, 10))}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-100 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                >
                  <option value={3}>3 Bulan</option>
                  <option value={6}>6 Bulan</option>
                  <option value={12}>12 Bulan (1 Tahun)</option>
                  <option value={18}>18 Bulan</option>
                  <option value={24}>24 Bulan (2 Tahun)</option>
                  <option value={36}>36 Bulan (3 Tahun)</option>
                </select>
                <span className="text-[9px] text-slate-500 mt-1.5 block">
                  Batas waktu ideal untuk melacak pencapaian dan laju perkembangan bulanan.
                </span>
              </div>

              {/* Setting 3: Projection Mode & Simulasi P&L */}
              <div className="space-y-3">
                <label className="block text-slate-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <Sliders size={12} className="text-indigo-400" />
                  Mode Proyeksi & Pertumbuhan
                </label>
                
                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-850">
                  <button
                    onClick={() => setProjectionMode('historical')}
                    className={`flex-1 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                      projectionMode === 'historical'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Kinerja Riil Jurnal
                  </button>
                  <button
                    onClick={() => setProjectionMode('simulation')}
                    className={`flex-1 py-1.5 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                      projectionMode === 'simulation'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Simulasi Kustom
                  </button>
                </div>

                {projectionMode === 'simulation' && (
                  <div className="relative mt-2">
                    <span className="absolute left-3 top-2 text-[10px] font-bold text-slate-500 font-mono">
                      + {currency}
                    </span>
                    <input
                      type="number"
                      value={simMonthlyProfit || ''}
                      onChange={(e) => setSimMonthlyProfit(parseFloat(e.target.value) || 0)}
                      className="w-full pl-14 pr-3 py-1.5 bg-slate-950 border border-slate-850 rounded-lg text-[11px] text-slate-100 focus:outline-hidden focus:border-indigo-500 font-mono font-bold"
                      placeholder="Target Profit / Bulan"
                    />
                  </div>
                )}
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid: Statistics & Performance Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        
        {/* Metric 1: Current Portfolio */}
        <div className="bg-slate-950/40 p-4.5 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Saldo Portofolio Saat Ini</span>
            <span className="text-lg font-black font-mono tracking-tight text-slate-200 block">
              {formatCurrency(currentBalance, currency)}
            </span>
          </div>
          <div className="mt-3.5 pt-2 border-t border-slate-900/60 text-[10px] text-slate-500 flex items-center justify-between font-mono font-semibold">
            <span>Mulai: {formatCurrency(startingBalance, currency)}</span>
            <span className={`flex items-center gap-0.5 ${currentBalance >= startingBalance ? 'text-emerald-400' : 'text-rose-400'}`}>
              {currentBalance >= startingBalance ? '+' : ''}{(((currentBalance - startingBalance) / startingBalance) * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Metric 2: Financial Target */}
        <div className="bg-slate-950/40 p-4.5 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block flex items-center gap-1">
              <Target size={11} className="text-indigo-400" />
              Sasaran Saldo (Target)
            </span>
            <span className="text-lg font-black font-mono tracking-tight text-indigo-400 block">
              {formatCurrency(targetBalance, currency)}
            </span>
          </div>
          <div className="mt-3.5 pt-2 border-t border-slate-900/60 text-[10px] text-slate-500 flex items-center justify-between font-semibold">
            <span>Sisa Gap:</span>
            <span className="font-mono text-slate-300 font-bold">{formatCurrency(targetGap, currency)}</span>
          </div>
        </div>

        {/* Metric 3: Projected Monthly Profit */}
        <div className="bg-slate-950/40 p-4.5 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {projectionMode === 'historical' ? 'Laju Profit Bulanan (Riil)' : 'Profit Bulanan (Simulasi)'}
            </span>
            <span className={`text-lg font-black font-mono tracking-tight block ${effectiveMonthlyProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {effectiveMonthlyProfit >= 0 ? '+' : ''}{formatCurrency(effectiveMonthlyProfit, currency)}
            </span>
          </div>
          <div className="mt-3.5 pt-2 border-t border-slate-900/60 text-[10px] text-slate-500 flex items-center justify-between font-semibold">
            <span>Basis Perhitungan:</span>
            <span className="text-indigo-300 text-[10px] uppercase font-bold">
              {projectionMode === 'historical' ? 'Historis Jurnal' : 'Model Simulasi'}
            </span>
          </div>
        </div>

        {/* Metric 4: Estimated Timeframe to Achieve */}
        <div className="bg-slate-950/40 p-4.5 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block flex items-center gap-1">
              <Clock size={11} className="text-indigo-400" />
              Estimasi Waktu Pencapaian
            </span>
            <span className="text-lg font-black font-display tracking-tight text-amber-400 block">
              {currentBalance >= targetBalance ? (
                <span className="text-emerald-400 font-black">Target Tercapai! ✓</span>
              ) : monthsToTargetEstimate === Infinity ? (
                <span className="text-rose-400 text-xs font-bold flex items-center gap-1 leading-none mt-1">
                  <AlertCircle size={14} /> Tidak Terproyeksi (Profit ≤ 0)
                </span>
              ) : (
                `${monthsToTargetEstimate} Bulan`
              )}
            </span>
          </div>
          <div className="mt-3.5 pt-2 border-t border-slate-900/60 text-[10px] text-slate-500 flex items-center justify-between font-semibold">
            <span>Batas Waktu Target:</span>
            <span className="text-slate-300 font-bold">{targetMonths} Bulan</span>
          </div>
        </div>

      </div>

      {/* Target Progress Bar block */}
      <div className="bg-slate-950/30 p-5 rounded-2xl border border-slate-900/60 mb-6">
        <div className="flex justify-between items-center text-xs font-bold mb-2">
          <span className="text-slate-300 flex items-center gap-1.5">
            <PiggyBank size={14} className="text-indigo-400" />
            Kemajuan Portofolio Menuju Sasaran
          </span>
          <span className="text-indigo-400 font-mono font-black">{currentProgressPercent.toFixed(1)}%</span>
        </div>
        <div className="w-full bg-slate-950 rounded-full h-3.5 overflow-hidden border border-slate-800/40 p-0.5">
          <div 
            className="h-2 rounded-full bg-gradient-to-r from-indigo-600 via-indigo-500 to-emerald-400 shadow-[0_0_8px_rgba(99,102,241,0.3)] transition-all duration-500"
            style={{ width: `${currentProgressPercent}%` }}
          />
        </div>
        <div className="flex justify-between items-center text-[10px] text-slate-500 mt-2 font-semibold">
          <span>{formatCurrency(currentBalance, currency)}</span>
          <span className="italic">Sisa {currentProgressPercent >= 100 ? '0%' : `${(100 - currentProgressPercent).toFixed(1)}% lagi`}</span>
          <span>{formatCurrency(targetBalance, currency)}</span>
        </div>
      </div>

      {/* Timeline List / Month-by-Month Projection & Area Chart Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* CHART PROJECTION VISUALIZER (Left / 7 cols) */}
        <div className="lg:col-span-7 bg-slate-950/40 p-5 rounded-2xl border border-slate-900/60 flex flex-col justify-between min-h-[300px]">
          <div>
            <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <BarChart3 size={14} className="text-indigo-400" />
              Kurva Proyeksi Pertumbuhan Akun
            </h4>
            <p className="text-[10px] text-slate-500 mb-4 leading-normal">
              Grafik laju pertumbuhan linear saldo Anda di masa depan dengan target baseline horizontal sebagai batas keberhasilan.
            </p>
          </div>

          <div className="h-56 w-full select-none">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyProjections}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="projectionArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#0f172a" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  stroke="#475569" 
                  fontSize={10} 
                  fontWeight="bold"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="#475569" 
                  fontSize={9} 
                  fontWeight="bold"
                  tickLine={false}
                  axisLine={false}
                  domain={[
                    (dataMin: number) => Math.floor(dataMin * 0.95),
                    (dataMax: number) => Math.ceil(Math.max(targetBalance, dataMax) * 1.05)
                  ]}
                  tickFormatter={(val) => {
                    if (val >= 1000000) return `${(val / 1000000).toFixed(0)}M`;
                    if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
                    return String(val);
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    border: '1px solid #1e293b',
                    borderRadius: '12px',
                    fontFamily: 'Inter, sans-serif'
                  }}
                  labelStyle={{ color: '#94a3b8', fontSize: '10px', fontWeight: 'bold' }}
                  itemStyle={{ color: '#e2e8f0', fontSize: '11px', padding: '1px 0' }}
                  formatter={(val: any) => [formatCurrency(val, currency), 'Proyeksi Saldo']}
                />
                {/* Horizontal target baseline */}
                <Area 
                  type="monotone" 
                  dataKey="balance" 
                  stroke="#6366f1" 
                  strokeWidth={2.5}
                  fillOpacity={1} 
                  fill="url(#projectionArea)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-slate-900 mt-2 text-[10px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
              Proyeksi Akun
            </span>
            <span className="italic text-[9px] text-slate-500">
              *Asumsi tingkat profitabilitas konstan per bulan.
            </span>
          </div>
        </div>

        {/* MILESTONES & ADVISORY ROADMAP (Right / 5 cols) */}
        <div className="lg:col-span-5 bg-slate-950/40 p-5 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
          <div>
            <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Flag size={14} className="text-indigo-400" />
              Pencapaian Milestones & Rencana Aksi
            </h4>

            {/* Vertical Milestones Timeline */}
            <div className="space-y-4 max-h-72 overflow-y-auto pr-1.5 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-slate-950/20">
              
              {/* Milestone 1: Start (Current) */}
              <div className="flex gap-3 items-start relative">
                <div className="absolute left-3 top-6 bottom-0 w-0.5 bg-slate-800/60" />
                <div className="p-1 bg-indigo-500/10 border border-indigo-500/30 rounded-full text-indigo-400 shrink-0 z-10">
                  <CheckCircle2 size={14} className="text-indigo-400" />
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-slate-200">Start (Sekarang)</span>
                    <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded-md font-mono">
                      {currentProgressPercent.toFixed(0)}% Capai
                    </span>
                  </div>
                  <p className="text-slate-400 text-[10px] font-mono">{formatCurrency(currentBalance, currency)}</p>
                </div>
              </div>

              {/* Milestone 2: 25% Goal Milestone */}
              <div className="flex gap-3 items-start relative">
                <div className="absolute left-3 top-6 bottom-0 w-0.5 bg-slate-800/60" />
                <div className={`p-1 rounded-full shrink-0 z-10 ${
                  currentProgressPercent >= 25 
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' 
                    : 'bg-slate-900 border border-slate-800 text-slate-500'
                }`}>
                  <Award size={14} />
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`font-extrabold ${currentProgressPercent >= 25 ? 'text-slate-200' : 'text-slate-500'}`}>
                      Seperempat Perjalanan (25%)
                    </span>
                    {currentProgressPercent >= 25 && (
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-md">
                        Tercapai! ✓
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-[10px] font-mono">Target Sasaran: {formatCurrency(targetBalance * 0.25, currency)}</p>
                </div>
              </div>

              {/* Milestone 3: 50% Halfway Milestone */}
              <div className="flex gap-3 items-start relative">
                <div className="absolute left-3 top-6 bottom-0 w-0.5 bg-slate-800/60" />
                <div className={`p-1 rounded-full shrink-0 z-10 ${
                  currentProgressPercent >= 50 
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' 
                    : 'bg-slate-900 border border-slate-800 text-slate-500'
                }`}>
                  <Zap size={14} />
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`font-extrabold ${currentProgressPercent >= 50 ? 'text-slate-200' : 'text-slate-500'}`}>
                      Setengah Jalan (50%)
                    </span>
                    {currentProgressPercent >= 50 && (
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded-md">
                        Tercapai! ✓
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-[10px] font-mono">Target Sasaran: {formatCurrency(targetBalance * 0.5, currency)}</p>
                </div>
              </div>

              {/* Milestone 4: End Target Horizon Goal */}
              <div className="flex gap-3 items-start relative">
                <div className={`p-1 rounded-full shrink-0 z-10 ${
                  currentProgressPercent >= 100 
                    ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' 
                    : 'bg-slate-900 border border-slate-800 text-slate-500 animate-pulse-subtle'
                }`}>
                  <Flag size={14} className={currentProgressPercent >= 100 ? 'text-emerald-400' : 'text-indigo-400'} />
                </div>
                <div className="text-xs space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`font-extrabold ${currentProgressPercent >= 100 ? 'text-emerald-400 font-bold' : 'text-slate-300'}`}>
                      Puncak Target Finansial (100%)
                    </span>
                  </div>
                  <p className="text-slate-400 text-[10px] font-mono">Target Saldo Akhir: {formatCurrency(targetBalance, currency)}</p>
                </div>
              </div>

            </div>
          </div>

          {/* Action guidance notice based on projection math */}
          <div className="mt-5 pt-4 border-t border-slate-900 bg-indigo-500/5 p-3 rounded-xl border border-indigo-500/10 text-[10px] text-slate-400 space-y-1.5">
            <span className="font-extrabold text-slate-200 block uppercase tracking-wide text-[9px] flex items-center gap-1.5">
              <Sparkles size={11} className="text-indigo-400" />
              Saran & Rencana Aksi Akselerasi:
            </span>
            {currentBalance >= targetBalance ? (
              <p className="leading-relaxed text-emerald-400">
                Luar biasa! Saldo portofolio Anda saat ini telah mencapai target finansial. Segera tetapkan target baru atau tarik profit Anda untuk menikmati hasil kedisiplinan Anda.
              </p>
            ) : effectiveMonthlyProfit <= 0 ? (
              <p className="leading-relaxed">
                Profitabilitas bulanan Anda saat ini bernilai negatif atau nol. Fokuslah pada <strong>meningkatkan Win Rate strategi</strong> dan <strong>rasio Risk-Reward</strong> di atas 1:2 sebelum memproyeksikan target saldo jangka panjang.
              </p>
            ) : monthsToTargetEstimate <= targetMonths ? (
              <p className="leading-relaxed">
                Anda berada di jalur cepat! Kinerja rata-rata Anda saat ini diproyeksikan mencapai sasaran dalam <strong>{monthsToTargetEstimate} bulan</strong> (lebih cepat dari target {targetMonths} bulan). Pertahankan konsistensi dan hindari over-trading!
              </p>
            ) : (
              <p className="leading-relaxed">
                Laju pertumbuhan Anda saat ini butuh waktu sekitar <strong>{monthsToTargetEstimate} bulan</strong> untuk mencapai target. Untuk mengejar batas target {targetMonths} bulan, pertimbangkan untuk meningkatkan laju keuntungan bulanan Anda menjadi minimal <strong>{formatCurrency(targetGap / targetMonths, currency)} / bulan</strong> dengan meningkatkan kualitas eksekusi setup terbaik Anda.
              </p>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
