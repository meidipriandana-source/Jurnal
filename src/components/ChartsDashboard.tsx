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
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { 
  CalendarDays, 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  BarChart3, 
  LineChart,
  Calendar,
  Percent,
  Award,
  Tag,
  Target
} from 'lucide-react';
import { Trade } from '../types';
import { formatCurrency } from '../utils';
import PeakHoursHeatmap from './PeakHoursHeatmap';

interface ChartsDashboardProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

export default function ChartsDashboard({ trades: allTrades, currency }: ChartsDashboardProps) {
  const [activeTab, setActiveTab] = useState<'individual' | 'daily' | 'monthly'>('individual');
  const [dateRange, setDateRange] = useState<string>('ALL');

  // Filter trades based on selected date range
  const trades = useMemo(() => {
    if (dateRange === 'ALL') return allTrades;
    return allTrades.filter((t) => {
      if (!t.date) return false;
      const tradeDate = new Date(t.date);
      if (isNaN(tradeDate.getTime())) return false;
      
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      const diffTime = today.getTime() - tradeDate.getTime();
      const diffDays = diffTime / (1000 * 60 * 60 * 24);
      
      if (dateRange === 'WEEKLY') {
        return diffDays >= 0 && diffDays <= 7;
      }
      if (dateRange === 'MONTHLY') {
        return diffDays >= 0 && diffDays <= 30;
      }
      if (dateRange === 'YEARLY') {
        return diffDays >= 0 && diffDays <= 365;
      }
      return true;
    });
  }, [allTrades, dateRange]);

  // Find years available in trades
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    trades.forEach(t => {
      if (t.date) {
        const yr = new Date(t.date).getFullYear();
        if (!isNaN(yr)) {
          years.add(yr);
        }
      }
    });
    if (years.size === 0) {
      years.add(new Date().getFullYear());
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [trades]);

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    // Default to current calendar year
    const currentYear = new Date().getFullYear();
    return currentYear;
  });

  // Keep selectedYear synced with available years if it changes and isn't available
  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedYear]);

  // Aggregate monthly performance summary for the selected year
  const monthlySummaryData = useMemo(() => {
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    return monthNames.map((monthName, index) => {
      // Filter closed trades in this month and selectedYear
      const monthTrades = trades.filter((t) => {
        if (t.status === 'OPEN') return false;
        const d = new Date(t.date);
        return d.getFullYear() === selectedYear && d.getMonth() === index;
      });

      const totalPnL = monthTrades.reduce((sum, t) => sum + t.pnl, 0);
      const totalTrades = monthTrades.length;
      const wins = monthTrades.filter(t => t.status === 'WIN').length;
      const losses = monthTrades.filter(t => t.status === 'LOSS').length;
      const winRate = (wins + losses) > 0 ? (wins / (wins + losses)) * 100 : 0;

      return {
        monthIndex: index,
        monthName,
        shortMonthName: monthName.substring(0, 3),
        totalPnL: parseFloat(totalPnL.toFixed(2)),
        totalTrades,
        wins,
        losses,
        winRate: parseFloat(winRate.toFixed(2)),
        hasData: totalTrades > 0
      };
    });
  }, [trades, selectedYear]);

  // Annual statistics for the selected year
  const annualStats = useMemo(() => {
    const yearTrades = trades.filter((t) => {
      if (t.status === 'OPEN') return false;
      return new Date(t.date).getFullYear() === selectedYear;
    });

    const totalPnL = yearTrades.reduce((sum, t) => sum + t.pnl, 0);
    const totalTrades = yearTrades.length;
    const wins = yearTrades.filter(t => t.status === 'WIN').length;
    const losses = yearTrades.filter(t => t.status === 'LOSS').length;
    const winRate = (wins + losses) > 0 ? (wins / (wins + losses)) * 100 : 0;

    // Best and worst month calculation
    const monthPnLs = Array.from({ length: 12 }, (_, index) => {
      const monthTrades = yearTrades.filter(t => new Date(t.date).getMonth() === index);
      const pnl = monthTrades.reduce((sum, t) => sum + t.pnl, 0);
      return { index, pnl, count: monthTrades.length };
    });

    const activeMonths = monthPnLs.filter(m => m.count > 0);
    let bestMonth = null;
    let worstMonth = null;

    if (activeMonths.length > 0) {
      bestMonth = activeMonths.reduce((best, cur) => cur.pnl > best.pnl ? cur : best, activeMonths[0]);
      worstMonth = activeMonths.reduce((worst, cur) => cur.pnl < worst.pnl ? cur : worst, activeMonths[0]);
    }

    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    return {
      totalPnL: parseFloat(totalPnL.toFixed(2)),
      totalTrades,
      wins,
      losses,
      winRate: parseFloat(winRate.toFixed(2)),
      bestMonthName: bestMonth !== null ? monthNames[bestMonth.index] : '-',
      bestMonthPnL: bestMonth !== null ? bestMonth.pnl : 0,
      worstMonthName: worstMonth !== null ? monthNames[worstMonth.index] : '-',
      worstMonthPnL: worstMonth !== null ? worstMonth.pnl : 0,
    };
  }, [trades, selectedYear]);

  // Sort trades chronologically to calculate cumulative P&L
  const cumulativeData = useMemo(() => {
    const sorted = [...trades].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let currentPnL = 0;
    return sorted.map((t, idx) => {
      currentPnL += t.pnl;
      return {
        tradeNum: `T-${idx + 1}`,
        date: t.date,
        pnl: parseFloat(currentPnL.toFixed(2)),
        rawPnl: t.pnl,
        symbol: t.symbol
      };
    });
  }, [trades]);

  // Group by date and calculate daily P&L and cumulative sum
  const dailyData = useMemo(() => {
    const groups: { [date: string]: { date: string; pnl: number; count: number } } = {};
    
    trades.forEach((t) => {
      if (t.status === 'OPEN') return; // Only closed trades have final P&L
      const dateStr = t.date;
      if (!groups[dateStr]) {
        groups[dateStr] = { date: dateStr, pnl: 0, count: 0 };
      }
      groups[dateStr].pnl += t.pnl;
      groups[dateStr].count += 1;
    });

    // Sort dates chronologically
    const sortedDates = Object.keys(groups).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    
    let cumulative = 0;
    return sortedDates.map((date) => {
      cumulative += groups[date].pnl;
      return {
        date,
        formattedDate: new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        pnl: parseFloat(groups[date].pnl.toFixed(2)),
        cumulativePnL: parseFloat(cumulative.toFixed(2)),
        count: groups[date].count
      };
    });
  }, [trades]);

  // Strategy performance data aggregation
  const strategyData = useMemo(() => {
    const map: { [strategy: string]: { strategy: string; profit: number; count: number } } = {};
    trades.forEach((t) => {
      if (t.status === 'OPEN') return; // Only closed trades have final P&L
      const strat = t.strategy || 'Umum';
      if (!map[strat]) {
        map[strat] = { strategy: strat, profit: 0, count: 0 };
      }
      map[strat].profit += t.pnl;
      map[strat].count += 1;
    });

    return Object.values(map)
      .map((item) => ({
        ...item,
        profit: parseFloat(item.profit.toFixed(2))
      }))
      .sort((a, b) => b.profit - a.profit);
  }, [trades]);

  // Tag-grouped performance metrics aggregation
  const tagPerformanceData = useMemo(() => {
    const map: {
      [tag: string]: {
        tag: string;
        profit: number;
        count: number;
        wins: number;
        losses: number;
        winPnL: number;
        lossPnL: number;
        winCount: number;
        lossCount: number;
      };
    } = {};

    trades.forEach((t) => {
      if (t.status === 'OPEN') return; // Only closed trades have final P&L
      const tradeTags = t.tags && Array.isArray(t.tags) && t.tags.length > 0 ? t.tags : [];
      
      tradeTags.forEach((rawTag) => {
        const tag = rawTag.trim();
        if (!tag) return;

        if (!map[tag]) {
          map[tag] = {
            tag,
            profit: 0,
            count: 0,
            wins: 0,
            losses: 0,
            winPnL: 0,
            lossPnL: 0,
            winCount: 0,
            lossCount: 0,
          };
        }

        const entry = map[tag];
        entry.count += 1;
        entry.profit += t.pnl;

        if (t.status === 'WIN') {
          entry.wins += 1;
          if (t.pnl > 0) {
            entry.winPnL += t.pnl;
            entry.winCount += 1;
          }
        } else if (t.status === 'LOSS') {
          entry.losses += 1;
          if (t.pnl < 0) {
            entry.lossPnL += Math.abs(t.pnl);
            entry.lossCount += 1;
          }
        }
      });
    });

    return Object.values(map)
      .map((entry) => {
        const winRate = entry.count > 0 ? (entry.wins / entry.count) * 100 : 0;
        const avgWin = entry.winCount > 0 ? entry.winPnL / entry.winCount : 0;
        const avgLoss = entry.lossCount > 0 ? entry.lossPnL / entry.lossCount : 0;
        
        let rrRatio = 0;
        let rrStr = '0.00';
        
        if (avgLoss > 0) {
          rrRatio = avgWin / avgLoss;
          rrStr = rrRatio.toFixed(2);
        } else if (avgWin > 0) {
          rrRatio = 99.9;
          rrStr = 'Hanya Win';
        } else {
          rrStr = 'N/A';
        }

        return {
          tag: entry.tag,
          profit: parseFloat(entry.profit.toFixed(2)),
          count: entry.count,
          wins: entry.wins,
          losses: entry.losses,
          winRate: parseFloat(winRate.toFixed(1)),
          rrRatio: parseFloat(rrRatio.toFixed(2)),
          rrStr,
          avgWin: parseFloat(avgWin.toFixed(2)),
          avgLoss: parseFloat(avgLoss.toFixed(2)),
        };
      })
      .sort((a, b) => b.profit - a.profit);
  }, [trades]);

  // Auto-detect trading strategies based on commonly used tags
  const detectedStrategies = useMemo(() => {
    // Exclude psychological/emotion words and market/asset descriptors
    const excludeList = new Set([
      'sabar', 'fomo', 'disiplin', 'overtrading', 'tenang', 'ragu', 'greed', 'fear', 
      'patience', 'disiplined', 'balas dendam', 'revenge', 'anxiety', 'marah', 'emosi', 'tenang',
      'forex', 'crypto', 'emas', 'saham', 'commodity', 'indeks', 'oil', 'gold', 'currency', 'pair', 'kripto',
      'win', 'loss', 'profit', 'cut loss', 'hold', 'buy', 'sell'
    ]);

    // Lowercase symbols of all trades
    const symbols = new Set(trades.map(t => t.symbol?.toLowerCase()).filter(Boolean));

    const map: {
      [strategy: string]: {
        name: string;
        profit: number;
        count: number;
        wins: number;
        losses: number;
        winPnL: number;
        lossPnL: number;
        winCount: number;
        lossCount: number;
        totalRoi: number;
      };
    } = {};

    trades.forEach((t) => {
      if (t.status === 'OPEN') return; // Only process closed trades for effectiveness

      const tradeTags = t.tags && Array.isArray(t.tags) ? t.tags : [];
      
      // Let's also check if t.strategy exists and is not 'Umum' or empty
      const candidateTags = [...tradeTags];
      if (t.strategy && t.strategy !== 'Umum' && t.strategy.trim() !== '') {
        candidateTags.push(t.strategy);
      }

      // Unique candidates for this single trade to avoid double counting the same trade for a strategy
      const uniqueCandidates = Array.from(new Set(
        candidateTags
          .map(tag => tag.trim())
          .filter(tag => {
            const lower = tag.toLowerCase();
            return lower.length > 1 && !excludeList.has(lower) && !symbols.has(lower);
          })
      ));

      uniqueCandidates.forEach((strategyName) => {
        if (!map[strategyName]) {
          map[strategyName] = {
            name: strategyName,
            profit: 0,
            count: 0,
            wins: 0,
            losses: 0,
            winPnL: 0,
            lossPnL: 0,
            winCount: 0,
            lossCount: 0,
            totalRoi: 0,
          };
        }

        const entry = map[strategyName];
        entry.count += 1;
        entry.profit += t.pnl;
        entry.totalRoi += t.roi || 0;

        if (t.status === 'WIN') {
          entry.wins += 1;
          if (t.pnl > 0) {
            entry.winPnL += t.pnl;
            entry.winCount += 1;
          }
        } else if (t.status === 'LOSS') {
          entry.losses += 1;
          if (t.pnl < 0) {
            entry.lossPnL += Math.abs(t.pnl);
            entry.lossCount += 1;
          }
        }
      });
    });

    return Object.values(map)
      .map((entry) => {
        const winRate = entry.count > 0 ? (entry.wins / entry.count) * 100 : 0;
        const avgWin = entry.winCount > 0 ? entry.winPnL / entry.winCount : 0;
        const avgLoss = entry.lossCount > 0 ? entry.lossPnL / entry.lossCount : 0;
        const avgRoi = entry.count > 0 ? entry.totalRoi / entry.count : 0;
        
        let rrRatio = 0;
        let rrStr = '0.00';
        
        if (avgLoss > 0) {
          rrRatio = avgWin / avgLoss;
          rrStr = rrRatio.toFixed(2);
        } else if (avgWin > 0) {
          rrRatio = 99.9;
          rrStr = 'Hanya Win';
        } else {
          rrStr = 'N/A';
        }

        // Calculate Profit Factor (Total Win P&L / Total Loss P&L)
        const profitFactor = entry.lossPnL > 0 ? entry.winPnL / entry.lossPnL : (entry.winPnL > 0 ? 99.9 : 0);

        // Efficiency Rating / Status
        let rating = 'Netral / Impas';
        let ratingColor = 'text-amber-400 bg-amber-500/10 border-amber-500/20';
        let ratingDesc = 'Hasil strategi mendekati titik impas. Disarankan untuk mengevaluasi parameter entri/keluar.';
        
        if (entry.count >= 2) {
          if (profitFactor >= 2.0 && winRate >= 60) {
            rating = 'Sangat Efektif (A+)';
            ratingColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
            ratingDesc = 'Sangat konsisten dengan win rate tinggi dan rasio risk/reward yang sangat sehat!';
          } else if (profitFactor >= 1.2 && winRate >= 45) {
            rating = 'Efektif (B)';
            ratingColor = 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
            ratingDesc = 'Strategi berjalan efektif dalam jangka menengah. Menghasilkan profit bersih yang stabil.';
          } else if (profitFactor < 0.9 && profitFactor > 0.4) {
            rating = 'Kurang Efektif (C)';
            ratingColor = 'text-rose-400 bg-rose-500/10 border-rose-500/20';
            ratingDesc = 'Tingkat kerugian mendominasi. Perlu memperbaiki timing entri atau batas stop loss Anda.';
          } else if (profitFactor <= 0.4 || winRate < 30) {
            rating = 'Sangat Berisiko (D)';
            ratingColor = 'text-red-500 bg-red-500/10 border-red-500/20';
            ratingDesc = 'Rasio kekalahan sangat tinggi. Sebaiknya hentikan sementara penggunaan strategi ini untuk backtest ulang.';
          }
        } else {
          rating = 'Data Terbatas';
          ratingColor = 'text-slate-400 bg-slate-800/20 border-slate-700/30';
          ratingDesc = 'Butuh minimal 2 transaksi tertutup untuk melakukan evaluasi performa strategi yang akurat.';
        }

        return {
          name: entry.name,
          profit: parseFloat(entry.profit.toFixed(2)),
          count: entry.count,
          wins: entry.wins,
          losses: entry.losses,
          winRate: parseFloat(winRate.toFixed(1)),
          rrRatio: parseFloat(rrRatio.toFixed(2)),
          rrStr,
          avgWin: parseFloat(avgWin.toFixed(2)),
          avgLoss: parseFloat(avgLoss.toFixed(2)),
          avgRoi: parseFloat(avgRoi.toFixed(2)),
          profitFactor: parseFloat(profitFactor.toFixed(2)),
          rating,
          ratingColor,
          ratingDesc
        };
      })
      .sort((a, b) => b.profit - a.profit); // Sort from highest profit to lowest
  }, [trades]);

  // Win/Loss distribution
  const winLossDistribution = useMemo(() => {
    const wins = trades.filter((t) => t.status === 'WIN').length;
    const losses = trades.filter((t) => t.status === 'LOSS').length;
    const open = trades.filter((t) => t.status === 'OPEN').length;

    return [
      { name: 'Menang (Win)', value: wins, color: '#10b981' },
      { name: 'Kalah (Loss)', value: losses, color: '#f43f5e' },
      { name: 'Terbuka (Open)', value: open, color: '#0ea5e9' }
    ].filter(item => item.value > 0);
  }, [trades]);

  // Custom tooltips with dark slate premium aesthetic
  const CustomPnLTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/90 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans">
          <p className="font-bold text-slate-300 font-display mb-1.5">Transaksi {data.tradeNum} ({data.date})</p>
          <div className="space-y-1">
            <p className="text-slate-400">Pair/Simbol: <span className="text-slate-100 font-mono font-medium">{data.symbol}</span></p>
            <p className="text-slate-400">Hasil: <span className={data.rawPnl >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>{formatCurrency(data.rawPnl, currency)}</span></p>
            <p className="text-slate-400 pt-1.5 mt-1 border-t border-slate-800/80">Akumulasi P&L: <span className="text-indigo-400 font-bold font-mono">{formatCurrency(data.pnl, currency)}</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomStrategyTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/90 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans">
          <p className="font-bold text-slate-300 font-display mb-1.5">Strategi: {data.strategy}</p>
          <div className="space-y-1">
            <p className="text-slate-400">Jumlah Trade: <span className="text-slate-100 font-medium">{data.count}</span></p>
            <p className="text-slate-400">Total Profit: <span className={data.profit >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>{formatCurrency(data.profit, currency)}</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomTagTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/90 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans">
          <p className="font-bold text-slate-300 font-display mb-1.5">Tag: {data.tag}</p>
          <div className="space-y-1">
            <p className="text-slate-400">Jumlah Trade: <span className="text-slate-100 font-medium">{data.count}</span></p>
            <p className="text-slate-400">Total Profit: <span className={data.profit >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>{formatCurrency(data.profit, currency)}</span></p>
            <p className="text-slate-400">Win Rate: <span className="text-indigo-400 font-semibold">{data.winRate}%</span></p>
            <p className="text-slate-400">Rasio R:R Rata-rata: <span className="text-amber-400 font-semibold">{data.rrStr}</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomDailyTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/90 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans">
          <p className="font-bold text-slate-300 font-display mb-1.5">Tanggal: {data.date}</p>
          <div className="space-y-1">
            <p className="text-slate-400">Jumlah Transaksi: <span className="text-slate-100 font-medium">{data.count}</span></p>
            <p className="text-slate-400">Hasil Bersih Harian: <span className={data.pnl >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>{formatCurrency(data.pnl, currency)}</span></p>
            <p className="text-slate-400 pt-1.5 mt-1 border-t border-slate-800/80">Akumulasi P&L Harian: <span className="text-indigo-400 font-bold font-mono">{formatCurrency(data.cumulativePnL, currency)}</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomMonthlyChartTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/90 border border-slate-800 backdrop-blur-md p-4 rounded-xl shadow-2xl text-xs font-sans">
          <p className="font-bold text-slate-300 font-display mb-1.5">Bulan: {data.monthName} {selectedYear}</p>
          <div className="space-y-1">
            <p className="text-slate-400">Total Transaksi: <span className="text-slate-100 font-medium">{data.totalTrades} ({data.wins}W - {data.losses}L)</span></p>
            <p className="text-slate-400">Hasil Bersih Bulanan: <span className={data.totalPnL >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>{formatCurrency(data.totalPnL, currency)}</span></p>
            <p className="text-slate-400">Win Rate: <span className="text-indigo-400 font-semibold">{data.winRate}%</span></p>
          </div>
        </div>
      );
    }
    return null;
  };

  if (allTrades.length === 0) {
    return (
      <div className="bg-slate-900/30 border border-dashed border-slate-800/80 rounded-2xl p-12 text-center mb-8 backdrop-blur-xs">
        <p className="text-slate-400 font-medium text-sm">Belum ada data visualisasi. Unggah file Excel atau tambahkan trade manual untuk melihat grafik analitik.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 mb-8">
      {/* TABS SWITCHER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/60 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">Tampilan Analitik</span>
          </div>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800/60 self-start">
            <button
              onClick={() => setActiveTab('individual')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'individual'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Activity size={13} />
              Per Transaksi
            </button>
            <button
              onClick={() => setActiveTab('daily')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'daily'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CalendarDays size={13} />
              Akumulasi Per Hari
            </button>
            <button
              onClick={() => setActiveTab('monthly')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'monthly'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calendar size={13} />
              Ringkasan Bulanan
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date Range Selector for Charts */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-xs font-medium">Rentang Analitik:</span>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 focus:outline-hidden focus:border-indigo-500 cursor-pointer"
            >
              <option value="ALL">Semua Waktu</option>
              <option value="WEEKLY">Rentang Mingguan</option>
              <option value="MONTHLY">Rentang Bulanan</option>
              <option value="YEARLY">Rentang Tahunan</option>
            </select>
          </div>

          {activeTab === 'daily' && dailyData.length > 0 && (
            <div className="text-[10px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold px-3 py-1.5 rounded-lg tracking-wider uppercase">
              Total {dailyData.length} Hari Trading Terbuku
            </div>
          )}
          {activeTab === 'monthly' && (
            <div className="text-[10px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold px-3 py-1.5 rounded-lg tracking-wider uppercase">
              Ringkasan Performa {selectedYear}
            </div>
          )}
        </div>
      </div>

      {trades.length === 0 ? (
        <div className="bg-slate-900/20 border border-dashed border-slate-800/60 rounded-2xl p-12 text-center backdrop-blur-xs">
          <p className="text-slate-400 font-medium text-xs">
            Tidak ada transaksi tercatat dalam rentang waktu yang dipilih ({dateRange === 'WEEKLY' ? '7 Hari Terakhir' : dateRange === 'MONTHLY' ? '30 Hari Terakhir' : '365 Hari Terakhir'}). Silakan tambahkan transaksi baru atau ganti filter rentang waktu.
          </p>
        </div>
      ) : activeTab === 'individual' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          {/* CUMULATIVE PROFIT CURVE */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md lg:col-span-2 flex flex-col justify-between">
            <div className="mb-6">
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight">Kurva Pertumbuhan Akumulasi P&L</h4>
              <p className="text-slate-500 text-xs mt-1">Perjalanan pertumbuhan portofolio dari transaksi pertama hingga transaksi terakhir.</p>
            </div>
            <div className="h-64 w-full">
              {cumulativeData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cumulativeData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorPnL" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-800)" strokeOpacity={0.6} vertical={false} />
                    <XAxis dataKey="tradeNum" stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <Tooltip content={<CustomPnLTooltip />} />
                    <Area type="monotone" dataKey="pnl" stroke="#818cf8" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPnL)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">Tidak cukup data trade tertutup</div>
              )}
            </div>
          </div>

          {/* STRATEGY WIN RATE / OUTCOMES DISTRIBUTION */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between">
            <div>
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight">Proporsi Hasil Transaksi</h4>
              <p className="text-slate-500 text-xs mt-1">Perbandingan antara transaksi Menang, Kalah, dan posisi Terbuka.</p>
            </div>
            
            <div className="h-44 w-full relative flex items-center justify-center my-4">
              {winLossDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={winLossDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {winLossDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} stroke="var(--slate-950)" strokeWidth={3} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} Transaksi`, 'Jumlah']} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-slate-500 text-sm">Tidak ada data untuk distribusi</div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs pt-4 border-t border-slate-800/60">
              <div className="flex flex-col items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mb-1.5 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                <span className="text-slate-400 font-medium">Win</span>
                <span className="text-emerald-400 font-bold font-mono mt-0.5">{trades.filter(t => t.status === 'WIN').length}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 mb-1.5 shadow-[0_0_8px_rgba(244,63,94,0.5)]"></span>
                <span className="text-slate-400 font-medium">Loss</span>
                <span className="text-rose-400 font-bold font-mono mt-0.5">{trades.filter(t => t.status === 'LOSS').length}</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500 mb-1.5 shadow-[0_0_8px_rgba(14,165,233,0.5)]"></span>
                <span className="text-slate-400 font-medium">Open</span>
                <span className="text-sky-400 font-bold font-mono mt-0.5">{trades.filter(t => t.status === 'OPEN').length}</span>
              </div>
            </div>
          </div>

          {/* STRATEGIES COMPARISON */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md lg:col-span-3 flex flex-col justify-between">
            <div>
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight mb-1">Profitabilitas Bersih Berdasarkan Strategi Setup</h4>
              <p className="text-slate-500 text-xs mb-5">Analisis strategi trading mana yang menghasilkan keuntungan bersih terbesar (diukur dalam nilai mata uang pilihan).</p>
            </div>
            <div className="h-52 w-full">
              {strategyData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={strategyData}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-800)" strokeOpacity={0.6} horizontal={false} />
                    <XAxis type="number" stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <YAxis dataKey="strategy" type="category" stroke="var(--slate-400)" fontSize={11} tickLine={false} width={110} />
                    <Tooltip content={<CustomStrategyTooltip />} />
                    <Bar dataKey="profit" radius={[0, 4, 4, 0]} maxBarSize={20}>
                      {strategyData.map((entry, index) => {
                        const isPositive = entry.profit >= 0;
                        return <Cell key={`cell-${index}`} fill={isPositive ? '#10b981' : '#f43f5e'} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">Tidak ada data performa strategi</div>
              )}
            </div>
          </div>

          {/* TAGS PERFORMANCE METRICS */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md lg:col-span-3 flex flex-col justify-between">
            <div className="mb-6">
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight flex items-center gap-2">
                <Tag size={16} className="text-indigo-400 animate-pulse" />
                Metrik Performa Berdasarkan Tag Transaksi
              </h4>
              <p className="text-slate-500 text-xs mt-1">
                Kinerja perdagangan kumulatif yang dikelompokkan secara dinamis berdasarkan tag transaksi Anda (Total Profit, Win Rate, dan Average Risk/Reward).
              </p>
            </div>

            {tagPerformanceData.length > 0 ? (
              <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
                {/* Visual Chart of Tag Profitability */}
                <div className="xl:col-span-2 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-400 font-semibold">Distribusi Profitabilitas Tag</span>
                    <span className="text-[10px] bg-indigo-500/10 text-indigo-300 px-2.5 py-0.5 rounded-md font-bold tracking-wider uppercase border border-indigo-500/20">
                      {tagPerformanceData.length} Tag Aktif
                    </span>
                  </div>
                  
                  <div className="h-56 w-full bg-slate-950/20 rounded-xl border border-slate-800/40 p-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={tagPerformanceData}
                        layout="vertical"
                        margin={{ top: 5, right: 15, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-800)" strokeOpacity={0.6} horizontal={false} />
                        <XAxis type="number" stroke="var(--slate-400)" fontSize={10} tickLine={false} />
                        <YAxis dataKey="tag" type="category" stroke="var(--slate-400)" fontSize={10} tickLine={false} width={80} />
                        <Tooltip content={<CustomTagTooltip />} />
                        <Bar dataKey="profit" radius={[0, 4, 4, 0]} maxBarSize={16}>
                          {tagPerformanceData.map((entry, index) => {
                            const isPositive = entry.profit >= 0;
                            return <Cell key={`cell-${index}`} fill={isPositive ? '#10b981' : '#f43f5e'} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Tag Metrics Leaderboard Table */}
                <div className="xl:col-span-3 overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                        <th className="pb-3 pr-4">Nama Tag</th>
                        <th className="pb-3 px-4 text-center">Trades</th>
                        <th className="pb-3 px-4 text-center">Win Rate</th>
                        <th className="pb-3 px-4 text-center">Rata-rata R:R</th>
                        <th className="pb-3 pl-4 text-right">Total Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                      {tagPerformanceData.map((item, idx) => {
                        const isProfit = item.profit >= 0;
                        return (
                          <tr key={`tag-row-${idx}`} className="group hover:bg-slate-800/10 transition-colors">
                            <td className="py-3 pr-4 font-medium text-slate-200">
                              <span className="inline-block px-2.5 py-1 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded-lg font-bold uppercase tracking-wider text-[9px] max-w-[110px] truncate">
                                {item.tag}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-slate-300 font-mono">
                              {item.count} <span className="text-[10px] text-slate-500 font-sans font-normal">({item.wins}W/{item.losses}L)</span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col items-center justify-center gap-1.5">
                                <span className="font-bold text-slate-300 font-mono">{item.winRate}%</span>
                                <div className="w-16 bg-slate-800/60 rounded-full h-1 overflow-hidden">
                                  <div 
                                    className="bg-indigo-500 h-1 rounded-full" 
                                    style={{ width: `${item.winRate}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/20 rounded-md text-[10px] font-extrabold tracking-wider font-mono">
                                {item.rrStr}
                              </span>
                            </td>
                            <td className={`py-3 pl-4 text-right font-bold font-mono ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {formatCurrency(item.profit, currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center bg-slate-950/20 rounded-2xl border border-dashed border-slate-800/40 p-6">
                <p className="text-slate-400 text-xs font-semibold">Belum Ada Tag Transaksi yang Tercatat</p>
                <p className="text-slate-500 text-[11px] mt-1.5 max-w-md mx-auto">
                  Tambahkan label tag (seperti <span className="text-indigo-400 font-bold">Scalping</span>, <span className="text-indigo-400 font-bold">Swing</span>, atau <span className="text-indigo-400 font-bold">Breakout</span>) pada formulir transaksi Anda untuk melihat analitik per tag secara real-time di sini!
                </p>
              </div>
            )}
          </div>

          {/* DETEKSI OTOMATIS STRATEGI TRADING */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md lg:col-span-3 flex flex-col justify-between">
            <div className="mb-6">
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight flex items-center gap-2">
                <Target size={18} className="text-indigo-400 animate-pulse" />
                Deteksi Otomatis & Analisis Efektivitas Strategi Trading
              </h4>
              <p className="text-slate-500 text-xs mt-1">
                Sistem mendeteksi taksonomi strategi trading secara otomatis dengan menyaring kata kunci tag, mengukur efisiensi taktis, dan mengevaluasi kesehatan risk/reward dari setiap pola eksekusi.
              </p>
            </div>

            {detectedStrategies.length > 0 ? (
              <div className="space-y-6">
                {/* Grid Overview Cards of Strategies */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {detectedStrategies.slice(0, 3).map((strat, idx) => {
                    const isPositive = strat.profit >= 0;
                    return (
                      <div key={`strat-top-${idx}`} className="bg-slate-950/40 rounded-xl p-4 border border-slate-800/50 hover:border-indigo-500/30 transition-all flex flex-col justify-between relative overflow-hidden group">
                        {/* Subtle glow on hover */}
                        <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl group-hover:bg-indigo-500/10 transition-all duration-300"></div>
                        
                        <div>
                          <div className="flex justify-between items-start mb-2.5">
                            <div className="flex flex-col gap-1.5">
                              <span className="inline-block px-2.5 py-1 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded-lg font-bold uppercase tracking-wider text-[10px] self-start">
                                {strat.name}
                              </span>
                              {/* Dynamic Win Rate Progress Bar next to tag */}
                              <div className="flex items-center gap-1.5">
                                <div className="w-16 bg-slate-950 rounded-full h-1 overflow-hidden border border-slate-800/40">
                                  <div 
                                    className="bg-indigo-500 h-1 rounded-full transition-all duration-500" 
                                    style={{ width: `${strat.winRate}%` }}
                                  />
                                </div>
                                <span className="text-[9px] font-mono font-bold text-indigo-400">{strat.winRate}% WR</span>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${strat.ratingColor}`}>
                              {strat.rating}
                            </span>
                          </div>
                          
                          <p className="text-slate-400 text-[11px] leading-relaxed font-sans mt-2 mb-3.5">
                            {strat.ratingDesc}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-800/40 grid grid-cols-3 gap-1 text-center font-mono text-xs">
                          <div>
                            <span className="text-[9px] text-slate-500 block uppercase font-sans font-medium mb-0.5">Win Rate</span>
                            <span className="text-slate-200 font-bold">{strat.winRate}%</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-500 block uppercase font-sans font-medium mb-0.5">Profit F.</span>
                            <span className="text-amber-400 font-bold">{strat.profitFactor}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-500 block uppercase font-sans font-medium mb-0.5">Profit Bersih</span>
                            <span className={`font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {formatCurrency(strat.profit, currency)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Main Table for All Detected Strategies */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                        <th className="pb-3 pr-4">Strategi Terdeteksi</th>
                        <th className="pb-3 px-4 text-center">Frekuensi (Trade)</th>
                        <th className="pb-3 px-4 text-center">Win Rate (W / L)</th>
                        <th className="pb-3 px-4 text-center">Rata-rata ROI (%)</th>
                        <th className="pb-3 px-4 text-center">Profit Factor</th>
                        <th className="pb-3 px-4 text-center">Rasio R:R</th>
                        <th className="pb-3 px-4 text-center">Kategori Efektivitas</th>
                        <th className="pb-3 pl-4 text-right">Hasil P&L Bersih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40">
                      {detectedStrategies.map((strat, idx) => {
                        const isProfit = strat.profit >= 0;
                        return (
                          <tr key={`strat-row-${idx}`} className="group hover:bg-slate-800/10 transition-colors">
                            <td className="py-3 pr-4 font-semibold text-slate-200">
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                                <span className="inline-flex items-center gap-1.5 font-bold text-slate-200 tracking-wide font-sans text-xs">
                                  🎯 {strat.name}
                                </span>
                                {/* Mini Win Rate Progress Bar inline with tag name */}
                                <div className="flex items-center gap-1.5">
                                  <div className="w-16 sm:w-20 bg-slate-950 rounded-full h-1 overflow-hidden border border-slate-800/40">
                                    <div 
                                      className="bg-indigo-500 h-1 rounded-full transition-all duration-500" 
                                      style={{ width: `${strat.winRate}%` }}
                                    />
                                  </div>
                                  <span className="text-[10px] font-mono font-bold text-indigo-400/80">{strat.winRate}%</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-slate-300 font-mono">
                              {strat.count}x
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="flex flex-col items-center justify-center gap-1">
                                <span className="font-bold text-slate-200 font-mono">{strat.winRate}%</span>
                                <span className="text-[9px] text-slate-500 font-mono">({strat.wins}W - {strat.losses}L)</span>
                              </div>
                            </td>
                            <td className={`py-3 px-4 text-center font-bold font-mono ${strat.avgRoi >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {strat.avgRoi > 0 ? '+' : ''}{strat.avgRoi.toFixed(2)}%
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] ${
                                strat.profitFactor >= 1.5 
                                  ? 'text-emerald-400 bg-emerald-500/5' 
                                  : strat.profitFactor >= 1.0 
                                  ? 'text-indigo-400 bg-indigo-500/5' 
                                  : 'text-rose-400 bg-rose-500/5'
                              }`}>
                                {strat.profitFactor}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/20 rounded-md text-[10px] font-extrabold tracking-wider font-mono">
                                {strat.rrStr}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase border ${strat.ratingColor}`}>
                                {strat.rating.split(' (')[0]}
                              </span>
                            </td>
                            <td className={`py-3 pl-4 text-right font-bold font-mono ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {formatCurrency(strat.profit, currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center bg-slate-950/20 rounded-2xl border border-dashed border-slate-800/40 p-6">
                <p className="text-slate-400 text-xs font-semibold">Belum Ada Pola Strategi yang Terdeteksi</p>
                <p className="text-slate-500 text-[11px] mt-1.5 max-w-md mx-auto">
                  Berikan label tag strategis pada catatan transaksi Anda seperti <span className="text-indigo-400 font-bold">Scalping</span>, <span className="text-indigo-400 font-bold">Breakout</span>, <span className="text-indigo-400 font-bold">Swing</span>, atau <span className="text-indigo-400 font-bold">Price Action</span> untuk memicu algoritma analisis efisiensi strategi ini secara otomatis!
                </p>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'daily' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          {/* DAILY CUMULATIVE GROWTH LINE CHART */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md lg:col-span-2 flex flex-col justify-between">
            <div className="mb-6">
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight flex items-center gap-2">
                <LineChart size={16} className="text-indigo-400" />
                Kurva Akumulasi Harian (Daily Cumulative Growth)
              </h4>
              <p className="text-slate-500 text-xs mt-1">Perkembangan saldo portofolio total yang diakumulasikan setiap hari dari trade tertutup.</p>
            </div>
            
            <div className="h-64 w-full">
              {dailyData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorDailyCumulative" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#818cf8" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#818cf8" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-800)" strokeOpacity={0.6} vertical={false} />
                    <XAxis dataKey="formattedDate" stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <Tooltip content={<CustomDailyTooltip />} />
                    <Area type="monotone" dataKey="cumulativePnL" stroke="#818cf8" strokeWidth={2.5} fillOpacity={1} fill="url(#colorDailyCumulative)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">Tidak cukup data harian tertutup</div>
              )}
            </div>
          </div>

          {/* DAILY BREAKDOWN HISTOGRAM */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md flex flex-col justify-between">
            <div className="mb-4">
              <h4 className="text-slate-200 font-bold font-display text-base tracking-tight flex items-center gap-2">
                <BarChart3 size={16} className="text-indigo-400" />
                Hasil Bersih Per Hari
              </h4>
              <p className="text-slate-500 text-xs mt-1">Hasil keuntungan/kerugian bersih yang diperoleh khusus di masing-masing tanggal.</p>
            </div>
            
            <div className="h-44 w-full my-4">
              {dailyData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-800)" strokeOpacity={0.6} vertical={false} />
                    <XAxis dataKey="formattedDate" stroke="var(--slate-400)" fontSize={10} tickLine={false} />
                    <YAxis stroke="var(--slate-400)" fontSize={10} tickLine={false} />
                    <Tooltip content={<CustomDailyTooltip />} />
                    <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                      {dailyData.map((entry, index) => {
                        const isProfit = entry.pnl >= 0;
                        return <Cell key={`cell-${index}`} fill={isProfit ? '#10b981' : '#f43f5e'} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">Tidak cukup data harian</div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400">
              <span>Hari Terbaik (Best Day):</span>
              <span className="text-emerald-400 font-bold font-mono">
                {dailyData.length > 0 ? formatCurrency(Math.max(...dailyData.map(d => d.pnl)), currency) : '-'}
              </span>
            </div>
          </div>

          {/* CHRONOLOGICAL DAILY PERFORMANCE BOOKTABLE */}
          <div className="bg-slate-900/40 rounded-2xl p-6 border border-slate-800/80 backdrop-blur-md lg:col-span-3">
            <div className="mb-4 flex justify-between items-center">
              <div>
                <h4 className="text-slate-200 font-bold font-display text-base tracking-tight">Tabel Jurnal Perhitungan Harian</h4>
                <p className="text-slate-500 text-xs mt-1">Rincian komparatif harian yang disusun berurutan dari tanggal terbaru.</p>
              </div>
            </div>

            <div className="overflow-x-auto max-h-60 overflow-y-auto border border-slate-800/60 rounded-xl">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-950/80 sticky top-0 border-b border-slate-800 text-slate-400 font-semibold">
                  <tr>
                    <th className="p-3">Hari & Tanggal</th>
                    <th className="p-3 text-center">Frekuensi Trade</th>
                    <th className="p-3 text-right">Keuntungan Bersih Harian</th>
                    <th className="p-3 text-right">Akumulasi Total Berjalan</th>
                    <th className="p-3 text-center">Status Performa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {dailyData.slice().reverse().map((day, idx) => {
                    const isProfit = day.pnl >= 0;
                    const isTotalProfit = day.cumulativePnL >= 0;

                    return (
                      <tr key={idx} className="hover:bg-slate-800/20 text-slate-300">
                        <td className="p-3 font-mono font-medium">{day.date}</td>
                        <td className="p-3 text-center font-mono text-slate-400">{day.count} Posisi</td>
                        <td className={`p-3 text-right font-mono font-bold ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                          <div className="flex items-center justify-end gap-1.5">
                            {isProfit ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {formatCurrency(day.pnl, currency)}
                          </div>
                        </td>
                        <td className={`p-3 text-right font-mono font-extrabold ${isTotalProfit ? 'text-emerald-400/95' : 'text-rose-400/95'}`}>
                          {formatCurrency(day.cumulativePnL, currency)}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase ${
                            isProfit 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}>
                            {isProfit ? 'PROFIT' : 'LOSS'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {dailyData.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500 italic">
                        Belum ada data harian dari posisi tertutup.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6 animate-fade-in">
          {/* ANNUAL STATS OVERVIEW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Net profit */}
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between">
              <div>
                <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Hasil Bersih ({selectedYear})</p>
                <h3 className={`text-2xl font-black font-display mt-2 tracking-tight ${annualStats.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatCurrency(annualStats.totalPnL, currency)}
                </h3>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
                {annualStats.totalPnL >= 0 ? (
                  <span className="flex items-center gap-1 text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded">
                    <TrendingUp size={12} />
                    PROFIT
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded">
                    <TrendingDown size={12} />
                    LOSS
                  </span>
                )}
                <span>Dari {annualStats.totalTrades} trade closed</span>
              </div>
            </div>

            {/* Win rate */}
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between">
              <div>
                <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Win Rate Tahunan ({selectedYear})</p>
                <h3 className="text-2xl font-black text-indigo-400 font-display mt-2 tracking-tight font-mono">
                  {annualStats.winRate}%
                </h3>
              </div>
              <div className="mt-3 flex flex-col gap-1 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Rasio Menang / Kalah:</span>
                  <span className="font-bold text-slate-300">{annualStats.wins}W - {annualStats.losses}L</span>
                </div>
                <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden mt-1">
                  <div 
                    className="bg-indigo-500 h-full rounded-full" 
                    style={{ width: `${annualStats.winRate}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Best Month */}
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between">
              <div>
                <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Bulan Terbaik (Best Month)</p>
                <h3 className="text-xl font-bold text-slate-200 font-display mt-2 truncate">
                  {annualStats.bestMonthName}
                </h3>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-400">Net Profit:</span>
                <span className="text-emerald-400 font-bold font-mono">
                  {annualStats.bestMonthPnL > 0 ? '+' : ''}{formatCurrency(annualStats.bestMonthPnL, currency)}
                </span>
              </div>
            </div>

            {/* Worst Month */}
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between">
              <div>
                <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Bulan Terburuk (Worst Month)</p>
                <h3 className="text-xl font-bold text-slate-200 font-display mt-2 truncate">
                  {annualStats.worstMonthName}
                </h3>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-400">Net Loss:</span>
                <span className="text-rose-400 font-bold font-mono">
                  {formatCurrency(annualStats.worstMonthPnL, currency)}
                </span>
              </div>
            </div>
          </div>

          {/* MONTHLY P&L COMPARISON CHART */}
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 backdrop-blur-md">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-slate-200 font-bold font-display text-base tracking-tight flex items-center gap-2">
                  <BarChart3 size={16} className="text-indigo-400" />
                  Grafik Hasil Bersih Bulanan ({selectedYear})
                </h4>
                <p className="text-slate-500 text-xs mt-1">Perbandingan hasil trading bersih (P&L) setiap bulan sepanjang tahun berjalan.</p>
              </div>

              {/* Year selector inside monthly tab */}
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-xs font-medium">Pilih Tahun:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 focus:outline-hidden focus:border-indigo-500 cursor-pointer font-mono"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="h-64 w-full">
              {monthlySummaryData.some(m => m.hasData) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySummaryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--slate-800)" strokeOpacity={0.6} vertical={false} />
                    <XAxis dataKey="shortMonthName" stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--slate-400)" fontSize={11} tickLine={false} />
                    <Tooltip content={<CustomMonthlyChartTooltip />} />
                    <Bar dataKey="totalPnL" radius={[4, 4, 0, 0]}>
                      {monthlySummaryData.map((entry, index) => {
                        const isProfit = entry.totalPnL >= 0;
                        return <Cell key={`cell-${index}`} fill={isProfit ? '#10b981' : '#f43f5e'} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  Tidak ada data trade closed di tahun {selectedYear}
                </div>
              )}
            </div>
          </div>

          {/* 12 MONTH CALENDAR GRID */}
          <div>
            <h4 className="text-slate-200 font-bold font-display text-sm tracking-tight mb-4 flex items-center gap-2">
              <Calendar size={15} className="text-indigo-400" />
              Kalender Performa Bulanan ({selectedYear})
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {monthlySummaryData.map((month) => {
                const isProfit = month.totalPnL >= 0;
                
                return (
                  <div 
                    key={month.monthIndex} 
                    className={`rounded-2xl p-4 border transition-all duration-300 ${
                      month.hasData 
                        ? 'bg-slate-900/30 border-slate-800/80 hover:bg-slate-900/50 hover:border-indigo-500/20 shadow-xs' 
                        : 'bg-slate-950/20 border-slate-900/40 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-200 text-xs font-bold font-display">{month.monthName}</span>
                      <span className="text-[10px] font-mono font-medium text-slate-500">
                        {month.hasData ? `${month.totalTrades} Trade` : 'Kosong'}
                      </span>
                    </div>

                    <div className="my-3">
                      {month.hasData ? (
                        <div>
                          <div className={`text-base font-black font-mono tracking-tight ${isProfit ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isProfit ? '+' : ''}{formatCurrency(month.totalPnL, currency)}
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-0.5">
                            <span>{month.wins}W - {month.losses}L</span>
                            <span>Win Rate: {month.winRate}%</span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-600 italic py-1">
                          Tidak ada transaksi tertutup
                        </div>
                      )}
                    </div>

                    {/* Progress Bar for Win Rate */}
                    {month.hasData && (
                      <div className="w-full bg-slate-950 h-1 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            month.winRate >= 50 
                              ? 'bg-emerald-500' 
                              : month.winRate > 0 
                                ? 'bg-rose-500' 
                                : 'bg-slate-700'
                          }`}
                          style={{ width: `${month.winRate}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PEAK HOURS HEATMAP ANALYSIS */}
      <PeakHoursHeatmap trades={trades} currency={currency} />
    </div>
  );
}
