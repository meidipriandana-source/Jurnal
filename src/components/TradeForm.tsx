/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, Plus, Tag } from 'lucide-react';
import { Trade } from '../types';
import { generateId } from '../utils';

interface TradeFormProps {
  tradeToEdit: Trade | null;
  trades: Trade[];
  currency: 'IDR' | 'USD';
  onSave: (trade: Trade) => void;
  onClose: () => void;
}

const POPULAR_TAGS = ['Scalping', 'Swing', 'Breakout', 'Momentum', 'FOMO', 'Reversal', 'Trend Following'];

export default function TradeForm({ tradeToEdit, trades, currency, onSave, onClose }: TradeFormProps) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('12:00');
  const [symbol, setSymbol] = useState('');
  const [type, setType] = useState<'BUY' | 'SELL'>('BUY');
  const [entryPrice, setEntryPrice] = useState<number | ''>('');
  const [exitPrice, setExitPrice] = useState<number | ''>('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [strategy, setStrategy] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [error, setError] = useState('');
  const [stopLoss, setStopLoss] = useState<number | ''>('');
  const [takeProfit, setTakeProfit] = useState<number | ''>('');

  // Dynamic validation logic
  const logicValidation = React.useMemo(() => {
    const warnings: string[] = [];
    const errors: string[] = [];
    let estimatedPnlStr = '';
    let estimatedRoiStr = '';
    let isWin = false;
    let isLoss = false;
    let isBep = false;

    const entry = Number(entryPrice);
    const exit = exitPrice === '' ? 0 : Number(exitPrice);
    const qty = Number(quantity);

    if (entryPrice !== '' && entry <= 0) {
      errors.push('Harga Masuk (Entry) harus lebih besar dari 0.');
    }
    if (quantity !== '' && qty <= 0) {
      errors.push('Jumlah / Ukuran Lot harus lebih besar dari 0.');
    }
    if (exitPrice !== '' && exit < 0) {
      errors.push('Harga Keluar (Exit) tidak boleh kurang dari 0.');
    }

    // --- START SMART TRADE REVIEW SCAN ---
    // Fetch historical average win of closed winning trades
    const closedWins = trades.filter(t => t.status === 'WIN');
    const averageWin = closedWins.length > 0 
      ? closedWins.reduce((sum, t) => sum + t.pnl, 0) / closedWins.length
      : 0;

    // A. Check Stop Loss in real time if entered
    if (stopLoss !== '' && entry > 0 && qty > 0) {
      const slVal = Number(stopLoss);
      if (slVal <= 0) {
        errors.push('Stop Loss (SL) harus lebih besar dari 0 jika dicantumkan.');
      } else {
        // Validate SL side
        if (type === 'BUY' && slVal >= entry) {
          errors.push('Untuk posisi BUY, Stop Loss harus berada di BAWAH Harga Masuk.');
        } else if (type === 'SELL' && slVal <= entry) {
          errors.push('Untuk posisi SELL, Stop Loss harus berada di ATAS Harga Masuk.');
        } else {
          // Calculate potential risk
          const potentialRisk = Math.abs(entry - slVal) * qty;
          if (averageWin > 0 && potentialRisk > averageWin) {
            warnings.push(`💡 Smart Review: Potensi risiko Stop Loss Anda (${potentialRisk.toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}) lebih lebar dibandingkan dengan target profit rata-rata Anda (${averageWin.toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}) berbasis data historis! Ini membuat rasio keuntungan Anda kurang ideal.`);
          }
        }
      }
    }

    // B. Check Take Profit side
    if (takeProfit !== '' && entry > 0) {
      const tpVal = Number(takeProfit);
      if (tpVal <= 0) {
        errors.push('Take Profit (TP) harus lebih besar dari 0 jika dicantumkan.');
      } else {
        if (type === 'BUY' && tpVal <= entry) {
          errors.push('Untuk posisi BUY, Take Profit harus berada di ATAS Harga Masuk.');
        } else if (type === 'SELL' && tpVal >= entry) {
          errors.push('Untuk posisi SELL, Take Profit harus berada di BAWAH Harga Masuk.');
        }
      }
    }

    // C. Check Risk-Reward Ratio if both SL and TP are set
    if (stopLoss !== '' && takeProfit !== '' && entry > 0) {
      const slVal = Number(stopLoss);
      const tpVal = Number(takeProfit);
      const risk = Math.abs(entry - slVal);
      const reward = Math.abs(tpVal - entry);
      if (risk > 0) {
        const rr = parseFloat((reward / risk).toFixed(2));
        if (rr < 1.5) {
          warnings.push(`💡 Smart Review: Rasio Risk-to-Reward Anda (${rr}:1) kurang dari 1.5. Target profit terlalu sempit dibandingkan risiko batas rugi.`);
        }
      }
    }

    // D. Analyze strategy win rate in real time
    if (strategy && strategy !== 'Umum') {
      const stratTrades = trades.filter(t => t.strategy === strategy && t.status !== 'OPEN');
      if (stratTrades.length >= 3) {
        const winsCount = stratTrades.filter(t => t.status === 'WIN').length;
        const wr = (winsCount / stratTrades.length) * 100;
        if (wr < 40) {
          warnings.push(`💡 Smart Review: Strategi '${strategy}' memiliki win-rate rendah (${wr.toFixed(0)}%) di jurnal Anda. Pastikan Anda hanya masuk posisi jika konfirmasi setup sangat valid.`);
        }
      }
    }
    // --- END SMART TRADE REVIEW SCAN ---

    if (entry > 0 && exit > 0 && qty > 0) {
      let pnl = 0;
      let roi = 0;

      if (type === 'BUY') {
        pnl = (exit - entry) * qty;
        roi = ((exit - entry) / entry) * 100;
        
        if (exit < entry) {
          warnings.push(`Peringatan: Posisi BUY (Long) namun Harga Keluar (${exit}) lebih rendah dari Harga Masuk (${entry}). Ini akan dicatat sebagai RUGI (LOSS).`);
          isLoss = true;
          // E. Check if actual loss exceeds historical average win (The requested example)
          if (averageWin > 0 && Math.abs(pnl) > averageWin) {
            warnings.push(`💡 Smart Review: Stop loss Anda terlalu lebar (${Math.abs(pnl).toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}) dibandingkan dengan target profit rata-rata Anda (${averageWin.toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}) berbasis data historis!`);
          }
        } else if (exit > entry) {
          isWin = true;
        } else {
          isBep = true;
        }
      } else {
        pnl = (entry - exit) * qty;
        roi = ((entry - exit) / entry) * 100;

        if (exit > entry) {
          warnings.push(`Peringatan: Posisi SELL (Short) namun Harga Keluar (${exit}) lebih tinggi dari Harga Masuk (${entry}). Ini akan dicatat sebagai RUGI (LOSS).`);
          isLoss = true;
          // E. Check if actual loss exceeds historical average win (The requested example)
          if (averageWin > 0 && Math.abs(pnl) > averageWin) {
            warnings.push(`💡 Smart Review: Stop loss Anda terlalu lebar (${Math.abs(pnl).toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}) dibandingkan dengan target profit rata-rata Anda (${averageWin.toLocaleString('id-ID', { maximumFractionDigits: 0 })} ${currency}) berbasis data historis!`);
          }
        } else if (exit < entry) {
          isWin = true;
        } else {
          isBep = true;
        }
      }

      estimatedPnlStr = pnl.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      estimatedRoiStr = (roi >= 0 ? '+' : '') + roi.toFixed(2) + '%';

      if (Math.abs(roi) > 500) {
        warnings.push(`Peringatan: Perubahan harga (ROI) sangat ekstrem (${roi.toFixed(0)}%). Pastikan desimal atau satuan harga sudah tepat.`);
      }
    }

    return { warnings, errors, estimatedPnlStr, estimatedRoiStr, isWin, isLoss, isBep };
  }, [entryPrice, exitPrice, quantity, type, stopLoss, takeProfit, strategy, trades, currency]);

  // Auto-fill form when editing an existing trade
  useEffect(() => {
    if (tradeToEdit) {
      setDate(tradeToEdit.date);
      setTime(tradeToEdit.time || '12:00');
      setSymbol(tradeToEdit.symbol);
      setType(tradeToEdit.type);
      setEntryPrice(tradeToEdit.entryPrice);
      setExitPrice(tradeToEdit.exitPrice === 0 ? '' : tradeToEdit.exitPrice);
      setQuantity(tradeToEdit.quantity);
      setStrategy(tradeToEdit.strategy);
      setNotes(tradeToEdit.notes || '');
      setTags(tradeToEdit.tags || []);
      setStopLoss(tradeToEdit.stopLoss !== undefined && tradeToEdit.stopLoss !== null ? tradeToEdit.stopLoss : '');
      setTakeProfit(tradeToEdit.takeProfit !== undefined && tradeToEdit.takeProfit !== null ? tradeToEdit.takeProfit : '');
    } else {
      // Set default date to today
      const today = new Date().toISOString().split('T')[0];
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      setDate(today);
      setTime(currentHHMM);
      setSymbol('');
      setType('BUY');
      setEntryPrice('');
      setExitPrice('');
      setQuantity('');
      setStrategy('Support Bounce');
      setNotes('');
      setTags([]);
      setStopLoss('');
      setTakeProfit('');
    }
    setTagInput('');
    setError('');
  }, [tradeToEdit]);

  const handleAddTag = (tagText: string) => {
    const formattedTag = tagText.trim();
    if (!formattedTag) return;
    if (tags.some(t => t.toLowerCase() === formattedTag.toLowerCase())) {
      setTagInput('');
      return;
    }
    setTags([...tags, formattedTag]);
    setTagInput('');
  };

  const handleRemoveTag = (indexToRemove: number) => {
    setTags(tags.filter((_, idx) => idx !== indexToRemove));
  };

  const togglePopularTag = (popularTag: string) => {
    if (tags.some(t => t.toLowerCase() === popularTag.toLowerCase())) {
      setTags(tags.filter(t => t.toLowerCase() !== popularTag.toLowerCase()));
    } else {
      setTags([...tags, popularTag]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!date || !symbol || !entryPrice || !quantity) {
      setError('Mohon isi semua field wajib: Tanggal, Simbol, Harga Masuk, dan Jumlah.');
      return;
    }

    if (logicValidation.errors.length > 0) {
      setError(logicValidation.errors[0]);
      return;
    }

    const entry = Number(entryPrice);
    const exit = exitPrice === '' ? 0 : Number(exitPrice);
    const qty = Number(quantity);

    if (entry <= 0 || qty <= 0) {
      setError('Harga Masuk dan Jumlah/Ukuran harus lebih besar dari 0.');
      return;
    }

    if (exitPrice !== '' && exit < 0) {
      setError('Harga Keluar tidak boleh negatif.');
      return;
    }

    // Determine status
    let status: 'WIN' | 'LOSS' | 'OPEN' = 'OPEN';
    let pnl = 0;
    let roi = 0;

    if (exit > 0) {
      if (type === 'BUY') {
        pnl = (exit - entry) * qty;
        roi = ((exit - entry) / entry) * 100;
      } else {
        pnl = (entry - exit) * qty;
        roi = ((entry - exit) / entry) * 100;
      }
      status = pnl >= 0 ? 'WIN' : 'LOSS';
    } else {
      status = 'OPEN';
      pnl = 0;
      roi = 0;
    }

    const tradeData: Trade = {
      id: tradeToEdit ? tradeToEdit.id : generateId(),
      date,
      time: time || '12:00',
      symbol: symbol.toUpperCase().trim(),
      type,
      entryPrice: entry,
      exitPrice: exit,
      quantity: qty,
      pnl: parseFloat(pnl.toFixed(2)),
      roi: parseFloat(roi.toFixed(2)),
      status,
      strategy: strategy.trim() || 'Umum',
      notes: notes.trim(),
      tags,
      stopLoss: stopLoss !== '' ? Number(stopLoss) : undefined,
      takeProfit: takeProfit !== '' ? Number(takeProfit) : undefined
    };

    onSave(tradeData);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden transform transition-all duration-300">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-800 bg-slate-950/40">
          <div>
            <h3 className="text-slate-100 font-bold font-display text-base">
              {tradeToEdit ? 'Ubah Riwayat Transaksi' : 'Tambah Transaksi Manual'}
            </h3>
            <p className="text-slate-400 text-xs mt-1">
              {tradeToEdit ? 'Ubah rincian transaksi trading terpilih Anda.' : 'Pencatatan data transaksi secara manual.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Date */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Tanggal *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 transition-all"
              />
            </div>

            {/* Time */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Jam Entri *</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 transition-all font-mono"
              />
            </div>

            {/* Symbol */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Simbol / Pair *</label>
              <input
                type="text"
                required
                placeholder="Contoh: BTCUSD"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 uppercase font-mono tracking-wider transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Type Buy/Sell Selector */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Tipe Aksi *</label>
              <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800/60">
                <button
                  type="button"
                  onClick={() => setType('BUY')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    type === 'BUY'
                      ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 font-bold shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setType('SELL')}
                  className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    type === 'SELL'
                      ? 'bg-rose-600/20 text-rose-400 border border-rose-500/30 font-bold shadow-md'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>

            {/* Size / Qty */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Jumlah / Ukuran Lot *</label>
              <input
                type="number"
                step="any"
                required
                placeholder="Contoh: 0.5 atau 100"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value !== '' ? Number(e.target.value) : '')}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Entry Price */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Harga Masuk (Entry) *</label>
              <input
                type="number"
                step="any"
                required
                placeholder="Contoh: 62500"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value !== '' ? Number(e.target.value) : '')}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all font-mono"
              />
            </div>

            {/* Exit Price */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5">Harga Keluar (Exit)</label>
              <input
                type="number"
                step="any"
                placeholder="Kosongkan jika masih OPEN"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value !== '' ? Number(e.target.value) : '')}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Stop Loss (SL) */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5 flex items-center gap-1">
                Stop Loss (SL)
                <span className="text-[10px] text-slate-500 font-normal">(Opsional)</span>
              </label>
              <input
                type="number"
                step="any"
                placeholder="Batas Stop Loss"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value !== '' ? Number(e.target.value) : '')}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all font-mono"
              />
            </div>

            {/* Take Profit (TP) */}
            <div>
              <label className="block text-slate-300 text-xs font-semibold mb-1.5 flex items-center gap-1">
                Take Profit (TP)
                <span className="text-[10px] text-slate-500 font-normal">(Opsional)</span>
              </label>
              <input
                type="number"
                step="any"
                placeholder="Batas Take Profit"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value !== '' ? Number(e.target.value) : '')}
                className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all font-mono"
              />
            </div>
          </div>

          {/* Real-time Logic Validation & Estimations */}
          {(logicValidation.warnings.length > 0 || logicValidation.errors.length > 0 || logicValidation.estimatedPnlStr !== '') && (
            <div className="p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-xl space-y-2 text-[11px] animate-fade-in" id="trade-form-logic-validation">
              <div className="flex items-center justify-between border-b border-slate-800/50 pb-1.5">
                <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px] flex items-center gap-1">
                  <AlertCircle size={10} className="text-indigo-400" />
                  Validasi & Estimasi Logika Transaksi
                </span>
                {logicValidation.estimatedPnlStr !== '' && (
                  <span className={`font-mono font-bold px-1.5 py-0.5 rounded-md ${
                    logicValidation.isWin 
                      ? 'text-emerald-400 bg-emerald-500/5' 
                      : logicValidation.isLoss 
                      ? 'text-rose-400 bg-rose-500/5' 
                      : 'text-slate-400 bg-slate-800/30'
                  }`}>
                    P&L: {logicValidation.isWin ? '+' : ''}{logicValidation.estimatedPnlStr} ({logicValidation.estimatedRoiStr})
                  </span>
                )}
              </div>

              {/* Error list */}
              {logicValidation.errors.map((err, idx) => (
                <div key={`err-${idx}`} className="text-rose-400 flex items-start gap-1.5 font-medium leading-relaxed">
                  <span className="shrink-0 text-rose-500">•</span>
                  <span>{err}</span>
                </div>
              ))}

              {/* Warning list */}
              {logicValidation.warnings.map((warn, idx) => (
                <div key={`warn-${idx}`} className="text-amber-400 flex items-start gap-1.5 font-medium leading-relaxed">
                  <span className="shrink-0 text-amber-500">•</span>
                  <span>{warn}</span>
                </div>
              ))}

              {/* If no errors/warnings but exit is entered, show logic status */}
              {logicValidation.errors.length === 0 && logicValidation.warnings.length === 0 && logicValidation.estimatedPnlStr !== '' && (
                <div className="text-emerald-400 flex items-start gap-1.5 font-medium">
                  <span className="shrink-0 text-emerald-500">✓</span>
                  <span>Logika transaksi valid. Posisi {type} ditutup dengan status {logicValidation.isWin ? 'UNTUNG (WIN)' : logicValidation.isLoss ? 'RUGI (LOSS)' : 'IMPAS (BEP)'}.</span>
                </div>
              )}
            </div>
          )}

          {/* Strategy */}
          <div>
            <label className="block text-slate-300 text-xs font-semibold mb-1.5">Strategi / Setup Pendukung</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 transition-all"
            >
              <option value="Support Bounce">Support Bounce (Pantulan Support)</option>
              <option value="Resistance Breakout">Resistance Breakout</option>
              <option value="EMA Crossover">EMA Crossover</option>
              <option value="Fibonacci Retracement">Fibonacci Retracement</option>
              <option value="Mean Reversion">Mean Reversion</option>
              <option value="News Trading">News Trading (Trading Berita)</option>
              <option value="Umum">Umum / Lainnya</option>
            </select>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-slate-300 text-xs font-semibold mb-1.5 flex items-center gap-1.5">
              <Tag size={12} className="text-indigo-400" />
              Tagging Transaksi (Metode / Sifat)
            </label>
            
            {/* Tag input and Add button */}
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                placeholder="Tambah tag kustom..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag(tagInput);
                  }
                }}
                className="flex-1 px-3.5 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all font-medium font-sans"
              />
              <button
                type="button"
                onClick={() => handleAddTag(tagInput)}
                className="px-3 py-1.5 bg-slate-800/80 hover:bg-slate-800 text-indigo-400 border border-slate-800 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-all shrink-0"
              >
                <Plus size={13} />
                Tambah
              </button>
            </div>

            {/* List of active tags */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2.5 max-h-24 overflow-y-auto p-1 bg-slate-950/20 rounded-lg">
                {tags.map((tag, idx) => (
                  <span
                    key={`tag-${idx}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded-md text-[10px] font-extrabold tracking-wider uppercase"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(idx)}
                      className="text-indigo-400 hover:text-rose-400 transition-colors ml-0.5 cursor-pointer"
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Popular tags suggestions toggles */}
            <div className="space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Saran Tag Populer:</span>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_TAGS.map((popTag) => {
                  const isSelected = tags.some(t => t.toLowerCase() === popTag.toLowerCase());
                  return (
                    <button
                      key={`pop-${popTag}`}
                      type="button"
                      onClick={() => togglePopularTag(popTag)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-all border cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40 font-bold shadow-xs'
                          : 'bg-slate-950/60 text-slate-500 border-slate-800/60 hover:text-slate-400 hover:bg-slate-900'
                      }`}
                    >
                      {popTag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-slate-300 text-xs font-semibold mb-1.5">Catatan / Refleksi</label>
            <textarea
              placeholder="Tulis alasan masuk posisi, kondisi psikologis, atau kesimpulan dari trade ini..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2 text-sm bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 resize-none transition-all"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end pt-4 border-t border-slate-800 bg-transparent">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition-all cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/25 inline-flex items-center gap-1.5 transition-all hover:scale-[1.01] cursor-pointer"
            >
              <Save size={14} />
              Simpan Transaksi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
