/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  FileSpreadsheet, 
  Download, 
  Upload, 
  CheckCircle, 
  AlertTriangle, 
  Info,
  RefreshCw
} from 'lucide-react';
import { Trade } from '../types';
import { parseExcelFile, downloadExcelTemplate } from '../utils';

interface ExcelUploadProps {
  onDataUploaded: (trades: Trade[], mode: 'replace' | 'merge') => void;
}

export default function ExcelUpload({ onDataUploaded }: ExcelUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [uploadState, setUploadState] = useState<'idle' | 'parsing' | 'success' | 'error'>('idle');
  const [parsedData, setParsedData] = useState<Trade[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = async (file: File) => {
    if (!file) return;
    
    // Check extension
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls' && ext !== 'csv') {
      setUploadState('error');
      setErrorMessage('Format file tidak didukung. Mohon unggah file Excel (.xlsx, .xls) atau CSV (.csv).');
      return;
    }

    setFileName(file.name);
    setUploadState('parsing');
    setErrorMessage('');

    try {
      const trades = await parseExcelFile(file);
      if (trades.length === 0) {
        throw new Error('Tidak ada baris transaksi yang berhasil diproses. Periksa format kolom Anda.');
      }
      setParsedData(trades);
      setUploadState('success');
    } catch (err: any) {
      setUploadState('error');
      setErrorMessage(err.message || 'Gagal membaca dan mengurai file. Pastikan struktur kolom sesuai.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleApply = (mode: 'replace' | 'merge') => {
    onDataUploaded(parsedData, mode);
    // Reset state
    setUploadState('idle');
    setParsedData([]);
    setFileName('');
  };

  const triggerReset = () => {
    setUploadState('idle');
    setParsedData([]);
    setFileName('');
    setErrorMessage('');
  };

  return (
    <div className="bg-slate-900/40 rounded-2xl border border-slate-800/80 shadow-2xl p-6 mb-8 backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-slate-800/60">
        <div>
          <h3 className="text-slate-100 font-bold font-display text-lg flex items-center gap-2.5">
            <div className="p-1.5 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">
              <FileSpreadsheet size={18} />
            </div>
            Impor Jurnal dari Excel / CSV
          </h3>
          <p className="text-slate-400 text-xs mt-1">
            Unggah file catatan trading Anda dari MetaTrader, TradingView, atau spreadsheet kustom secara langsung.
          </p>
        </div>
        <div className="shrink-0">
          <button
            onClick={downloadExcelTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700/80 transition-all cursor-pointer shadow-xs"
          >
            <Download size={14} />
            Unduh Template Excel
          </button>
        </div>
      </div>

      {uploadState === 'idle' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Dropzone area */}
          <div className="lg:col-span-2">
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={onButtonClick}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center min-h-[220px] ${
                dragActive 
                  ? 'border-indigo-500 bg-indigo-500/5 scale-[0.99] shadow-[0_0_20px_rgba(99,102,241,0.05)]' 
                  : 'border-slate-800 hover:border-slate-700 bg-slate-950/20 hover:bg-slate-950/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".xlsx,.xls,.csv"
                onChange={handleChange}
              />
              <div className="p-4 bg-indigo-500/10 text-indigo-400 rounded-full border border-indigo-500/20 mb-4 animate-pulse">
                <Upload size={24} />
              </div>
              <p className="text-slate-200 font-bold text-sm">
                Seret & lepaskan file Anda di sini, atau <span className="text-indigo-400 hover:underline">pilih file</span>
              </p>
              <p className="text-slate-500 text-xs mt-2">
                Mendukung .xlsx, .xls, .csv (Maksimal 10MB)
              </p>
            </div>
          </div>

          {/* Quick instructions */}
          <div className="bg-slate-950/30 rounded-2xl p-5 border border-slate-800/50 flex flex-col justify-between">
            <div>
              <h4 className="text-indigo-400 font-bold text-xs uppercase tracking-wider flex items-center gap-2 mb-3 font-display">
                <Info size={14} />
                Panduan Kolom Excel
              </h4>
              <p className="text-slate-400 text-xs leading-relaxed mb-4">
                Aplikasi kami secara otomatis memetakan kolom spreadsheet Anda dengan cerdas:
              </p>
              <ul className="space-y-2.5 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <span><strong>Tanggal:</strong> Format YYYY-MM-DD</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <span><strong>Simbol:</strong> Contoh: BTCUSD, EURUSD</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <span><strong>Tipe:</strong> BUY atau SELL</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <span><strong>Harga Entry & Exit:</strong> Desimal/Angka</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  <span><strong>P&L (Hasil):</strong> Otomatis dihitung jika kosong</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {uploadState === 'parsing' && (
        <div className="flex flex-col items-center justify-center py-12">
          <RefreshCw className="text-indigo-500 animate-spin mb-4" size={32} />
          <p className="text-slate-200 font-bold text-sm">Sedang memproses file...</p>
          <p className="text-slate-400 text-xs mt-1.5">{fileName}</p>
        </div>
      )}

      {uploadState === 'success' && (
        <div className="bg-slate-950/30 rounded-2xl p-6 border border-slate-800/50 text-center flex flex-col items-center justify-center">
          <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-full border border-emerald-500/20 mb-3 shadow-[0_0_15px_rgba(16,185,129,0.1)]">
            <CheckCircle size={32} />
          </div>
          <h4 className="text-slate-100 font-bold text-base font-display">Berhasil Membaca Spreadsheet!</h4>
          <p className="text-slate-400 text-xs mt-1.5 max-w-lg leading-relaxed">
            Ditemukan <strong className="text-emerald-400">{parsedData.length} transaksi</strong> dalam file <strong className="text-slate-200">{fileName}</strong>. Silakan pilih cara menerapkan data ini ke jurnal aktif Anda:
          </p>

          {/* Collapsible preview table of parsed trades */}
          <div className="w-full max-h-40 overflow-y-auto my-5 border border-slate-800 rounded-xl text-left text-xs bg-slate-900/60">
            <table className="w-full border-collapse">
              <thead className="bg-slate-950/80 sticky top-0 border-b border-slate-800">
                <tr className="text-slate-400">
                  <th className="p-2.5 font-bold">Tanggal</th>
                  <th className="p-2.5 font-bold">Simbol</th>
                  <th className="p-2.5 font-bold">Tipe</th>
                  <th className="p-2.5 font-bold text-right">Masuk</th>
                  <th className="p-2.5 font-bold text-right">Keluar</th>
                  <th className="p-2.5 font-bold text-right">P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {parsedData.slice(0, 5).map((t, i) => (
                  <tr key={i} className="text-slate-300">
                    <td className="p-2.5 font-mono">{t.date}</td>
                    <td className="p-2.5 font-mono font-bold text-slate-100">{t.symbol}</td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${t.type === 'BUY' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' : 'bg-rose-500/10 text-rose-400 border border-rose-500/10'}`}>{t.type}</span>
                    </td>
                    <td className="p-2.5 text-right font-mono text-slate-400">{t.entryPrice}</td>
                    <td className="p-2.5 text-right font-mono text-slate-400">{t.exitPrice}</td>
                    <td className={`p-2.5 text-right font-mono font-bold ${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{t.pnl}</td>
                  </tr>
                ))}
                {parsedData.length > 5 && (
                  <tr>
                    <td colSpan={6} className="p-2.5 text-center text-slate-500 italic bg-slate-950/20">
                      ...dan {parsedData.length - 5} baris transaksi lainnya.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-3 mt-2 justify-center">
            <button
              onClick={() => handleApply('merge')}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/10 transition-all cursor-pointer"
            >
              Gabungkan dengan Data Aktif
            </button>
            <button
              onClick={() => handleApply('replace')}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-all cursor-pointer"
            >
              Gantikan Semua Data Aktif
            </button>
            <button
              onClick={triggerReset}
              className="px-5 py-2.5 bg-slate-950 hover:bg-slate-900 text-slate-400 text-xs font-semibold rounded-xl border border-slate-800 transition-all cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {uploadState === 'error' && (
        <div className="bg-rose-950/10 rounded-2xl p-6 border border-rose-900/30 text-center flex flex-col items-center justify-center">
          <div className="p-3 bg-rose-500/10 text-rose-400 rounded-full border border-rose-500/20 mb-3">
            <AlertTriangle size={32} />
          </div>
          <h4 className="text-rose-400 font-bold text-base font-display">Gagal Membaca File</h4>
          <p className="text-slate-400 text-xs mt-1.5 max-w-lg leading-relaxed">
            {errorMessage}
          </p>
          <div className="flex gap-3 mt-6">
            <button
              onClick={triggerReset}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
            >
              Coba Lagi
            </button>
            <button
              onClick={downloadExcelTemplate}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl border border-slate-800 transition-all cursor-pointer"
            >
              Unduh Template Acuan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
