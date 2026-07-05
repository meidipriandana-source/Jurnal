import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  Calendar, 
  AlertTriangle, 
  RefreshCw, 
  ExternalLink, 
  Info, 
  Sparkles, 
  Clock, 
  TrendingUp,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface EconomicEvent {
  time: string;
  currency: string;
  event: string;
  impact: 'HIGH' | 'MEDIUM' | string;
  forecast: string;
  previous: string;
  actual: string;
  description?: string;
}

interface CalendarResponse {
  dateRange: string;
  events: EconomicEvent[];
}

interface Source {
  title: string;
  url: string;
}

export default function EconomicCalendar() {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    // Default to 2026-07-04 as per app local time or system date
    return "2026-07-04";
  });
  
  const [calendarData, setCalendarData] = useState<CalendarResponse | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const fetchCalendar = async (date: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/economic-calendar?date=${date}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      if (result.success) {
        setCalendarData(result.data);
        setSources(result.sources || []);
      } else {
        throw new Error(result.error || "Gagal memproses data kalender ekonomi.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Gagal terhubung dengan server API.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendar(selectedDate);
  }, [selectedDate]);

  const handleRefresh = () => {
    fetchCalendar(selectedDate);
  };

  const handlePresetDate = (daysOffset: number) => {
    const baseDate = new Date("2026-07-04");
    baseDate.setDate(baseDate.getDate() + daysOffset);
    const dateStr = baseDate.toISOString().split('T')[0];
    setSelectedDate(dateStr);
  };

  // Filter events by currency, event title, or impact
  const filteredEvents = calendarData?.events.filter(e => {
    const term = searchTerm.toLowerCase();
    return (
      e.event.toLowerCase().includes(term) ||
      e.currency.toLowerCase().includes(term) ||
      e.impact.toLowerCase().includes(term)
    );
  }) || [];

  return (
    <div className="bg-slate-900/40 rounded-3xl p-6 border border-slate-800/60 shadow-2xl mb-8 relative overflow-hidden" id="economic-calendar-section">
      {/* Background visual accents */}
      <div className="absolute right-0 top-0 w-80 h-80 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute left-0 bottom-0 w-60 h-60 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/60">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-bold tracking-wider uppercase mb-2 text-indigo-300">
            <Sparkles size={11} className="animate-pulse" />
            Gemini Search Grounded
          </div>
          <h3 className="text-xl font-bold tracking-tight text-slate-100 flex items-center gap-2">
            <Globe size={18} className="text-indigo-400" />
            Kalender Ekonomi Terkini
          </h3>
          <p className="text-slate-400 text-xs mt-1">
            Pantau jadwal rilis data ekonomi volatile (seperti NFP, FOMC, CPI) untuk mengantisipasi gejolak pergerakan pasar.
          </p>
        </div>

        {/* Date Filters & Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Preset Buttons */}
          <div className="flex bg-slate-950/60 p-1 rounded-xl border border-slate-800/80">
            <button
              onClick={() => handlePresetDate(0)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                selectedDate === "2026-07-04"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Hari Ini
            </button>
            <button
              onClick={() => handlePresetDate(1)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                selectedDate === "2026-07-05"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Besok
            </button>
            <button
              onClick={() => handlePresetDate(5)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                selectedDate === "2026-07-09"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Minggu Depan
            </button>
          </div>

          {/* Date Picker Input */}
          <div className="relative">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-bold font-mono text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            />
          </div>

          {/* Refresh Button */}
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-200 transition-all hover:bg-slate-900 cursor-pointer disabled:opacity-50 inline-flex items-center justify-center"
            title="Muat ulang rilis data ekonomi dari Google Search"
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin text-indigo-400" : ""} />
          </button>
        </div>
      </div>

      {/* RISK MITIGATION ADVISORY BOX */}
      <div className="my-5 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-3">
        <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-amber-300 font-bold text-xs">Peringatan Volatilitas Rilis Berita</p>
          <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">
            Data dengan label <span className="text-rose-400 font-extrabold font-mono">HIGH</span> biasanya memicu lonjakan harga yang sangat tinggi. Sebaiknya perketat Stop Loss (SL), kurangi ukuran lot menggunakan <span className="text-indigo-400 font-bold">Kalkulator Lot</span>, atau hindari melakukan trading baru 30 menit sebelum dan sesudah rilis data.
          </p>
        </div>
      </div>

      {/* SEARCH AND FILTER BAR */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Cari rilis data (contoh: NFP, CPI, USD, HIGH)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-slate-950/50 border border-slate-800/80 rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="p-2 text-slate-500 hover:text-slate-300 rounded-lg bg-slate-950/50 border border-slate-800/80 cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* DATA CONTENT CONTAINER */}
      <div className="relative min-h-[160px]">
        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-12 gap-3"
            >
              <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-full border border-indigo-500/20 animate-spin">
                <RefreshCw size={24} />
              </div>
              <p className="font-bold text-xs text-slate-300">Menyisir Kalender Ekonomi via Google Search...</p>
              <p className="text-[10px] text-slate-500 text-center max-w-sm">
                Gemini AI sedang mengumpulkan jadwal rilis berita ekonomi, data konsensus, dan rilis sebelumnya secara langsung.
              </p>
            </motion.div>
          ) : error ? (
            <motion.div
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-10 gap-3"
            >
              <div className="p-3 bg-rose-500/10 text-rose-400 rounded-full border border-rose-500/20">
                <AlertTriangle size={24} />
              </div>
              <p className="font-bold text-xs text-slate-300">Gagal Memuat Kalender Ekonomi</p>
              <p className="text-[10px] text-rose-400/80 text-center max-w-sm font-mono">
                {error}
              </p>
              <button
                onClick={handleRefresh}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all mt-2 cursor-pointer"
              >
                Coba Lagi
              </button>
            </motion.div>
          ) : filteredEvents.length > 0 ? (
            <motion.div
              key="content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              <div className="text-right text-[10px] text-slate-500 font-mono pr-2">
                Rentang Data: <span className="text-slate-300 font-bold">{calendarData?.dateRange}</span>
              </div>
              
              <div className="grid grid-cols-1 gap-3">
                {filteredEvents.map((e, index) => {
                  const isHighImpact = e.impact.toUpperCase() === 'HIGH';
                  const isMediumImpact = e.impact.toUpperCase() === 'MEDIUM';

                  return (
                    <div 
                      key={`econ-event-${index}`}
                      className="p-4 bg-slate-950/40 rounded-2xl border border-slate-800/50 hover:border-slate-700/60 transition-all flex flex-col md:flex-row justify-between gap-4"
                    >
                      {/* Left: Time, Currency, Impact, Event Name */}
                      <div className="flex items-start gap-3.5">
                        {/* Time Column */}
                        <div className="flex flex-col items-center justify-center bg-slate-950 p-2 rounded-xl border border-slate-800/80 min-w-[70px] shrink-0 text-center">
                          <Clock size={12} className="text-indigo-400 mb-1" />
                          <span className="font-mono text-[10px] font-bold text-slate-200 leading-none">{e.time}</span>
                        </div>

                        {/* Title details */}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Currency pill */}
                            <span className="px-2 py-0.5 bg-slate-800 text-slate-200 border border-slate-700/50 rounded-lg text-[9px] font-extrabold tracking-wider font-mono uppercase">
                              {e.currency}
                            </span>

                            {/* Impact level */}
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-extrabold tracking-wider uppercase border ${
                              isHighImpact
                                ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                                : isMediumImpact
                                  ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                  : "bg-slate-800 text-slate-400 border-slate-700/50"
                            }`}>
                              {isHighImpact && <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-ping" />}
                              {e.impact}
                            </span>
                          </div>

                          <h4 className="font-bold text-xs sm:text-sm text-slate-100">{e.event}</h4>
                          {e.description && (
                            <p className="text-[11px] text-slate-400 leading-relaxed max-w-2xl">{e.description}</p>
                          )}
                        </div>
                      </div>

                      {/* Right: Forecast vs Previous vs Actual */}
                      <div className="flex items-center justify-between md:justify-end gap-3.5 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800/40 md:min-w-[240px] shrink-0">
                        {/* Forecast */}
                        <div className="text-center bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-900 min-w-[70px]">
                          <p className="text-[8px] text-slate-500 uppercase tracking-wider">Perkiraan</p>
                          <p className="font-mono text-xs font-bold text-slate-300 mt-0.5">{e.forecast}</p>
                        </div>

                        {/* Previous */}
                        <div className="text-center bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-900 min-w-[70px]">
                          <p className="text-[8px] text-slate-500 uppercase tracking-wider">Sebelumnya</p>
                          <p className="font-mono text-xs font-bold text-slate-400 mt-0.5">{e.previous}</p>
                        </div>

                        {/* Actual */}
                        <div className={`text-center px-3 py-1.5 rounded-xl border min-w-[70px] ${
                          e.actual === '-' 
                            ? 'bg-slate-950/60 border-slate-900 text-slate-500' 
                            : 'bg-indigo-600/10 border-indigo-500/20 text-indigo-300'
                        }`}>
                          <p className="text-[8px] text-slate-500 uppercase tracking-wider">Aktual</p>
                          <p className="font-mono text-xs font-extrabold mt-0.5">{e.actual}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-8 text-center text-slate-500 bg-slate-950/40 rounded-2xl border border-slate-800/40"
            >
              <div className="flex flex-col items-center justify-center gap-3">
                <div className="p-3 bg-slate-800/20 text-slate-500 rounded-full border border-slate-800/40">
                  <Calendar size={20} />
                </div>
                <p className="font-bold text-xs text-slate-300">Tidak ada rilis data ekonomi krusial yang ditemukan.</p>
                <p className="text-[10px] text-slate-500">Coba ubah tanggal pencarian atau reset tanggal kembali ke hari ini.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* GOOGLE GROUNDING SOURCES FOOTER */}
      {sources.length > 0 && !isLoading && (
        <div className="mt-6 pt-4 border-t border-slate-800/60">
          <div className="flex items-center gap-1.5 mb-2.5">
            <Info size={11} className="text-indigo-400" />
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold">Sumber Real-time (Google Search Grounding)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sources.map((src, i) => (
              <a
                key={`source-link-${i}`}
                href={src.url}
                target="_blank"
                referrerPolicy="no-referrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-950/80 hover:bg-slate-900 border border-slate-800/80 hover:border-indigo-500/20 rounded-xl text-[10px] text-slate-400 hover:text-indigo-300 font-semibold transition-all"
              >
                <ExternalLink size={10} className="shrink-0 text-slate-500" />
                <span className="truncate max-w-[150px] sm:max-w-xs">{src.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
