/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  Brain, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  HelpCircle, 
  Tag, 
  Zap, 
  Info,
  Clock,
  Gauge,
  ThumbsUp,
  Award,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade } from '../types';
import { formatCurrency } from '../utils';

interface SmartTradeReviewProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

interface CoachFeedback {
  id: string;
  type: 'danger' | 'warning' | 'success' | 'info';
  title: string;
  description: string;
  statLabel?: string;
  statValue?: string;
  actionTip: string;
}

export default function SmartTradeReview({ trades, currency }: SmartTradeReviewProps) {
  const [isOpen, setIsOpen] = useState(true);

  // 1. Core historical calculations
  const closedTrades = useMemo(() => {
    return trades.filter(t => t.status !== 'OPEN');
  }, [trades]);

  const stats = useMemo(() => {
    if (closedTrades.length === 0) {
      return {
        total: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        avgWin: 0,
        avgLoss: 0,
        totalPnL: 0,
        riskRewardRatio: 0
      };
    }

    const wins = closedTrades.filter(t => t.status === 'WIN');
    const losses = closedTrades.filter(t => t.status === 'LOSS');
    const totalPnL = closedTrades.reduce((sum, t) => sum + t.pnl, 0);

    const sumWin = wins.reduce((sum, t) => sum + t.pnl, 0);
    const sumLoss = losses.reduce((sum, t) => sum + Math.abs(t.pnl), 0);

    const avgWin = wins.length > 0 ? sumWin / wins.length : 0;
    const avgLoss = losses.length > 0 ? sumLoss / losses.length : 0;

    return {
      total: closedTrades.length,
      wins: wins.length,
      losses: losses.length,
      winRate: parseFloat(((wins.length / closedTrades.length) * 100).toFixed(1)),
      avgWin: parseFloat(avgWin.toFixed(2)),
      avgLoss: parseFloat(avgLoss.toFixed(2)),
      totalPnL: parseFloat(totalPnL.toFixed(2)),
      riskRewardRatio: avgLoss > 0 ? parseFloat((avgWin / avgLoss).toFixed(2)) : 0
    };
  }, [closedTrades]);

  // 2. Intelligent Coach Scanner
  const analysis = useMemo(() => {
    const feedbackList: CoachFeedback[] = [];
    let score = 100; // Starting quality score out of 100

    if (closedTrades.length === 0) {
      return {
        score: 100,
        status: 'Butuh Data',
        statusColor: 'text-slate-400 border-slate-800 bg-slate-900/40',
        feedbacks: [
          {
            id: 'no-data',
            type: 'info',
            title: 'Sistem Siap Menganalisis',
            description: 'Belum ada transaksi tertutup (closed) untuk dipindai. Sistem Smart Trade Review akan bekerja otomatis memberikan bimbingan begitu Anda mencatat transaksi pertama Anda.',
            actionTip: 'Tambahkan transaksi manual pertama Anda atau impor laporan dari Excel untuk mengaktifkan AI Trading Coach.'
          } as CoachFeedback
        ]
      };
    }

    // --- WARNING 1: Stop loss too wide compared to average wins (The request explicitly mentions this) ---
    if (stats.avgLoss > 0 && stats.avgWin > 0) {
      // Ideal risk-reward ratio is > 1.5, standard is > 1.0. If average loss is wider than average win:
      if (stats.avgLoss > stats.avgWin) {
        score -= 20;
        feedbackList.push({
          id: 'wide-stop-loss',
          type: 'danger',
          title: 'Stop-Loss Terlalu Lebar Dibanding Rata-Rata Profit',
          description: `Rata-rata kerugian Anda (${formatCurrency(stats.avgLoss, currency)}) lebih besar daripada rata-rata keuntungan Anda (${formatCurrency(stats.avgWin, currency)}). Ini membahayakan kelangsungan modal karena satu kekalahan membutuhkan lebih dari satu kemenangan untuk ditutupi.`,
          statLabel: 'Rasio Keuntungan/Kerugian',
          statValue: `1 : ${(stats.avgLoss / (stats.avgWin || 1)).toFixed(1)} (Minus)`,
          actionTip: 'Perketat penempatan stop-loss Anda saat entri posisi, atau perlebar target take-profit (Rasio Risk/Reward minimal harus 1:1.5).'
        });
      } else if (stats.riskRewardRatio < 1.5) {
        score -= 10;
        feedbackList.push({
          id: 'narrow-risk-reward',
          type: 'warning',
          title: 'Rasio Risk/Reward Kurang Optimal',
          description: `Rasio rata-rata keuntungan Anda saat ini adalah ${stats.riskRewardRatio}x dari rata-rata risiko kerugian Anda. Idealnya, rasio ini berkisar di angka minimal 1.5x agar akun tumbuh sehat meskipun tingkat kemenangan (win rate) Anda sedang fluktuatif.`,
          statLabel: 'Risk Reward Ratio',
          statValue: `${stats.riskRewardRatio}:1`,
          actionTip: 'Fokuslah pada eksekusi setup trading dengan ruang gerak (R-multiples) yang luas dan kurangi mengejar target profit sempit.'
        });
      }
    }

    // --- WARNING 2: Overtrading / Revenge Trading Scanner ---
    // Detect days with more than 5 trades closed on the same day
    const tradesByDate: Record<string, number> = {};
    closedTrades.forEach(t => {
      tradesByDate[t.date] = (tradesByDate[t.date] || 0) + 1;
    });

    const overtradedDays = Object.entries(tradesByDate).filter(([_, count]) => count > 5);
    if (overtradedDays.length > 0) {
      score -= 15;
      const maxTradesOnADay = Math.max(...Object.values(tradesByDate));
      feedbackList.push({
        id: 'overtrading',
        type: 'warning',
        title: 'Indikasi Overtrading / Revenge Trading',
        description: `Anda terdeteksi melakukan lebih dari 5 transaksi dalam sehari (puncak tertinggi mencapai ${maxTradesOnADay} transaksi pada tanggal ${overtradedDays[0][0]}). Siklus transaksi terlalu padat meningkatkan risiko kecanduan pasar (revenge trading) dan menipiskan konsentrasi.`,
        statLabel: 'Frekuensi Maksimal',
        statValue: `${maxTradesOnADay}x / Hari`,
        actionTip: 'Batasi diri Anda maksimal 2 hingga 3 transaksi berkualitas tinggi per hari. Jika limit tercapai, matikan chart secara disiplin.'
      });
    }

    // --- WARNING 3: Strategy Effectiveness Analysis ---
    // Find if any strategy has a high volume but low win rate
    const strategyStats: Record<string, { total: number; wins: number; lossAmount: number }> = {};
    closedTrades.forEach(t => {
      if (!strategyStats[t.strategy]) {
        strategyStats[t.strategy] = { total: 0, wins: 0, lossAmount: 0 };
      }
      strategyStats[t.strategy].total += 1;
      if (t.status === 'WIN') {
        strategyStats[t.strategy].wins += 1;
      } else if (t.status === 'LOSS') {
        strategyStats[t.strategy].lossAmount += Math.abs(t.pnl);
      }
    });

    const weakStrategies = Object.entries(strategyStats)
      .map(([strat, val]) => ({
        name: strat,
        total: val.total,
        winRate: (val.wins / val.total) * 100,
        lossAmount: val.lossAmount
      }))
      .filter(s => s.total >= 3 && s.winRate < 40)
      .sort((a, b) => b.lossAmount - a.lossAmount);

    if (weakStrategies.length > 0) {
      score -= 15;
      const primaryWeak = weakStrategies[0];
      feedbackList.push({
        id: 'weak-strategy',
        type: 'danger',
        title: `Setup '${primaryWeak.name}' Kurang Efektif`,
        description: `Strategi '${primaryWeak.name}' telah digunakan sebanyak ${primaryWeak.total} kali namun memiliki tingkat keberhasilan sangat rendah (${primaryWeak.winRate.toFixed(0)}% WR), mengakibatkan total akumulasi kerugian sebesar ${formatCurrency(primaryWeak.lossAmount, currency)}.`,
        statLabel: 'Win Rate Strategi',
        statValue: `${primaryWeak.winRate.toFixed(0)}% WR`,
        actionTip: 'Kurangi penggunaan setup ini untuk sementara waktu. Tinjau kembali dokumentasi chart historis Anda dan cari tahu di mana letak kegagalannya.'
      });
    }

    // --- WARNING 4: FOMO and Emotional Trading Tag Scanner ---
    const fomoTrades = closedTrades.filter(t => t.tags?.some(tag => tag.toLowerCase() === 'fomo' || tag.toLowerCase() === 'revenge'));
    if (fomoTrades.length > 0) {
      score -= 10;
      const fomoLosses = fomoTrades.filter(t => t.status === 'LOSS');
      const fomoPnl = fomoTrades.reduce((sum, t) => sum + t.pnl, 0);
      const fomoLossAmt = fomoLosses.reduce((sum, t) => sum + Math.abs(t.pnl), 0);

      if (fomoPnl < 0) {
        feedbackList.push({
          id: 'fomo-tag',
          type: 'danger',
          title: 'Kerugian Akibat Transaksi FOMO',
          description: `Terdapat ${fomoTrades.length} transaksi yang Anda beri tag 'FOMO'. Transaksi emosional ini menimbulkan kerugian bersih sebesar ${formatCurrency(Math.abs(fomoPnl), currency)}.`,
          statLabel: 'Akumulasi FOMO Loss',
          statValue: `-${formatCurrency(fomoLossAmt, currency)}`,
          actionTip: 'Jangan melompat masuk ke pasar hanya karena melihat lilin candle bergerak cepat tanpa konfirmasi setup yang objektif di trading plan.'
        });
      }
    }

    // --- POSITIVE REINFORCEMENT: High Win Rate & Discipline Trophies ---
    if (stats.winRate >= 55 && stats.total >= 5) {
      feedbackList.push({
        id: 'high-win-rate',
        type: 'success',
        title: 'Tingkat Kemenangan (Win Rate) Kuat',
        description: `Win rate Anda saat ini stabil di angka ${stats.winRate}%. Tingkat akurasi pembacaan pasar Anda sangat baik dan di atas rata-rata retail trader umumnya.`,
        statLabel: 'Win Rate Aktif',
        statValue: `${stats.winRate}%`,
        actionTip: 'Pertahankan ketajaman analisis Anda. Jangan biarkan euforia kemenangan membuat Anda lengah meningkatkan ukuran lot secara ceroboh.'
      });
    }

    if (stats.riskRewardRatio >= 1.5 && stats.total >= 5) {
      feedbackList.push({
        id: 'excellent-rr',
        type: 'success',
        title: 'Kedisiplinan Risk/Reward Kelas Premium',
        description: `Hebat! Rasio keuntungan berbanding kerugian Anda berada di angka ${stats.riskRewardRatio}:1. Setiap kali Anda profit, nominalnya jauh lebih besar dibanding saat menderita kekalahan.`,
        statLabel: 'Rasio Risk/Reward',
        statValue: `${stats.riskRewardRatio}:1`,
        actionTip: 'Ini adalah rahasia terbesar konsistensi trading profesional. Teruskan gaya manajemen risiko yang disiplin ini!'
      });
    }

    // Adjust score ranges
    const finalScore = Math.max(10, score);
    let scoreStatus = 'Sangat Sehat';
    let scoreColor = 'text-emerald-400 border-emerald-500/20 bg-emerald-500/5';

    if (finalScore < 50) {
      scoreStatus = 'Risiko Tinggi';
      scoreColor = 'text-rose-400 border-rose-500/20 bg-rose-500/5 animate-pulse-subtle';
    } else if (finalScore < 80) {
      scoreStatus = 'Butuh Perbaikan';
      scoreColor = 'text-amber-400 border-amber-500/20 bg-amber-500/5';
    }

    return {
      score: finalScore,
      status: scoreStatus,
      statusColor: scoreColor,
      feedbacks: feedbackList
    };
  }, [closedTrades, stats, currency]);

  return (
    <div className="bg-slate-900/40 rounded-3xl p-6 border border-slate-800/80 backdrop-blur-md mb-8" id="smart-trade-review-container">
      
      {/* Header with toggle */}
      <div className="flex justify-between items-center pb-5 border-b border-slate-855/40">
        <div className="flex gap-3 items-center">
          <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400 shrink-0">
            <Brain size={20} className="text-indigo-400 animate-pulse-subtle" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[9px] font-black tracking-wider uppercase mb-1 text-indigo-300">
              <Sparkles size={10} className="text-indigo-400" />
              Smart Trade Review & Trading Coach
            </div>
            <h3 className="text-base font-bold font-display text-slate-100 tracking-tight flex items-center gap-1.5">
              Tinjauan Portofolio & Asisten Evaluasi Cerdas
            </h3>
          </div>
        </div>

        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all cursor-pointer"
        >
          {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mt-6"
          >
            {/* Top Score Dashboard */}
            {closedTrades.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-6 bg-slate-950/30 p-5 rounded-2xl border border-slate-900/60 items-center">
                
                {/* Score Gauge Circle */}
                <div className="md:col-span-4 flex flex-col items-center justify-center text-center border-b md:border-b-0 md:border-r border-slate-900 pb-4 md:pb-0 md:pr-5">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2">Nilai Kualitas Jurnal</span>
                  <div className="relative flex items-center justify-center w-24 h-24">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-slate-900"
                        strokeWidth="3"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className={`transition-all duration-500 ${
                          analysis.score < 50 ? 'text-rose-500' : analysis.score < 80 ? 'text-amber-500' : 'text-indigo-500'
                        }`}
                        strokeDasharray={`${analysis.score}, 100`}
                        strokeWidth="3"
                        strokeLinecap="round"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <span className="text-2xl font-black font-mono tracking-tight text-slate-200">{analysis.score}</span>
                      <span className="text-slate-500 text-[10px] font-bold block">/100</span>
                    </div>
                  </div>
                  
                  {/* Status Badge */}
                  <div className={`mt-3 px-3 py-1 text-[10px] font-black tracking-wider uppercase border rounded-md ${analysis.statusColor}`}>
                    {analysis.status}
                  </div>
                </div>

                {/* Score Summary description */}
                <div className="md:col-span-8 text-xs space-y-2.5">
                  <h4 className="font-extrabold text-slate-200 text-sm flex items-center gap-1.5">
                    <Sparkles size={14} className="text-indigo-400" />
                    Laporan Ringkasan Performa Anda
                  </h4>
                  <p className="text-slate-400 leading-relaxed">
                    Sistem evaluasi cerdas kami memindai riwayat transaksi Anda untuk menemukan korelasi matematis antara setup, kedisiplinan stop-loss, dan frekuensi trading. 
                    {analysis.score >= 80 ? (
                      <span className="text-emerald-400 font-medium"> Gaya trading Anda terstruktur dengan baik dan menunjukkan kontrol risiko prima. Teruskan metode disiplin ini!</span>
                    ) : analysis.score >= 50 ? (
                      <span className="text-amber-400 font-medium"> Terdapat beberapa celah minor yang jika diperbaiki dapat mempercepat laju pertumbuhan keuntungan saldo Anda.</span>
                    ) : (
                      <span className="text-rose-400 font-medium"> Perhatian tinggi diperlukan! Gaya pengelolaan modal Anda saat ini berisiko memicu stress-drawdown. Terapkan rekomendasi di bawah ini sesegera mungkin.</span>
                    )}
                  </p>

                  <div className="flex flex-wrap gap-4 pt-1 text-[10px] text-slate-500 font-mono font-semibold">
                    <span>Closed Trades: <strong className="text-slate-300 font-bold font-sans">{stats.total}x</strong></span>
                    <span>Win Rate: <strong className="text-slate-300 font-bold font-sans">{stats.winRate}%</strong></span>
                    <span>Rata-Rata Win: <strong className="text-emerald-400 font-bold font-sans">{formatCurrency(stats.avgWin, currency)}</strong></span>
                    <span>Rata-Rata Loss: <strong className="text-rose-400 font-bold font-sans">{formatCurrency(stats.avgLoss, currency)}</strong></span>
                  </div>
                </div>

              </div>
            )}

            {/* List of Feedback Cards */}
            <div className="space-y-4">
              {analysis.feedbacks.map((fb, idx) => (
                <div
                  key={`fb-${fb.id}-${idx}`}
                  className={`p-5 rounded-2xl border transition-all flex flex-col md:flex-row items-start justify-between gap-4 ${
                    fb.type === 'danger'
                      ? 'bg-rose-950/15 border-rose-500/30'
                      : fb.type === 'warning'
                      ? 'bg-amber-950/10 border-amber-500/20'
                      : fb.type === 'success'
                      ? 'bg-emerald-950/10 border-emerald-500/20'
                      : 'bg-slate-950/30 border-slate-900/60'
                  }`}
                >
                  {/* Left Column: Icon & Details */}
                  <div className="flex gap-4 items-start max-w-2xl">
                    <div className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${
                      fb.type === 'danger'
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        : fb.type === 'warning'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        : fb.type === 'success'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                    }`}>
                      {fb.type === 'danger' ? (
                        <ShieldAlert size={18} className="animate-pulse-subtle" />
                      ) : fb.type === 'warning' ? (
                        <AlertTriangle size={18} />
                      ) : fb.type === 'success' ? (
                        <Award size={18} />
                      ) : (
                        <Info size={18} />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h4 className={`text-xs sm:text-sm font-extrabold tracking-tight ${
                        fb.type === 'danger'
                          ? 'text-rose-200'
                          : fb.type === 'warning'
                          ? 'text-amber-200'
                          : fb.type === 'success'
                          ? 'text-emerald-200'
                          : 'text-slate-200'
                      }`}>
                        {fb.title}
                      </h4>
                      <p className="text-slate-300 text-xs leading-relaxed">
                        {fb.description}
                      </p>
                      
                      {/* Action advice block */}
                      <div className="pt-2 flex items-start gap-1.5 text-[10px] text-slate-400 leading-normal">
                        <Zap size={11} className="text-indigo-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-slate-300 font-bold">Rekomendasi Coach:</strong> {fb.actionTip}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Key Metric Highlight */}
                  {fb.statLabel && fb.statValue && (
                    <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-900/80 shrink-0 w-full md:w-44 text-center font-mono space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">
                        {fb.statLabel}
                      </span>
                      <span className={`text-xs font-black block ${
                        fb.type === 'danger'
                          ? 'text-rose-400'
                          : fb.type === 'warning'
                          ? 'text-amber-400'
                          : fb.type === 'success'
                          ? 'text-emerald-400'
                          : 'text-indigo-400'
                      }`}>
                        {fb.statValue}
                      </span>
                    </div>
                  )}

                </div>
              ))}
            </div>

          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
