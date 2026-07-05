/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Target, 
  Award,
  Percent
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TradingStats, Trade } from '../types';
import { formatCurrency } from '../utils';

interface StatsGridProps {
  stats: TradingStats;
  currency: 'IDR' | 'USD';
  trades: Trade[];
  dailyTarget: number;
  onDailyTargetChange: (target: number) => void;
}

export default function StatsGrid({ stats, currency, trades, dailyTarget, onDailyTargetChange }: StatsGridProps) {
  const isProfit = stats.totalPnL >= 0;

  // Calculate today's closed trades total P&L
  const todayStr = React.useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const todayPnL = React.useMemo(() => {
    return trades
      .filter((t) => t.date === todayStr && t.status !== 'OPEN')
      .reduce((sum, t) => sum + t.pnl, 0);
  }, [trades, todayStr]);

  // Calculate percentage of target achieved
  const progressPercent = React.useMemo(() => {
    if (dailyTarget <= 0) return 0;
    const pct = (todayPnL / dailyTarget) * 100;
    return Math.min(100, Math.max(0, pct));
  }, [todayPnL, dailyTarget]);

  const displayPercent = React.useMemo(() => {
    if (dailyTarget <= 0) return '0.0';
    return ((todayPnL / dailyTarget) * 100).toFixed(1);
  }, [todayPnL, dailyTarget]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 mb-8">
      {/* CARD 1: TOTAL P&L */}
      <motion.div 
        layout
        className="relative overflow-hidden bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between transition-all duration-300 hover:border-slate-700/80 hover:shadow-lg hover:shadow-indigo-500/5 group"
      >
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-emerald-500/0 via-indigo-500/30 to-indigo-500/0" />
        
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Total Profit & Loss</p>
            <div className="overflow-hidden h-8 flex items-center">
              <AnimatePresence mode="popLayout">
                <motion.h3 
                  key={`${stats.totalPnL}-${currency}`}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25 }}
                  className={`text-2xl font-bold font-display tracking-tight ${isProfit ? 'text-emerald-400 drop-shadow-[0_0_12px_rgba(16,185,129,0.15)]' : 'text-rose-400 drop-shadow-[0_0_12px_rgba(244,63,94,0.15)]'}`}
                >
                  {formatCurrency(stats.totalPnL, currency)}
                </motion.h3>
              </AnimatePresence>
            </div>
          </div>
          <div className={`p-2.5 rounded-xl transition-all duration-300 group-hover:scale-110 ${isProfit ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
            {isProfit ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
          </div>
        </div>
        
        <div className="mt-4 pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium">Status Performa</span>
          <span className={`font-semibold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full ${isProfit ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'}`}>
            {isProfit ? 'Profitabel' : 'Merugi'}
          </span>
        </div>
      </motion.div>

      {/* CARD 2: WIN RATE */}
      <motion.div 
        layout
        className="relative overflow-hidden bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between transition-all duration-300 hover:border-slate-700/80 hover:shadow-lg hover:shadow-indigo-500/5 group"
      >
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-indigo-500/0 via-indigo-500/30 to-indigo-500/0" />
        
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Win Rate</p>
            <div className="overflow-hidden h-8 flex items-center">
              <AnimatePresence mode="popLayout">
                <motion.h3 
                  key={stats.winRate}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25 }}
                  className="text-2xl font-bold font-display tracking-tight text-slate-100 drop-shadow-[0_0_12px_rgba(99,102,241,0.15)]"
                >
                  {stats.winRate}%
                </motion.h3>
              </AnimatePresence>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 transition-all duration-300 group-hover:scale-110">
            <Percent size={18} />
          </div>
        </div>
        
        {/* Progress Bar for Win Rate */}
        <div className="mt-1">
          <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${stats.winRate}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="bg-gradient-to-r from-indigo-600 to-indigo-400 h-1.5 rounded-full" 
            />
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium">Rasio Menang / Kalah</span>
          <span className="text-indigo-300 font-semibold font-mono">
            {stats.totalWins}W <span className="text-slate-500 font-sans">-</span> {stats.totalLosses}L
          </span>
        </div>
      </motion.div>

      {/* CARD 3: TARGET PROFIT HARIAN */}
      <motion.div 
        layout
        className={`relative overflow-hidden bg-slate-900/40 rounded-2xl p-6 border backdrop-blur-md flex flex-col justify-between transition-all duration-300 hover:shadow-lg group ${
          todayPnL >= dailyTarget && dailyTarget > 0
            ? 'border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.15)] hover:border-emerald-400/80 hover:shadow-[0_0_25px_rgba(16,185,129,0.25)]'
            : 'border-slate-800/80 hover:border-slate-700/80 hover:shadow-indigo-500/5'
        }`}
      >
        <div className={`absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r ${
          todayPnL >= dailyTarget && dailyTarget > 0
            ? 'from-emerald-500/0 via-emerald-500/50 to-emerald-500/0'
            : 'from-indigo-500/0 via-indigo-500/30 to-indigo-500/0'
        }`} />

        {todayPnL >= dailyTarget && dailyTarget > 0 && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl z-0">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-transparent opacity-50" />
            {/* Sparkles / Ambient particles */}
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute bg-emerald-400/30 rounded-full"
                style={{
                  width: Math.random() * 5 + 3,
                  height: Math.random() * 5 + 3,
                  left: `${Math.random() * 80 + 10}%`,
                  bottom: `-10px`,
                }}
                animate={{
                  y: [-10, -120 - Math.random() * 60],
                  x: [0, (Math.random() - 0.5) * 40],
                  opacity: [0, 1, 0],
                }}
                transition={{
                  duration: Math.random() * 3 + 2.5,
                  repeat: Infinity,
                  delay: Math.random() * 2,
                }}
              />
            ))}
          </div>
        )}
        
        <div className="flex justify-between items-start mb-4 relative z-10">
          <div className="w-full mr-2">
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Target Profit Harian</p>
            <div className={`flex items-center gap-1.5 mt-1 bg-slate-950/80 border focus-within:border-indigo-500/80 rounded-xl px-2.5 py-1 transition-all ${
              todayPnL >= dailyTarget && dailyTarget > 0 ? 'border-emerald-500/40 focus-within:border-emerald-500' : 'border-slate-800'
            }`}>
              <span className={`text-xs font-bold font-mono ${
                todayPnL >= dailyTarget && dailyTarget > 0 ? 'text-emerald-400' : 'text-indigo-400'
              }`}>{currency === 'USD' ? '$' : 'Rp'}</span>
              <input
                type="number"
                min="0"
                step="any"
                value={dailyTarget || ''}
                onChange={(e) => onDailyTargetChange(Number(e.target.value) || 0)}
                className="w-full bg-transparent border-0 outline-hidden text-slate-100 font-bold font-mono text-xs p-0 focus:ring-0 placeholder-slate-600"
                placeholder="Target"
              />
            </div>
            
            {/* Quick presets pills */}
            <div className="flex flex-wrap gap-1 mt-1.5">
              {(currency === 'USD' ? [25, 50, 100, 250] : [250000, 500000, 1000000, 2500000]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onDailyTargetChange(preset)}
                  className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-semibold transition-all border cursor-pointer ${
                    dailyTarget === preset
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                      : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border-slate-800/80 hover:border-slate-700/60'
                  }`}
                >
                  {currency === 'USD' ? `$${preset}` : `${preset >= 1000000 ? `${preset / 1000000}JT` : `${preset / 1000}k`}`}
                </button>
              ))}
            </div>
          </div>
          <div className={`p-2.5 rounded-xl border transition-all duration-300 group-hover:scale-110 shrink-0 ${
            todayPnL >= dailyTarget && dailyTarget > 0
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
              : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
          }`}>
            <Target size={18} className={todayPnL >= dailyTarget && dailyTarget > 0 ? 'animate-pulse' : ''} />
          </div>
        </div>
        
        {/* Progress Bar for Daily Target */}
        <div className="mt-1 relative z-10">
          <div className="flex justify-between text-[10px] mb-1 font-semibold">
            <span className={todayPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              Hari Ini: {formatCurrency(todayPnL, currency)}
            </span>
            <span className={todayPnL >= dailyTarget && dailyTarget > 0 ? 'text-emerald-400 font-bold' : 'text-indigo-400 font-mono'}>
              {todayPnL >= dailyTarget && dailyTarget > 0 ? '100%+' : `${displayPercent}%`}
            </span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className={`h-1.5 rounded-full ${
                todayPnL >= dailyTarget && dailyTarget > 0
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                  : todayPnL < 0
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-indigo-600 to-indigo-400'
              }`} 
            />
          </div>
          
          {dailyTarget > 0 && todayPnL < dailyTarget && (
            <div className="text-[9px] text-slate-400 mt-1.5 font-medium flex justify-between items-center">
              <span>Sisa target hari ini:</span>
              <span className="font-mono text-indigo-400 font-extrabold">{formatCurrency(dailyTarget - todayPnL, currency)}</span>
            </div>
          )}
        </div>

        <div className="mt-4 pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs relative z-10">
          <span className="text-slate-400 font-medium">Pencapaian Target</span>
          {todayPnL >= dailyTarget && dailyTarget > 0 ? (
            <span className="font-bold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.2)]">
              Tercapai 🎯
            </span>
          ) : todayPnL < 0 ? (
            <span className="font-bold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
              Loss Hari Ini
            </span>
          ) : (
            <span className="font-bold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              Mengejar Target
            </span>
          )}
        </div>
      </motion.div>

      {/* CARD 4: PROFIT FACTOR */}
      <motion.div 
        layout
        className="relative overflow-hidden bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between transition-all duration-300 hover:border-slate-700/80 hover:shadow-lg hover:shadow-indigo-500/5 group"
      >
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-amber-500/0 via-amber-500/20 to-amber-500/0" />
        
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Profit Factor</p>
            <div className="overflow-hidden h-8 flex items-center">
              <AnimatePresence mode="popLayout">
                <motion.h3 
                  key={stats.profitFactor}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25 }}
                  className="text-2xl font-bold font-display tracking-tight text-slate-100"
                >
                  {stats.profitFactor}
                </motion.h3>
              </AnimatePresence>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 transition-all duration-300 group-hover:scale-110">
            <Award size={18} />
          </div>
        </div>
        
        <div className="mt-4 pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium">Kualitas R/R</span>
          <span className={`font-semibold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
            stats.profitFactor >= 1.5 
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
              : stats.profitFactor >= 1.0 
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}>
            {stats.profitFactor >= 1.5 ? 'Sangat Baik' : stats.profitFactor >= 1.0 ? 'Moderat' : 'Butuh Evaluasi'}
          </span>
        </div>
      </motion.div>

      {/* CARD 5: TRADES OVERVIEW */}
      <motion.div 
        layout
        className="relative overflow-hidden bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between transition-all duration-300 hover:border-slate-700/80 hover:shadow-lg hover:shadow-indigo-500/5 group"
      >
        <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-sky-500/0 via-sky-500/20 to-sky-500/0" />
        
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Total Trades</p>
            <div className="overflow-hidden h-8 flex items-center">
              <AnimatePresence mode="popLayout">
                <motion.h3 
                  key={stats.totalTrades}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ type: "spring", stiffness: 300, damping: 25 }}
                  className="text-2xl font-bold font-display tracking-tight text-slate-100"
                >
                  {stats.totalTrades}
                </motion.h3>
              </AnimatePresence>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20 transition-all duration-300 group-hover:scale-110">
            <Activity size={18} />
          </div>
        </div>
        
        <div className="mt-4 pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse shadow-[0_0_8px_#0ea5e9]" />
            <span className="font-medium">{stats.totalOpen} Terbuka</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-600" />
            <span className="font-medium">{stats.totalTrades - stats.totalOpen} Ditutup</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
