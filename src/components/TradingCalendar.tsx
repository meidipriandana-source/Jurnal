/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  BookOpen, 
  Trash2, 
  X, 
  Sparkles, 
  Calendar,
  CheckCircle,
  Activity,
  AlertCircle
} from 'lucide-react';
import { Trade, DailyJournalNote } from '../types';
import { formatCurrency } from '../utils';

interface TradingCalendarProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
}

// Psychological states options
const EMOTION_OPTIONS = [
  { id: 'DISIPLIN', label: '📐 Disiplin', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20', desc: 'Mengikuti rencana trading 100%' },
  { id: 'SABAR', label: '🧘‍♂️ Sabar', color: 'bg-teal-500/10 text-teal-400 border-teal-500/20 hover:bg-teal-500/20', desc: 'Menunggu setup konfirmasi terbaik' },
  { id: 'FOKUS', label: '🎯 Fokus', color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 hover:bg-indigo-500/20', desc: 'Konsentrasi penuh tanpa gangguan' },
  { id: 'FOMO', label: '🚀 FOMO', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20', desc: 'Takut tertinggal pergerakan harga' },
  { id: 'OVERTRADING', label: '🌀 Overtrading', color: 'bg-purple-500/10 text-purple-400 border-purple-500/20 hover:bg-purple-500/20', desc: 'Masuk pasar terlalu sering/banyak' },
  { id: 'RAGU', label: '😨 Ragu-Ragu', color: 'bg-sky-500/10 text-sky-400 border-sky-500/20 hover:bg-sky-500/20', desc: 'Ragu mengeksekusi setup terencana' },
  { id: 'BALASDENDAM', label: '😡 Revenge', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20', desc: 'Mencoba membalas kekalahan sebelumnya' },
];

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export default function TradingCalendar({ trades, currency }: TradingCalendarProps) {
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    // Default to the latest trade date if available, otherwise today
    if (trades.length > 0) {
      const dates = trades.map(t => new Date(t.date).getTime()).filter(t => !isNaN(t));
      if (dates.length > 0) {
        return new Date(Math.max(...dates));
      }
    }
    return new Date();
  });

  const [notes, setNotes] = useState<Record<string, DailyJournalNote>>(() => {
    const saved = localStorage.getItem('jurnal_trading_daily_notes');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse daily notes', e);
      }
    }
    return {};
  });

  // Selected date for details / editing notes
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  
  // Form fields for active editing
  const [editingNote, setEditingNote] = useState<string>('');
  const [editingEmotion, setEditingEmotion] = useState<string>('');
  const [editingDailyNote, setEditingDailyNote] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Sync notes to local storage
  useEffect(() => {
    localStorage.setItem('jurnal_trading_daily_notes', JSON.stringify(notes));
  }, [notes]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Helper: Format year, month, day to YYYY-MM-DD local format
  const getLocalDateKey = (y: number, m: number, d: number) => {
    const mm = String(m + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
  };

  // Navigate months
  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleSelectToday = () => {
    setCurrentDate(new Date());
  };

  // Calendar math
  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  // Group trades by date for calendar day calculations
  const tradesByDate = useMemo(() => {
    const map: Record<string, Trade[]> = {};
    trades.forEach(t => {
      if (t.date) {
        // Standardize key to YYYY-MM-DD
        const key = t.date;
        if (!map[key]) map[key] = [];
        map[key].push(t);
      }
    });
    return map;
  }, [trades]);

  // Handle day click
  const handleDayClick = (dateStr: string) => {
    setSelectedDateStr(dateStr);
    const existing = notes[dateStr];
    if (existing) {
      setEditingNote(existing.note);
      setEditingEmotion(existing.emotion || '');
      setEditingDailyNote(existing.dailyNote || '');
    } else {
      setEditingNote('');
      setEditingEmotion('');
      setEditingDailyNote('');
    }
    setSaveSuccess(false);
  };

  // Save journal note
  const handleSaveNote = () => {
    if (!selectedDateStr) return;

    if (editingNote.trim() === '' && editingEmotion === '' && editingDailyNote.trim() === '') {
      // If empty, treat as delete
      const updated = { ...notes };
      delete updated[selectedDateStr];
      setNotes(updated);
    } else {
      // Save
      setNotes(prev => ({
        ...prev,
        [selectedDateStr]: {
          date: selectedDateStr,
          note: editingNote,
          emotion: editingEmotion,
          dailyNote: editingDailyNote
        }
      }));
    }

    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 2500);
  };

  // Delete note
  const handleDeleteNote = () => {
    if (!selectedDateStr) return;
    if (confirm('Hapus catatan jurnal untuk tanggal ini?')) {
      const updated = { ...notes };
      delete updated[selectedDateStr];
      setNotes(updated);
      setEditingNote('');
      setEditingEmotion('');
      setEditingDailyNote('');
      setSaveSuccess(false);
    }
  };

  // Month Statistics Memo
  const monthStats = useMemo(() => {
    let greenDays = 0;
    let redDays = 0;
    let totalPnl = 0;
    let journaledDays = 0;

    for (let d = 1; d <= totalDays; d++) {
      const dateKey = getLocalDateKey(year, month, d);
      const dayTrades = tradesByDate[dateKey] || [];
      const dayNote = notes[dateKey];

      if (dayNote) {
        journaledDays++;
      }

      if (dayTrades.length > 0) {
        const netPnl = dayTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
        totalPnl += netPnl;
        if (netPnl > 0) {
          greenDays++;
        } else if (netPnl < 0) {
          redDays++;
        }
      }
    }

    return { greenDays, redDays, totalPnl, journaledDays };
  }, [year, month, totalDays, tradesByDate, notes]);

  // Selected date's details
  const selectedDateTrades = useMemo(() => {
    if (!selectedDateStr) return [];
    return tradesByDate[selectedDateStr] || [];
  }, [selectedDateStr, tradesByDate]);

  const selectedDateNetPnl = useMemo(() => {
    return selectedDateTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
  }, [selectedDateTrades]);

  const selectedDateFormatted = useMemo(() => {
    if (!selectedDateStr) return '';
    try {
      const dateObj = new Date(selectedDateStr);
      if (isNaN(dateObj.getTime())) return selectedDateStr;
      return dateObj.toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return selectedDateStr;
    }
  }, [selectedDateStr]);

  return (
    <div className="bg-slate-900/30 border border-slate-800/80 rounded-3xl p-6 backdrop-blur-md shadow-xl mb-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/60 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20 shadow-md">
            <Calendar size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">Kalender & Jurnal Psikologi</h3>
            <p className="text-slate-400 text-xs mt-0.5">Catat refleksi emosi, kestabilan psikologi, dan ulasan trading harian Anda.</p>
          </div>
        </div>

        {/* Calendar Nav Controls */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button 
            onClick={prevMonth}
            className="p-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-100 hover:border-slate-700 transition-all cursor-pointer"
            title="Bulan Sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>
          
          <div className="bg-slate-950 border border-slate-800 px-4 py-2 rounded-xl text-xs font-bold text-slate-200 min-w-[140px] text-center font-display">
            {MONTHS_ID[month]} {year}
          </div>

          <button 
            onClick={nextMonth}
            className="p-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-100 hover:border-slate-700 transition-all cursor-pointer"
            title="Bulan Berikutnya"
          >
            <ChevronRight size={16} />
          </button>

          <button 
            onClick={handleSelectToday}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 text-xs font-bold transition-all cursor-pointer"
          >
            Bulan Ini
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* CALENDAR GRID */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Weekday labels */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS.map((day, i) => (
              <div 
                key={i} 
                className={`text-[11px] font-bold uppercase tracking-wider py-1 ${
                  i === 0 || i === 6 ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {/* Blank Spacers */}
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div 
                key={`empty-${i}`} 
                className="aspect-square bg-slate-950/20 border border-transparent rounded-2xl opacity-20"
              />
            ))}

            {/* Month Days */}
            {Array.from({ length: totalDays }).map((_, i) => {
              const dayNum = i + 1;
              const dateKey = getLocalDateKey(year, month, dayNum);
              const dayTrades = tradesByDate[dateKey] || [];
              const dayNote = notes[dateKey];
              const isSelected = selectedDateStr === dateKey;
              
              // Calculate day profit/loss
              const dayPnl = dayTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
              const hasTrades = dayTrades.length > 0;
              
              // Determine background style based on trades and notes
              let bgStyle = 'bg-slate-950 hover:bg-slate-900 border-slate-900/60';
              let textStyle = 'text-slate-300';
              let pnlBadge = null;

              if (hasTrades) {
                if (dayPnl > 0) {
                  bgStyle = isSelected 
                    ? 'bg-emerald-950/60 border-emerald-500 shadow-md shadow-emerald-500/10' 
                    : 'bg-emerald-950/20 border-emerald-900/40 hover:bg-emerald-950/30';
                  textStyle = 'text-emerald-400 font-bold';
                  pnlBadge = 'text-[9px] font-bold text-emerald-500 font-mono truncate';
                } else if (dayPnl < 0) {
                  bgStyle = isSelected 
                    ? 'bg-rose-950/60 border-rose-500 shadow-md shadow-rose-500/10' 
                    : 'bg-rose-950/20 border-rose-900/40 hover:bg-rose-950/30';
                  textStyle = 'text-rose-400 font-bold';
                  pnlBadge = 'text-[9px] font-bold text-rose-500 font-mono truncate';
                } else {
                  bgStyle = isSelected ? 'bg-slate-900 border-indigo-500' : 'bg-slate-900/80 border-slate-800';
                  textStyle = 'text-slate-200';
                  pnlBadge = 'text-[9px] font-semibold text-slate-500 font-mono';
                }
              } else if (isSelected) {
                bgStyle = 'bg-slate-900 border-indigo-500 shadow-lg shadow-indigo-500/5';
                textStyle = 'text-indigo-400 font-bold';
              }

              return (
                <button
                  key={dayNum}
                  onClick={() => handleDayClick(dateKey)}
                  title={dayNote?.dailyNote ? `Daily Note: ${dayNote.dailyNote}` : (dayNote ? 'Ada catatan jurnal' : undefined)}
                  className={`aspect-square p-2 border-2 rounded-2xl flex flex-col justify-between text-left transition-all relative cursor-pointer hover:scale-[1.02] ${bgStyle}`}
                >
                  {/* Top line: Date and Journal Indicator */}
                  <div className="flex justify-between items-center w-full">
                    <span className={`text-xs ${textStyle}`}>
                      {dayNum}
                    </span>
                    
                    {/* Journal presence badge */}
                    {dayNote && (
                      <span 
                        className="w-4 h-4 bg-indigo-500/20 border border-indigo-500/30 rounded-full flex items-center justify-center text-[9px] text-indigo-400" 
                        title={dayNote.dailyNote || "Ada Catatan Jurnal"}
                      >
                        {dayNote.emotion ? dayNote.emotion.split(' ')[0] : '📝'}
                      </span>
                    )}
                  </div>

                  {/* Bottom line: Net P&L & Daily Note snippet */}
                  <div className="w-full text-center sm:text-left mt-1 overflow-hidden">
                    {hasTrades ? (
                      <span className={pnlBadge}>
                        {dayPnl > 0 ? '+' : ''}
                        {dayPnl === 0 ? '0' : formatCurrency(dayPnl, currency).replace(',00', '').replace('.00', '')}
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-700 block h-3"></span>
                    )}
                    {dayNote?.dailyNote && (
                      <span className="text-[9px] text-indigo-300 font-sans italic truncate block mt-0.5 max-w-full" style={{ fontSize: '8px' }}>
                        {dayNote.dailyNote}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Month Summary Stats */}
          <div className="grid grid-cols-3 gap-3 bg-slate-950/40 p-4 rounded-2xl border border-slate-800/50">
            <div className="space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Hari Hijau (Profit)</span>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span>
                <span className="text-sm font-bold text-slate-100">{monthStats.greenDays} Hari</span>
              </div>
            </div>
            
            <div className="space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Hari Merah (Rugi)</span>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-rose-500 rounded-full"></span>
                <span className="text-sm font-bold text-slate-100">{monthStats.redDays} Hari</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Catatan Jurnal</span>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full"></span>
                <span className="text-sm font-bold text-slate-100">{monthStats.journaledDays} Catatan</span>
              </div>
            </div>
          </div>

        </div>

        {/* SIDE BAR: JOURNAL & REFLECTION FORM */}
        <div className="lg:col-span-5 bg-slate-950/60 rounded-2xl p-5 border border-slate-800/80 flex flex-col justify-between space-y-4">
          {selectedDateStr ? (
            <div className="space-y-4 animate-fade-in flex flex-col h-full justify-between">
              
              {/* Header Info */}
              <div className="space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-indigo-400 font-bold tracking-wider uppercase block">Jurnal Harian</span>
                    <h4 className="text-sm font-bold text-slate-100 mt-0.5">{selectedDateFormatted}</h4>
                  </div>
                  <button 
                    onClick={() => setSelectedDateStr(null)}
                    className="p-1 bg-slate-900 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-100 transition-all cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>

                {/* Perf on that date */}
                {selectedDateTrades.length > 0 ? (
                  <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    selectedDateNetPnl > 0 
                      ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-400' 
                      : 'bg-rose-500/5 border-rose-500/10 text-rose-400'
                  }`}>
                    <div className="flex items-center gap-1.5">
                      <Activity size={13} />
                      <span>{selectedDateTrades.length} Transaksi Selesai</span>
                    </div>
                    <span>Net: {selectedDateNetPnl > 0 ? '+' : ''}{formatCurrency(selectedDateNetPnl, currency)}</span>
                  </div>
                ) : (
                  <div className="p-3 bg-slate-900/50 rounded-xl border border-slate-800/60 text-slate-400 text-xs flex items-center gap-1.5">
                    <AlertCircle size={13} className="text-slate-500 shrink-0" />
                    <span>Tidak ada transaksi tercatat pada tanggal ini.</span>
                  </div>
                )}
              </div>

              {/* Form Input: Daily Note & Main Reflection */}
              <div className="space-y-3.5 flex-1 py-1">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    <BookOpen size={11} className="text-indigo-400" />
                    Daily Note (Catatan Singkat / Alasan Trading)
                  </label>
                  <input
                    type="text"
                    value={editingDailyNote}
                    onChange={(e) => setEditingDailyNote(e.target.value)}
                    placeholder="Contoh: Disiplin, buy breakout XAUUSD sesuai setup harian..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-hidden focus:border-indigo-500 transition-all font-medium"
                    id="trading-calendar-daily-note-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    <BookOpen size={11} className="text-indigo-400" />
                    Catatan Refleksi & Psikologi Lengkap
                  </label>
                  <textarea
                    value={editingNote}
                    onChange={(e) => setEditingNote(e.target.value)}
                    placeholder="Contoh: Mengalami FOMO di sesi pagi karena tidak sabar menunggu konfirmasi breakout. Setelah evaluasi, disiplin kembali terjaga di sesi sore..."
                    rows={3}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-hidden focus:border-indigo-500 transition-all resize-none leading-relaxed"
                  />
                </div>

                {/* State/Emotion tags */}
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Kondisi Mental / Emosi Utama
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EMOTION_OPTIONS.map((opt) => {
                      const isSelected = editingEmotion === opt.label;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setEditingEmotion(isSelected ? '' : opt.label)}
                          className={`px-2.5 py-1.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/15' 
                              : opt.color
                          }`}
                          title={opt.desc}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="space-y-2 pt-3 border-t border-slate-800/40">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer ${
                      saveSuccess 
                        ? 'bg-emerald-600 text-white hover:bg-emerald-600' 
                        : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-600/10'
                    }`}
                  >
                    {saveSuccess ? (
                      <>
                        <CheckCircle size={14} />
                        Berhasil Disimpan!
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} />
                        Simpan Jurnal
                      </>
                    )}
                  </button>

                  {notes[selectedDateStr] && (
                    <button
                      type="button"
                      onClick={handleDeleteNote}
                      className="p-2.5 bg-slate-900 hover:bg-rose-950/20 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-900/40 rounded-xl transition-all cursor-pointer"
                      title="Hapus Jurnal"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                {/* Embedded Trades List for context */}
                {selectedDateTrades.length > 0 && (
                  <div className="bg-slate-950/80 rounded-xl border border-slate-900 p-3 space-y-2 mt-2">
                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Daftar Transaksi Hari Ini:</span>
                    <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-900/60">
                      {selectedDateTrades.map((t, index) => (
                        <div key={t.id || index} className="flex justify-between items-center text-[10px] pt-1.5 first:pt-0">
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded-md font-bold ${
                              t.type === 'BUY' ? 'bg-indigo-500/15 text-indigo-400' : 'bg-pink-500/15 text-pink-400'
                            }`}>
                              {t.type}
                            </span>
                            <span className="font-bold text-slate-300 font-mono">{t.symbol}</span>
                            <span className="text-slate-500 text-[9px]">{t.strategy}</span>
                          </div>
                          <span className={`font-mono font-bold ${
                            t.pnl > 0 ? 'text-emerald-400' : t.pnl < 0 ? 'text-rose-400' : 'text-slate-400'
                          }`}>
                            {t.pnl > 0 ? '+' : ''}{formatCurrency(t.pnl, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="h-full flex flex-col justify-center items-center text-center py-12 px-4 space-y-3.5">
              <div className="p-4 bg-slate-900 rounded-full border border-slate-800 text-slate-500 shadow-inner">
                <BookOpen size={24} />
              </div>
              <div className="space-y-1 max-w-[240px]">
                <h4 className="text-xs font-bold text-slate-200">Refleksi Psikologi Trading</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Pilih salah satu tanggal di kalender untuk mencatat kondisi emosi, menjaga kedisiplinan aturan trading, atau mengevaluasi kekeliruan Anda secara rutin.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
