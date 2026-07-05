/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  ShieldAlert, 
  Bell, 
  BellOff, 
  Volume2, 
  VolumeX, 
  Info, 
  AlertTriangle, 
  Settings, 
  Flame,
  CheckCircle2,
  TrendingDown,
  X,
  Play
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade } from '../types';
import { formatCurrency } from '../utils';

interface CapitalProtectorProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

export default function CapitalProtector({ trades, currency }: CapitalProtectorProps) {
  // 1. Alert Threshold States (Persistent in localStorage)
  const [dailyLossLimit, setDailyLossLimit] = useState<number>(() => {
    const saved = localStorage.getItem(`jurnal_trading_daily_loss_limit_${currency}`);
    if (saved) return parseFloat(saved);
    return currency === 'IDR' ? 2500000 : 250; // Default limit
  });

  const [drawdownPercentLimit, setDrawdownPercentLimit] = useState<number>(() => {
    const saved = localStorage.getItem('jurnal_trading_drawdown_percent_limit');
    if (saved) return parseFloat(saved);
    return 5.0; // Default 5.0%
  });

  const [enableDesktopNotifications, setEnableDesktopNotifications] = useState<boolean>(() => {
    const saved = localStorage.getItem('jurnal_trading_enable_desktop_notifications');
    return saved === 'true';
  });

  const [enableSound, setEnableSound] = useState<boolean>(() => {
    const saved = localStorage.getItem('jurnal_trading_enable_sound');
    return saved !== 'false'; // Default enabled
  });

  // UI state managers
  const [showSettings, setShowSettings] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [isAlertDismissed, setIsAlertDismissed] = useState(false);
  const [isTestSuccess, setIsTestSuccess] = useState(false);
  
  // Track last triggered time to prevent spamming notifications/sounds
  const lastAlertTimeRef = useRef<number>(0);

  // Synced starting balance from EquityCurve key
  const startingBalanceKey = `trading_journal_starting_balance_${currency}`;
  const startingBalance = useMemo(() => {
    const saved = localStorage.getItem(startingBalanceKey);
    const defaultStarting = currency === 'IDR' ? 100000000 : 10000;
    return saved !== null ? parseFloat(saved) : defaultStarting;
  }, [currency, trades]); // Re-calculate when trades change in case starting balance was changed

  // 2. Calculations: Today's closed trades loss and current portfolio drawdown
  const closedTrades = useMemo(() => {
    return trades.filter(t => t.status !== 'OPEN');
  }, [trades]);

  const todayStr = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  
  // Sum today's closed trades P&L
  const todayPnL = useMemo(() => {
    return closedTrades
      .filter(t => t.date === todayStr)
      .reduce((sum, t) => sum + t.pnl, 0);
  }, [closedTrades, todayStr]);

  // Today's loss is the negative P&L (if P&L is negative, it's a loss)
  const todayLoss = useMemo(() => {
    return todayPnL < 0 ? Math.abs(todayPnL) : 0;
  }, [todayPnL]);

  // Current drawdown based on peak equity (from starting capital + closed trades)
  const drawdownStats = useMemo(() => {
    if (closedTrades.length === 0) {
      return { currentBalance: startingBalance, peakBalance: startingBalance, currentDrawdown: 0, currentDrawdownPercent: 0 };
    }

    const sortedTrades = [...closedTrades].sort((a, b) => a.date.localeCompare(b.date));
    let currentBalance = startingBalance;
    let peakBalance = startingBalance;

    sortedTrades.forEach(trade => {
      currentBalance += trade.pnl;
      if (currentBalance > peakBalance) {
        peakBalance = currentBalance;
      }
    });

    const currentDrawdown = peakBalance - currentBalance;
    const currentDrawdownPercent = peakBalance > 0 ? (currentDrawdown / peakBalance) * 100 : 0;

    return {
      currentBalance: parseFloat(currentBalance.toFixed(2)),
      peakBalance: parseFloat(peakBalance.toFixed(2)),
      currentDrawdown: parseFloat(currentDrawdown.toFixed(2)),
      currentDrawdownPercent: parseFloat(currentDrawdownPercent.toFixed(2))
    };
  }, [closedTrades, startingBalance]);

  // 3. Sync Settings changes to LocalStorage
  useEffect(() => {
    localStorage.setItem(`jurnal_trading_daily_loss_limit_${currency}`, String(dailyLossLimit));
  }, [dailyLossLimit, currency]);

  useEffect(() => {
    localStorage.setItem('jurnal_trading_drawdown_percent_limit', String(drawdownPercentLimit));
  }, [drawdownPercentLimit]);

  useEffect(() => {
    localStorage.setItem('jurnal_trading_enable_desktop_notifications', String(enableDesktopNotifications));
  }, [enableDesktopNotifications]);

  useEffect(() => {
    localStorage.setItem('jurnal_trading_enable_sound', String(enableSound));
  }, [enableSound]);

  // Get browser notification permission status
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // 4. Alert Checks & Synthesizer Beeps
  const isDailyLimitBreached = dailyLossLimit > 0 && todayLoss >= dailyLossLimit;
  const isDrawdownBreached = drawdownPercentLimit > 0 && drawdownStats.currentDrawdownPercent >= drawdownPercentLimit;
  const isBreached = isDailyLimitBreached || isDrawdownBreached;

  // Synthesize professional high-frequency warning beeps
  const playBreachSound = () => {
    if (!enableSound) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Dual-tone high frequency alert
      const playBeep = (freq: number, startTime: number, duration: number) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = 'sawtooth'; // aggressive warning tone
        osc.frequency.setValueAtTime(freq, startTime);
        
        // Lowpass filter to smooth sawtooth aggressiveness but keep warning power
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, startTime);
        
        gainNode.gain.setValueAtTime(0.12, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration - 0.02);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      const now = audioCtx.currentTime;
      // High-low alarm beeps
      playBeep(587.33, now, 0.15);       // D5
      playBeep(493.88, now + 0.18, 0.25); // B4
    } catch (e) {
      console.warn('Web Audio warning sound failed:', e);
    }
  };

  // Trigger alerts safely when breaches occur
  useEffect(() => {
    if (!isBreached) {
      // Reset dismissal state when limits are no longer breached (e.g. trades deleted or limits increased)
      setIsAlertDismissed(false);
      return;
    }

    const nowTime = Date.now();
    // Throttle alert sounds & notifications to once every 1 minute to avoid annoying spamming
    const throttleInterval = 60000; 

    if (nowTime - lastAlertTimeRef.current > throttleInterval) {
      lastAlertTimeRef.current = nowTime;
      
      // Play alarm sound
      playBreachSound();

      // Trigger Desktop Browser Notification if requested & approved
      if (enableDesktopNotifications && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        let title = '⚠️ JURNAL TRADING: STOP-LOSS WARNING!';
        let body = '';
        
        if (isDailyLimitBreached && isDrawdownBreached) {
          body = `Daily Loss Limit & Max Drawdown limits have BOTH been reached. Please pause trading to protect capital.`;
        } else if (isDailyLimitBreached) {
          body = `Daily loss of ${formatCurrency(todayLoss, currency)} exceeds your limit of ${formatCurrency(dailyLossLimit, currency)}.`;
        } else {
          body = `Portfolio Drawdown of ${drawdownStats.currentDrawdownPercent.toFixed(2)}% exceeds your stop-loss warning limit of ${drawdownPercentLimit}%.`;
        }

        try {
          new Notification(title, {
            body: body,
            icon: '/favicon.ico',
            tag: 'drawdown-breach-warning',
            requireInteraction: true
          });
        } catch (err) {
          console.warn('Failed to spawn Notification:', err);
        }
      }
    }
  }, [isBreached, isDailyLimitBreached, isDrawdownBreached, todayLoss, drawdownStats.currentDrawdownPercent, currency]);

  // Request browser permissions & test trigger alert instantly
  const handleTestNotification = async () => {
    setIsTestSuccess(false);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Browser Anda tidak mendukung Notifikasi Desktop.');
      return;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
      setNotificationPermission(permission);
    }

    // Play test audio
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.15); // E5
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch (e) {}

    // Send mock notification
    if (permission === 'granted') {
      try {
        new Notification('🛡️ Proteksi Jurnal Trading Aktif', {
          body: 'Notifikasi desktop berhasil diaktifkan untuk menjaga disiplin drawdown Anda!',
          tag: 'test-notification'
        });
        setIsTestSuccess(true);
        setEnableDesktopNotifications(true);
      } catch (e) {
        console.warn('Mock notification blocked or failed', e);
      }
    } else {
      alert('Izin notifikasi ditolak oleh sistem. Menggunakan alarm audio + banner di dalam aplikasi.');
    }
  };

  const handleRequestPermissionOnly = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        setEnableDesktopNotifications(true);
      }
    }
  };

  // Calculate percentages for progress bars
  const dailyLossPercent = useMemo(() => {
    if (dailyLossLimit <= 0) return 0;
    return Math.min(100, (todayLoss / dailyLossLimit) * 100);
  }, [todayLoss, dailyLossLimit]);

  const portfolioDrawdownPercent = useMemo(() => {
    if (drawdownPercentLimit <= 0) return 0;
    return Math.min(100, (drawdownStats.currentDrawdownPercent / drawdownPercentLimit) * 100);
  }, [drawdownStats.currentDrawdownPercent, drawdownPercentLimit]);

  return (
    <div className="bg-slate-900/40 rounded-3xl p-6 border border-slate-800/80 backdrop-blur-md mb-8 relative overflow-hidden" id="capital-protector-panel">
      {/* Breached Banner Alert */}
      <AnimatePresence>
        {isBreached && !isAlertDismissed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="bg-gradient-to-r from-rose-950/60 to-amber-950/40 border border-rose-500/30 p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl shadow-rose-950/15 animate-pulse-subtle relative">
              <div className="flex gap-3.5 items-start">
                <div className="p-2.5 bg-rose-500/25 border border-rose-400/40 rounded-xl text-rose-400 shrink-0 mt-0.5 sm:mt-0">
                  <ShieldAlert size={20} className="animate-bounce" />
                </div>
                <div>
                  <h4 className="text-sm font-black font-display text-rose-200 tracking-tight flex items-center gap-2">
                    STOP-LOSS WARNING: LIMIT TRADING TERLAMPAUI!
                  </h4>
                  <p className="text-slate-300 text-xs mt-1 max-w-2xl leading-relaxed">
                    {isDailyLimitBreached && isDrawdownBreached ? (
                      <span>Anda telah melewati batas kerugian harian maksimum dan batas drawdown portofolio. Sangat disarankan untuk <strong>menghentikan aktivitas trading hari ini</strong> guna mencegah emosi pasar merusak modal.</span>
                    ) : isDailyLimitBreached ? (
                      <span>Kerugian hari ini yaitu <strong>{formatCurrency(todayLoss, currency)}</strong> telah melewati batas harian disiplin Anda sebesar <strong>{formatCurrency(dailyLossLimit, currency)}</strong>. Berhentilah sejenak, evaluasi, dan lindungi modal Anda.</span>
                    ) : (
                      <span>Drawdown portofolio saat ini mencapai <strong>{drawdownStats.currentDrawdownPercent.toFixed(2)}%</strong> (Batas: {drawdownPercentLimit}%). Pasar sedang menantang strategi Anda; kurangi ukuran lot (lot-sizing) Anda atau rehat trading.</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-end">
                <button
                  onClick={() => setIsAlertDismissed(true)}
                  className="px-3 py-1.5 bg-slate-950 hover:bg-slate-900 text-slate-400 hover:text-slate-200 text-[10px] font-bold border border-slate-800 rounded-lg cursor-pointer transition-all shrink-0"
                >
                  Sembunyikan
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Header Row */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-5 border-b border-slate-855/40">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold tracking-wider uppercase mb-2 text-indigo-300">
            <ShieldAlert size={11} className="animate-pulse text-indigo-400" />
            Risk Advisory & Capital Protector
          </div>
          <h3 className="text-lg font-bold font-display text-slate-100 tracking-tight flex items-center gap-2">
            Disiplin Drawdown & Pelindung Kerugian
          </h3>
          <p className="text-slate-400 text-xs mt-1">
            Peringatan stop-loss instan via notifikasi desktop dan alarm visual untuk menertibkan emosi trading serta melestarikan modal kerja Anda.
          </p>
        </div>

        {/* Buttons for fast interaction */}
        <div className="flex items-center gap-2">
          {/* Sound Toggle */}
          <button
            onClick={() => setEnableSound(!enableSound)}
            className={`p-2 rounded-xl border transition-all cursor-pointer ${
              enableSound 
                ? 'bg-slate-950 text-indigo-400 border-indigo-500/20 hover:bg-slate-900' 
                : 'bg-slate-950 text-slate-500 border-slate-900 hover:bg-slate-900'
            }`}
            title={enableSound ? 'Alarm suara aktif (Klik untuk matikan)' : 'Alarm suara nonaktif (Klik untuk hidupkan)'}
          >
            {enableSound ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          {/* Settings Trigger Toggle */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              showSettings 
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-md' 
                : 'bg-slate-950 hover:bg-slate-900 text-slate-300 border-slate-800'
            }`}
          >
            <Settings size={14} className={showSettings ? 'rotate-45 transition-transform' : ''} />
            <span>Kelola Batas Risiko</span>
          </button>
        </div>
      </div>

      {/* Grid Layout: Risk Status Trackers vs Action Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* TRACKER 1: DAILY DRAWDOWN / LOSS */}
        <div className={`p-5 rounded-2xl border transition-all relative ${
          isDailyLimitBreached 
            ? 'bg-rose-950/20 border-rose-500/40 shadow-lg shadow-rose-950/5' 
            : 'bg-slate-950/40 border-slate-900/60'
        }`}>
          <div className="flex justify-between items-start mb-3">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Kerugian Hari Ini (Daily Loss)</span>
              <span className={`text-xl font-black font-mono tracking-tight block mt-1 ${isDailyLimitBreached ? 'text-rose-400' : todayLoss > 0 ? 'text-amber-500' : 'text-slate-300'}`}>
                {formatCurrency(todayLoss, currency)}
              </span>
            </div>
            <div className={`p-2.5 rounded-xl border ${
              isDailyLimitBreached 
                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 animate-pulse' 
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}>
              <Flame size={16} />
            </div>
          </div>

          {/* Progress bar to visual limit */}
          <div className="space-y-1.5 mt-4">
            <div className="flex justify-between text-[10px] font-bold">
              <span className="text-slate-400">Limit Maksimal Harian:</span>
              <span className={isDailyLimitBreached ? 'text-rose-400 font-extrabold' : 'text-slate-300'}>
                {formatCurrency(dailyLossLimit, currency)}
              </span>
            </div>
            <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800/40">
              <div 
                className={`h-2 rounded-full transition-all duration-500 ${
                  isDailyLimitBreached 
                    ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' 
                    : dailyLossPercent > 75 
                    ? 'bg-amber-500' 
                    : 'bg-indigo-500'
                }`}
                style={{ width: `${dailyLossPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] text-slate-500 font-semibold font-mono">
              <span>{dailyLossPercent.toFixed(0)}% Terpakai</span>
              <span>Sisa Proteksi: {dailyLossLimit > todayLoss ? formatCurrency(dailyLossLimit - todayLoss, currency) : 'Rp 0'}</span>
            </div>
          </div>
        </div>

        {/* TRACKER 2: PORTFOLIO PEAK DRAWDOWN */}
        <div className={`p-5 rounded-2xl border transition-all relative ${
          isDrawdownBreached 
            ? 'bg-rose-950/20 border-rose-500/40 shadow-lg shadow-rose-950/5' 
            : 'bg-slate-950/40 border-slate-900/60'
        }`}>
          <div className="flex justify-between items-start mb-3">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block font-display">Drawdown Portofolio Aktif</span>
              <span className={`text-xl font-black font-mono tracking-tight block mt-1 ${isDrawdownBreached ? 'text-rose-400' : drawdownStats.currentDrawdown > 0 ? 'text-amber-500' : 'text-slate-300'}`}>
                {drawdownStats.currentDrawdownPercent.toFixed(2)}% <span className="text-xs font-medium text-slate-500">(-{formatCurrency(drawdownStats.currentDrawdown, currency)})</span>
              </span>
            </div>
            <div className={`p-2.5 rounded-xl border ${
              isDrawdownBreached 
                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 animate-pulse' 
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}>
              <TrendingDown size={16} />
            </div>
          </div>

          {/* Progress bar to visual limit */}
          <div className="space-y-1.5 mt-4">
            <div className="flex justify-between text-[10px] font-bold">
              <span className="text-slate-400">Limit Maksimal Drawdown:</span>
              <span className={isDrawdownBreached ? 'text-rose-400 font-extrabold' : 'text-slate-300'}>
                {drawdownPercentLimit.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800/40">
              <div 
                className={`h-2 rounded-full transition-all duration-500 ${
                  isDrawdownBreached 
                    ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' 
                    : portfolioDrawdownPercent > 75 
                    ? 'bg-amber-500' 
                    : 'bg-indigo-500'
                }`}
                style={{ width: `${portfolioDrawdownPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] text-slate-500 font-semibold font-mono">
              <span>{portfolioDrawdownPercent.toFixed(0)}% Dari Limit</span>
              <span>Puncak Modal: {formatCurrency(drawdownStats.peakBalance, currency)}</span>
            </div>
          </div>
        </div>

        {/* PANEL 3: REAL-TIME NOTIFICATION CONTROL CENTER */}
        <div className="bg-slate-950/45 p-5 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
          <div>
            <h4 className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2 flex items-center gap-1">
              <Bell size={12} className="text-indigo-400" />
              Notifikasi Desktop Browser
            </h4>

            {notificationPermission === 'granted' ? (
              <div className="space-y-2 mt-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-300 font-semibold">
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  <span>Izin Notifikasi Aktif</span>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal">
                  Sistem akan otomatis memunculkan pop-up jendela notifikasi desktop OS saat transaksi jurnal melampaui limit stop-loss Anda.
                </p>
              </div>
            ) : notificationPermission === 'denied' ? (
              <div className="space-y-2 mt-1">
                <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold">
                  <BellOff size={14} />
                  <span>Izin Notifikasi Ditolak</span>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal">
                  Sistem browser memblokir notifikasi. Kami akan tetap menyalakan sirene bleep audio synth dan banner internal untuk melindungi modal Anda.
                </p>
              </div>
            ) : (
              <div className="space-y-2 mt-1">
                <p className="text-[10px] text-slate-400 leading-normal">
                  Aktifkan izin notifikasi desktop untuk menerima peringatan real-time instan meskipun tab browser Anda sedang di latar belakang.
                </p>
                <button
                  onClick={handleRequestPermissionOnly}
                  className="w-full py-1.5 text-center bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/20 text-indigo-300 font-bold text-[10px] rounded-lg transition-all cursor-pointer"
                >
                  Minta Akses Sistem Notifikasi
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-2 mt-3 pt-3 border-t border-slate-900">
            <button
              onClick={handleTestNotification}
              className={`flex-1 py-2 text-center text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                isTestSuccess 
                  ? 'bg-emerald-950/30 text-emerald-400 border border-emerald-500/20' 
                  : 'bg-slate-900 hover:bg-slate-850 text-slate-300 border border-slate-800'
              }`}
            >
              <Play size={10} className={isTestSuccess ? '' : 'text-indigo-400'} />
              {isTestSuccess ? 'Uji Sukses! ✓' : 'Uji Proteksi Notifikasi'}
            </button>
          </div>
        </div>

      </div>

      {/* DYNAMIC COLLAPSIBLE CONFIGURATION PANEL */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-slate-900 mt-6 pt-5"
          >
            <div className="bg-slate-950/50 rounded-2xl p-5 border border-slate-900/60">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-xs font-black font-display text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Settings size={13} className="text-indigo-400" />
                  Konfigurasi Toleransi Risiko (Stop-Loss Limits)
                </h4>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="text-slate-500 hover:text-slate-300 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* Setting 1: Daily Loss Limit */}
                <div>
                  <label className="block text-slate-300 text-[10px] font-bold uppercase tracking-wider mb-2">
                    Batas Kerugian Harian Maksimal
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500 font-mono">
                      {currency}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={dailyLossLimit || ''}
                      onChange={(e) => setDailyLossLimit(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full pl-12 pr-3 py-2 text-xs bg-slate-950 border border-slate-850 rounded-xl text-slate-100 focus:outline-hidden focus:border-indigo-500 font-mono font-extrabold"
                      placeholder="Contoh: 500"
                    />
                  </div>
                  <span className="text-[9px] text-slate-500 mt-1.5 block leading-normal">
                    Jika total kerugian dari transaksi yang ditutup hari ini melampaui nominal ini, alarm stop-loss proteksi akan berbunyi.
                  </span>
                </div>

                {/* Setting 2: Drawdown Percent Limit */}
                <div>
                  <label className="block text-slate-300 text-[10px] font-bold uppercase tracking-wider mb-2">
                    Batas Drawdown Portofolio (%)
                  </label>
                  <div className="relative">
                    <span className="absolute right-3 top-2.5 text-xs font-bold text-slate-500 font-mono">
                      %
                    </span>
                    <input
                      type="number"
                      min="0.1"
                      max="100"
                      step="0.1"
                      value={drawdownPercentLimit || ''}
                      onChange={(e) => setDrawdownPercentLimit(Math.max(0.1, Math.min(100, parseFloat(e.target.value) || 0.1)))}
                      className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-850 rounded-xl text-slate-100 focus:outline-hidden focus:border-indigo-500 font-mono font-extrabold"
                      placeholder="Contoh: 5.0"
                    />
                  </div>
                  <span className="text-[9px] text-slate-500 mt-1.5 block leading-normal">
                    Toleransi penurunan maksimal saldo akun trading dari puncak modal tertinggi (High Watermark). Standar aman: 5.0% - 10.0%.
                  </span>
                </div>

                {/* Setting 3: Preference Toggles */}
                <div className="space-y-3 lg:pt-1">
                  <span className="block text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">Pilihan Notifikasi</span>
                  
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enableDesktopNotifications}
                      onChange={(e) => {
                        if (e.target.checked && Notification.permission !== 'granted') {
                          handleRequestPermissionOnly();
                        } else {
                          setEnableDesktopNotifications(e.target.checked);
                        }
                      }}
                      className="w-4 h-4 bg-slate-950 border-slate-800 rounded focus:ring-0 focus:ring-offset-0 text-indigo-600 cursor-pointer"
                    />
                    <span className="text-xs text-slate-300 font-medium">Notifikasi Desktop OS</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={enableSound}
                      onChange={(e) => setEnableSound(e.target.checked)}
                      className="w-4 h-4 bg-slate-950 border-slate-800 rounded focus:ring-0 focus:ring-offset-0 text-indigo-600 cursor-pointer"
                    />
                    <span className="text-xs text-slate-300 font-medium">Bleep Audio & Sirene Synth</span>
                  </label>
                </div>
              </div>

              {/* Informative tips block */}
              <div className="mt-5 pt-4 border-t border-slate-900 text-[10px] text-slate-400 flex items-start gap-2 leading-relaxed">
                <Info size={14} className="text-indigo-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Tip Proteksi Modal:</strong> Drawdown adalah realitas trading. Dengan membatasi drawdown harian, Anda memberi diri Anda kesempatan untuk bertahan dan berdagang esok hari. Jika sistem notifikasi berbunyi, segera tutup terminal Anda, berjalan-jalan, dan kembali besok dengan pikiran yang tenang.
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
