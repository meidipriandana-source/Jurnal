/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  TrendingUp, 
  TrendingDown, 
  HelpCircle,
  Download,
  XCircle,
  ArrowUpDown,
  Check,
  X,
  Database,
  Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade } from '../types';
import { formatCurrency, cleanAndParseFloat } from '../utils';
import * as XLSX from 'xlsx';

interface TradeTableProps {
  trades: Trade[];
  currency: 'IDR' | 'USD';
  onEdit: (trade: Trade) => void;
  onDelete: (id: string) => void;
  onDeleteMultiple?: (ids: string[]) => void;
  onClearAll: () => void;
  onSaveInline?: (trade: Trade) => void;
}

export default function TradeTable({ trades, currency, onEdit, onDelete, onDeleteMultiple, onClearAll, onSaveInline }: TradeTableProps) {
  const [selectedTradeIds, setSelectedTradeIds] = useState<string[]>([]);
  const [isConfirmingBulkDelete, setIsConfirmingBulkDelete] = useState<boolean>(false);

  const [isCompact, setIsCompact] = useState<boolean>(() => {
    const saved = localStorage.getItem('trade_table_compact');
    return saved === 'true';
  });

  const toggleCompact = (compact: boolean) => {
    setIsCompact(compact);
    localStorage.setItem('trade_table_compact', compact ? 'true' : 'false');
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check if active element is an input, textarea, select or contenteditable
      const activeElement = document.activeElement;
      if (activeElement) {
        const tagName = activeElement.tagName.toLowerCase();
        if (
          tagName === 'input' || 
          tagName === 'textarea' || 
          tagName === 'select' ||
          activeElement.getAttribute('contenteditable') === 'true'
        ) {
          return;
        }
      }

      if (event.key === 'Delete') {
        if (selectedTradeIds.length > 0) {
          event.preventDefault();
          const confirmed = window.confirm(`Apakah Anda yakin ingin menghapus ${selectedTradeIds.length} transaksi terpilih?`);
          if (confirmed) {
            if (onDeleteMultiple) {
              onDeleteMultiple(selectedTradeIds);
            } else {
              selectedTradeIds.forEach(id => onDelete(id));
            }
            setSelectedTradeIds([]);
            setIsConfirmingBulkDelete(false);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedTradeIds, onDeleteMultiple, onDelete]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterStrategy, setFilterStrategy] = useState<string>('ALL');
  const [filterAssetType, setFilterAssetType] = useState<string>('ALL');
  const [filterDateRange, setFilterDateRange] = useState<string>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'date' | 'pnl' | 'symbol'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Drag and drop state for column reordering
  const [columnOrder, setColumnOrder] = useState<string[]>(() => {
    const saved = localStorage.getItem('trade_table_column_order');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse column order from localStorage', e);
      }
    }
    return ['date', 'symbol', 'type', 'entryPrice', 'exitPrice', 'quantity', 'pnl', 'roi', 'strategy', 'notes'];
  });

  const [draggedCol, setDraggedCol] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  const getColumnVisibilityClass = (colId: string) => {
    switch (colId) {
      case 'symbol':
      case 'pnl':
      case 'type':
        return '';
      case 'date':
        return 'hidden sm:table-cell';
      case 'entryPrice':
      case 'exitPrice':
        return 'hidden sm:table-cell';
      case 'quantity':
        return 'hidden md:table-cell';
      case 'roi':
        return 'hidden sm:table-cell';
      case 'strategy':
        return 'hidden md:table-cell';
      case 'notes':
        return 'hidden lg:table-cell';
      default:
        return '';
    }
  };

  const handleDragStart = (e: React.DragEvent, colId: string) => {
    setDraggedCol(colId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', colId);
  };

  const handleDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    if (draggedCol && draggedCol !== colId) {
      setDragOverCol(colId);
    }
  };

  const handleDragEnd = () => {
    setDraggedCol(null);
    setDragOverCol(null);
  };

  const handleDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    if (!draggedCol || draggedCol === targetColId) return;

    const newOrder = [...columnOrder];
    const draggedIdx = newOrder.indexOf(draggedCol);
    const targetIdx = newOrder.indexOf(targetColId);

    if (draggedIdx !== -1 && targetIdx !== -1) {
      newOrder.splice(draggedIdx, 1);
      newOrder.splice(targetIdx, 0, draggedCol);
      setColumnOrder(newOrder);
      localStorage.setItem('trade_table_column_order', JSON.stringify(newOrder));
    }
    
    setDraggedCol(null);
    setDragOverCol(null);
  };

  const getHeaderDragClass = (colId: string) => {
    let classes = "";
    if (draggedCol === colId) {
      classes += " opacity-40";
    }
    if (dragOverCol === colId) {
      classes += " bg-indigo-500/15 border-l-2 border-l-indigo-500";
    }
    return classes;
  };

  const getCellDragClass = (colId: string) => {
    let classes = "";
    if (draggedCol === colId) {
      classes += " opacity-40 bg-slate-900/30";
    }
    if (dragOverCol === colId) {
      classes += " bg-indigo-500/5";
    }
    return classes;
  };

  const allUniqueTags = useMemo(() => {
    const tagsSet = new Set<string>();
    trades.forEach(t => {
      if (t.tags && Array.isArray(t.tags)) {
        t.tags.forEach(tag => {
          if (tag.trim()) {
            tagsSet.add(tag.trim());
          }
        });
      }
    });
    return Array.from(tagsSet).sort();
  }, [trades]);

  const parseDateStr = (dateStr: string) => {
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return null;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    const date = new Date(y, m, d);
    return isNaN(date.getTime()) ? null : date;
  };

  const getAssetType = (symbol: string): string => {
    const s = symbol.toUpperCase().trim();
    if (s.includes('BTC') || s.includes('ETH') || s.includes('SOL') || s.includes('DOGE') || s.includes('ADA') || s.includes('XRP') || s.includes('LTC') || s.includes('USDT') || s.includes('BNB') || s.includes('LINK')) {
      return 'CRYPTO';
    }
    if (s === 'XAUUSD' || s === 'XAGUSD' || s.includes('GOLD') || s.includes('SILVER') || s.includes('OIL') || s.includes('CRUDE') || s.includes('GAS')) {
      return 'COMMODITY';
    }
    if (s.includes('EUR') || s.includes('GBP') || s.includes('JPY') || s.includes('AUD') || s.includes('CAD') || s.includes('CHF') || s.includes('NZD') || s.includes('SGD') || s.includes('IDR')) {
      return 'FOREX';
    }
    if (s.length > 0 && s.length <= 5) {
      return 'STOCK';
    }
    return 'OTHER';
  };

  // Inline editing state handlers
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFields, setEditFields] = useState<{
    date: string;
    symbol: string;
    type: 'BUY' | 'SELL';
    entryPrice: string;
    exitPrice: string;
    quantity: string;
    strategy: string;
    notes: string;
  }>({
    date: '',
    symbol: '',
    type: 'BUY',
    entryPrice: '',
    exitPrice: '',
    quantity: '',
    strategy: '',
    notes: '',
  });
  const [inlineError, setInlineError] = useState<string>('');

  const startInlineEdit = (trade: Trade) => {
    setEditingId(trade.id);
    setEditFields({
      date: trade.date,
      symbol: trade.symbol,
      type: trade.type,
      entryPrice: trade.entryPrice.toString(),
      exitPrice: trade.exitPrice === 0 ? '' : trade.exitPrice.toString(),
      quantity: trade.quantity.toString(),
      strategy: trade.strategy,
      notes: trade.notes || '',
    });
    setInlineError('');
  };

  const handleInlineSave = (id: string) => {
    if (!editFields.date || !editFields.symbol || !editFields.entryPrice || !editFields.quantity) {
      setInlineError('Tanggal, Simbol, Harga Masuk, dan Jumlah wajib diisi.');
      return;
    }

    const entry = cleanAndParseFloat(editFields.entryPrice, currency === 'IDR');
    const exit = editFields.exitPrice === '' ? 0 : cleanAndParseFloat(editFields.exitPrice, currency === 'IDR');
    const qty = cleanAndParseFloat(editFields.quantity, currency === 'IDR');

    if (isNaN(entry) || entry <= 0 || isNaN(qty) || qty <= 0) {
      setInlineError('Harga Masuk & Jumlah harus angka > 0.');
      return;
    }

    if (editFields.exitPrice !== '' && (isNaN(exit) || exit < 0)) {
      setInlineError('Harga Keluar tidak boleh negatif.');
      return;
    }

    // Auto-calculate P&L, ROI, and status
    let status: 'WIN' | 'LOSS' | 'OPEN' = 'OPEN';
    let pnl = 0;
    let roi = 0;

    if (exit > 0) {
      if (editFields.type === 'BUY') {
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

    const updatedTrade: Trade = {
      id,
      date: editFields.date,
      symbol: editFields.symbol.toUpperCase().trim(),
      type: editFields.type,
      entryPrice: entry,
      exitPrice: exit,
      quantity: qty,
      pnl: parseFloat(pnl.toFixed(2)),
      roi: parseFloat(roi.toFixed(2)),
      status,
      strategy: editFields.strategy.trim() || 'Umum',
      notes: editFields.notes.trim(),
    };

    if (onSaveInline) {
      onSaveInline(updatedTrade);
    } else {
      onEdit(updatedTrade);
    }
    setEditingId(null);
  };
  // Available unique strategies for filter dropdown
  const strategies = useMemo(() => {
    const list = new Set(trades.map(t => t.strategy || 'Umum'));
    return Array.from(list);
  }, [trades]);

  // Export current table view data to Excel
  const exportToExcel = () => {
    if (trades.length === 0) return;

    const dataToExport = filteredAndSortedTrades.map((t, idx) => ({
      'No': idx + 1,
      'Tanggal': t.date,
      'Simbol/Pasangan': t.symbol,
      'Tipe Aksi': t.type,
      'Harga Masuk': t.entryPrice,
      'Harga Keluar': t.exitPrice || 'Belum Keluar',
      'Jumlah/Ukuran': t.quantity,
      'P&L': t.pnl,
      'ROI %': t.roi + '%',
      'Status': t.status,
      'Strategi/Setup': t.strategy,
      'Catatan': t.notes || ''
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Riwayat Jurnal Trading');

    // Set column widths
    ws['!cols'] = [
      { wch: 6 },  // No
      { wch: 14 }, // Tanggal
      { wch: 16 }, // Simbol
      { wch: 12 }, // Tipe
      { wch: 14 }, // Masuk
      { wch: 14 }, // Keluar
      { wch: 14 }, // Jumlah
      { wch: 14 }, // P&L
      { wch: 10 }, // ROI %
      { wch: 12 }, // Status
      { wch: 20 }, // Strategi
      { wch: 35 }  // Catatan
    ];

    XLSX.writeFile(wb, 'ekspor_jurnal_trading.xlsx');
  };

  // Export current table view data to CSV
  const exportToCSV = () => {
    if (trades.length === 0) return;

    const headers = [
      'No',
      'Tanggal',
      'Simbol/Pasangan',
      'Tipe Aksi',
      'Harga Masuk',
      'Harga Keluar',
      'Jumlah/Ukuran',
      'P&L',
      'ROI %',
      'Status',
      'Strategi/Setup',
      'Catatan'
    ];

    const rows = filteredAndSortedTrades.map((t, idx) => [
      String(idx + 1),
      t.date || '',
      t.symbol || '',
      t.type || '',
      String(t.entryPrice || 0),
      t.exitPrice ? String(t.exitPrice) : 'Belum Keluar',
      String(t.quantity || 0),
      String(t.pnl || 0),
      (t.roi || 0) + '%',
      t.status || '',
      t.strategy || 'Umum',
      t.notes || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => 
        row.map(val => {
          const escaped = val.replace(/"/g, '""');
          return `"${escaped}"`;
        }).join(',')
      )
    ].join('\n');

    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'ekspor_jurnal_trading.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadBackup = () => {
    try {
      const backupData: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          const value = localStorage.getItem(key);
          if (value !== null) {
            backupData[key] = value;
          }
        }
      }
      
      const dataStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `backup_jurnal_trading_${new Date().toLocaleDateString('en-CA')}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Gagal membuat file cadangan data:', error);
    }
  };

  // Filter and sort mechanics
  const filteredAndSortedTrades = useMemo(() => {
    return trades
      .filter((t) => {
        const matchesSearch = 
          t.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
          t.strategy.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (t.notes || '').toLowerCase().includes(searchTerm.toLowerCase());

        const matchesType = filterType === 'ALL' || t.type === filterType;
        const matchesStatus = filterStatus === 'ALL' || t.status === filterStatus;
        const matchesStrategy = filterStrategy === 'ALL' || t.strategy === filterStrategy;
        const matchesAssetType = filterAssetType === 'ALL' || getAssetType(t.symbol) === filterAssetType;

        let matchesDateRange = true;
        if (filterDateRange !== 'ALL' && t.date) {
          const tradeDate = parseDateStr(t.date);
          if (tradeDate) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (filterDateRange === 'WEEKLY' || filterDateRange === 'LAST_7_DAYS') {
              const sevenDaysAgo = new Date(today);
              sevenDaysAgo.setDate(today.getDate() - 6);
              matchesDateRange = tradeDate >= sevenDaysAgo && tradeDate <= new Date(today.setHours(23, 59, 59, 999));
            } else if (filterDateRange === 'MONTHLY' || filterDateRange === 'LAST_30_DAYS') {
              const thirtyDaysAgo = new Date(today);
              thirtyDaysAgo.setDate(today.getDate() - 29);
              matchesDateRange = tradeDate >= thirtyDaysAgo && tradeDate <= new Date(today.setHours(23, 59, 59, 999));
            } else if (filterDateRange === 'THIS_MONTH') {
              matchesDateRange = tradeDate.getFullYear() === today.getFullYear() && tradeDate.getMonth() === today.getMonth();
            } else if (filterDateRange === 'YEARLY') {
              const yearlyLimit = new Date(today);
              yearlyLimit.setDate(today.getDate() - 364);
              matchesDateRange = tradeDate >= yearlyLimit && tradeDate <= new Date(today.setHours(23, 59, 59, 999));
            } else if (filterDateRange === 'CUSTOM') {
              let isAfterStart = true;
              let isBeforeEnd = true;
              if (customStartDate) {
                const start = parseDateStr(customStartDate);
                if (start) {
                  isAfterStart = tradeDate >= start;
                }
              }
              if (customEndDate) {
                const end = parseDateStr(customEndDate);
                if (end) {
                  end.setHours(23, 59, 59, 999);
                  isBeforeEnd = tradeDate <= end;
                }
              }
              matchesDateRange = isAfterStart && isBeforeEnd;
            }
          }
        }

        const matchesTag = !selectedTag || (t.tags && Array.isArray(t.tags) && t.tags.some(tag => tag.toLowerCase() === selectedTag.toLowerCase()));

        return matchesSearch && matchesType && matchesStatus && matchesStrategy && matchesAssetType && matchesDateRange && matchesTag;
      })
      .sort((a, b) => {
        let valA: any = a[sortBy];
        let valB: any = b[sortBy];

        if (sortBy === 'date') {
          valA = new Date(a.date).getTime();
          valB = new Date(b.date).getTime();
        }

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  }, [trades, searchTerm, filterType, filterStatus, filterStrategy, filterAssetType, filterDateRange, customStartDate, customEndDate, selectedTag, sortBy, sortOrder]);

  const isAllSelected = useMemo(() => {
    if (filteredAndSortedTrades.length === 0) return false;
    return filteredAndSortedTrades.every(t => selectedTradeIds.includes(t.id));
  }, [filteredAndSortedTrades, selectedTradeIds]);

  const handleSelectAllToggle = () => {
    if (isAllSelected) {
      const visibleIds = filteredAndSortedTrades.map(t => t.id);
      setSelectedTradeIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      const visibleIds = filteredAndSortedTrades.map(t => t.id);
      setSelectedTradeIds(prev => {
        const uniqueIds = new Set([...prev, ...visibleIds]);
        return Array.from(uniqueIds);
      });
    }
  };

  const handleSelectTradeToggle = (id: string) => {
    setSelectedTradeIds(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id) 
        : [...prev, id]
    );
  };

  const handleBulkDeleteConfirm = () => {
    if (selectedTradeIds.length === 0) return;
    if (onDeleteMultiple) {
      onDeleteMultiple(selectedTradeIds);
    } else {
      selectedTradeIds.forEach(id => onDelete(id));
    }
    setSelectedTradeIds([]);
    setIsConfirmingBulkDelete(false);
  };

  const toggleSort = (field: 'date' | 'pnl' | 'symbol') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setFilterType('ALL');
    setFilterStatus('ALL');
    setFilterStrategy('ALL');
    setFilterAssetType('ALL');
    setFilterDateRange('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
    setSelectedTag(null);
  };

  return (
    <div className="bg-slate-900/40 rounded-2xl border border-slate-800/80 shadow-2xl overflow-hidden backdrop-blur-md">
      
      {/* Table Header and Filters */}
      <div className="p-6 border-b border-slate-800/60 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-slate-100 font-bold font-display text-base tracking-tight">Daftar Transaksi Trading</h3>
            <p className="text-slate-400 text-xs mt-1">Saring, cari, dan tinjau setiap riwayat transaksi yang tercatat secara instan.</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* View Mode Toggle */}
            <div className="flex bg-slate-950/80 p-0.5 rounded-xl border border-slate-800/80 shrink-0">
              <button
                onClick={() => toggleCompact(false)}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  !isCompact 
                    ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-xs' 
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Tabel Detail
              </button>
              <button
                onClick={() => toggleCompact(true)}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                  isCompact 
                    ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-xs' 
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Tabel Ringkas
              </button>
            </div>

            {trades.length > 0 && (
              <>
                <button
                  onClick={exportToExcel}
                  className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Download size={14} />
                  Ekspor ke Excel
                </button>
                <button
                  onClick={exportToCSV}
                  className="px-4 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-400 text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Download size={14} />
                  Ekspor ke CSV
                </button>
                <button
                  onClick={downloadBackup}
                  className="px-4 py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  title="Unduh seluruh isi localStorage sebagai cadangan lokal (file JSON)"
                >
                  <Database size={14} />
                  Unduh Backup Data
                </button>
                <button
                  onClick={() => {
                    if (confirm('Apakah Anda yakin ingin menghapus seluruh data transaksi? Tindakan ini tidak dapat dibatalkan.')) {
                      onClearAll();
                    }
                  }}
                  className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-semibold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle size={14} />
                  Kosongkan Jurnal
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filters Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3 pt-2">
          {/* Search Input */}
          <div className="relative xl:col-span-2">
            <Search className="absolute left-3.5 top-3 text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Cari Pair, Strategi, atau Catatan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-100 placeholder-slate-600 transition-all"
            />
          </div>

          {/* Action Type Filter */}
          <div className="relative">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full pl-3.5 pr-8 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-300 appearance-none transition-all cursor-pointer"
            >
              <option value="ALL">Semua Aksi (BUY/SELL)</option>
              <option value="BUY">BUY (Beli)</option>
              <option value="SELL">SELL (Jual)</option>
            </select>
            <Filter className="absolute right-3.5 top-3 text-slate-500 pointer-events-none" size={14} />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full pl-3.5 pr-8 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-300 appearance-none transition-all cursor-pointer"
            >
              <option value="ALL">Semua Status Hasil</option>
              <option value="WIN">WIN (Menang)</option>
              <option value="LOSS">LOSS (Kalah)</option>
              <option value="OPEN">OPEN (Terbuka)</option>
            </select>
            <Filter className="absolute right-3.5 top-3 text-slate-500 pointer-events-none" size={14} />
          </div>

          {/* Asset Type Filter */}
          <div className="relative">
            <select
              value={filterAssetType}
              onChange={(e) => setFilterAssetType(e.target.value)}
              className="w-full pl-3.5 pr-8 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-300 appearance-none transition-all cursor-pointer"
            >
              <option value="ALL">Semua Jenis Aset</option>
              <option value="CRYPTO">Crypto (Kripto)</option>
              <option value="FOREX">Forex (Valas)</option>
              <option value="STOCK">Stock (Saham)</option>
              <option value="COMMODITY">Commodity (Komoditas)</option>
              <option value="OTHER">Lainnya</option>
            </select>
            <Filter className="absolute right-3.5 top-3 text-slate-500 pointer-events-none" size={14} />
          </div>

          {/* Date Range Filter */}
          <div className="relative">
            <select
              value={filterDateRange}
              onChange={(e) => setFilterDateRange(e.target.value)}
              className="w-full pl-3.5 pr-8 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-300 appearance-none transition-all cursor-pointer"
            >
              <option value="ALL">Semua Waktu</option>
              <option value="LAST_7_DAYS">7 Hari Terakhir</option>
              <option value="THIS_MONTH">Bulan Ini</option>
              <option value="LAST_30_DAYS">30 Hari Terakhir</option>
              <option value="YEARLY">Rentang Tahunan</option>
              <option value="CUSTOM">Rentang Kustom</option>
            </select>
            <Filter className="absolute right-3.5 top-3 text-slate-500 pointer-events-none" size={14} />
          </div>

          {/* Strategy Filter */}
          <div className="relative">
            <select
              value={filterStrategy}
              onChange={(e) => setFilterStrategy(e.target.value)}
              className="w-full pl-3.5 pr-8 py-2.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-300 appearance-none transition-all cursor-pointer"
            >
              <option value="ALL">Semua Strategi</option>
              {strategies.map((strat, i) => (
                <option key={i} value={strat}>{strat}</option>
              ))}
            </select>
            <Filter className="absolute right-3.5 top-3 text-slate-500 pointer-events-none" size={14} />
          </div>
        </div>

        {/* Custom Date Range Picker Inputs */}
        <AnimatePresence>
          {filterDateRange === 'CUSTOM' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-4 p-4 bg-slate-950/40 border border-slate-800/80 rounded-2xl mt-2">
                <span className="text-xs font-semibold text-indigo-400">Pilih Rentang Tanggal Kustom:</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Mulai:</span>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-200 cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Sampai:</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-800 rounded-xl focus:border-indigo-500 focus:outline-hidden text-slate-200 cursor-pointer"
                  />
                </div>
                {(customStartDate || customEndDate) && (
                  <button
                    onClick={() => {
                      setCustomStartDate('');
                      setCustomEndDate('');
                    }}
                    className="text-[10px] text-rose-400 hover:text-rose-300 font-bold uppercase tracking-wider cursor-pointer bg-rose-500/10 px-2 py-1 rounded border border-rose-500/20"
                  >
                    Reset Tanggal
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Filter Badges */}
        {(searchTerm || filterType !== 'ALL' || filterStatus !== 'ALL' || filterStrategy !== 'ALL' || filterAssetType !== 'ALL' || filterDateRange !== 'ALL' || selectedTag) && (
          <div className="flex flex-wrap gap-2 items-center text-xs text-slate-400 pt-2">
            <span>Saringan aktif:</span>
            {searchTerm && <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200 font-mono">"{searchTerm}"</span>}
            {filterType !== 'ALL' && <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200">Tipe: {filterType}</span>}
            {filterStatus !== 'ALL' && <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200">Status: {filterStatus}</span>}
            {filterAssetType !== 'ALL' && (
              <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200">
                Aset: {
                  filterAssetType === 'CRYPTO' ? 'Kripto' :
                  filterAssetType === 'FOREX' ? 'Forex' :
                  filterAssetType === 'STOCK' ? 'Saham' :
                  filterAssetType === 'COMMODITY' ? 'Komoditas' : 'Lainnya'
                }
              </span>
            )}
            {filterDateRange !== 'ALL' && (
              <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200">
                Rentang: {
                  filterDateRange === 'WEEKLY' || filterDateRange === 'LAST_7_DAYS' ? '7 Hari Terakhir' :
                  filterDateRange === 'THIS_MONTH' ? 'Bulan Ini' :
                  filterDateRange === 'MONTHLY' || filterDateRange === 'LAST_30_DAYS' ? '30 Hari Terakhir' :
                  filterDateRange === 'YEARLY' ? 'Tahunan (365 Hari)' :
                  filterDateRange === 'CUSTOM'
                    ? `Kustom (${customStartDate || 'Mulai'} s/d ${customEndDate || 'Sampai'})`
                    : 'Lainnya'
                }
              </span>
            )}
            {filterStrategy !== 'ALL' && <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200">Strategi: {filterStrategy}</span>}
            {selectedTag && <span className="bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 font-medium text-slate-200">Tag: {selectedTag}</span>}
            <button 
              onClick={handleClearFilters}
              className="text-indigo-400 hover:text-indigo-300 font-bold underline ml-1 cursor-pointer"
            >
              Hapus Semua Saringan
            </button>
          </div>
        )}
      </div>

      {/* Tag filter chip list */}
      <div className="px-6 py-4 bg-slate-950/25 border-b border-slate-800/60 flex flex-wrap items-center gap-2">
        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mr-2 inline-flex items-center gap-1">
          <Tag size={11} className="text-indigo-400 animate-pulse" />
          Filter berdasarkan Tag:
        </span>
        <button
          onClick={() => setSelectedTag(null)}
          className={`px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide cursor-pointer transition-all border uppercase ${
            selectedTag === null
              ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30 font-bold shadow-xs'
              : 'bg-slate-950/40 text-slate-500 border-slate-900/60 hover:text-slate-300 hover:bg-slate-900'
          }`}
        >
          Semua Tag
        </button>
        {allUniqueTags.length > 0 ? (
          allUniqueTags.map((tag) => {
            const isSelected = selectedTag?.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={`filter-tag-${tag}`}
                onClick={() => setSelectedTag(isSelected ? null : tag)}
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide cursor-pointer transition-all border uppercase ${
                  isSelected
                    ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40 font-bold shadow-xs'
                    : 'bg-slate-950/40 text-slate-500 border-slate-800/60 hover:text-slate-300 hover:bg-slate-900'
                }`}
              >
                {tag}
              </button>
            );
          })
        ) : (
          <span className="text-xs text-slate-600 italic">Belum ada tag transaksi. Buat atau edit transaksi Anda untuk menyematkan tag!</span>
        )}
      </div>

      {/* Bulk Delete Selection Control Panel */}
      <AnimatePresence>
        {selectedTradeIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="overflow-hidden mb-4"
          >
            <div className="flex flex-col sm:flex-row items-center justify-between bg-slate-900 border border-indigo-500/30 rounded-2xl p-4 gap-4 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold font-mono text-sm">
                  {selectedTradeIds.length}
                </div>
                <div>
                  <h5 className="text-slate-200 font-bold text-xs">Transaksi Terpilih</h5>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    {isConfirmingBulkDelete 
                      ? 'Apakah Anda benar-benar yakin ingin menghapus data terpilih?' 
                      : 'Anda dapat menghapus semua transaksi yang Anda centang secara massal.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isConfirmingBulkDelete ? (
                  <>
                    <button
                      onClick={handleBulkDeleteConfirm}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-1.5"
                    >
                      <Trash2 size={13} />
                      Ya, Hapus Permanen!
                    </button>
                    <button
                      onClick={() => setIsConfirmingBulkDelete(false)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl border border-slate-700 cursor-pointer transition-all"
                    >
                      Batal
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setIsConfirmingBulkDelete(true)}
                      className="px-4 py-2 bg-rose-500/15 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/30 rounded-xl font-bold text-xs cursor-pointer transition-all flex items-center gap-1.5"
                    >
                      <Trash2 size={13} />
                      Hapus Terpilih
                    </button>
                    <button
                      onClick={() => setSelectedTradeIds([])}
                      className="px-4 py-2 bg-slate-950/40 hover:bg-slate-950 text-slate-400 rounded-xl font-semibold text-xs border border-slate-800 cursor-pointer transition-all"
                    >
                      Batalkan Pilihan
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Table Container */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="bg-slate-950/60 border-b border-slate-800">
            <tr className={`text-slate-400 font-semibold select-none ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
              <th className={`w-10 ${isCompact ? 'px-3 py-2' : 'p-4'} text-center`}>
                <input 
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={handleSelectAllToggle}
                  className="rounded border-slate-800 bg-slate-950 text-indigo-500 focus:ring-0 focus:ring-offset-0 cursor-pointer h-4 w-4 accent-indigo-500"
                  title="Pilih Semua"
                />
              </th>
              {columnOrder.map((colId) => {
                const dragClass = getHeaderDragClass(colId);
                const visibilityClass = getColumnVisibilityClass(colId);
                switch (colId) {
                  case 'date':
                    return (
                      <th 
                        key="col-date"
                        onClick={() => toggleSort('date')} 
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} cursor-pointer hover:bg-slate-800/40 transition-colors group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'date')}
                        onDragOver={(e) => handleDragOver(e, 'date')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'date')}
                      >
                        <div className="flex items-center gap-1.5 justify-start cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Tanggal</span>
                          <ArrowUpDown size={12} className={sortBy === 'date' ? 'text-indigo-400' : 'text-slate-600'} />
                        </div>
                      </th>
                    );
                  case 'symbol':
                    return (
                      <th 
                        key="col-symbol"
                        onClick={() => toggleSort('symbol')} 
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} cursor-pointer hover:bg-slate-800/40 transition-colors group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'symbol')}
                        onDragOver={(e) => handleDragOver(e, 'symbol')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'symbol')}
                      >
                        <div className="flex items-center gap-1.5 justify-start cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Pair / Simbol</span>
                          <ArrowUpDown size={12} className={sortBy === 'symbol' ? 'text-indigo-400' : 'text-slate-600'} />
                        </div>
                      </th>
                    );
                  case 'type':
                    return (
                      <th 
                        key="col-type"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'type')}
                        onDragOver={(e) => handleDragOver(e, 'type')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'type')}
                      >
                        <div className="flex items-center gap-1.5 justify-start cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Tipe</span>
                        </div>
                      </th>
                    );
                  case 'entryPrice':
                    return (
                      <th 
                        key="col-entryPrice"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} text-right group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'entryPrice')}
                        onDragOver={(e) => handleDragOver(e, 'entryPrice')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'entryPrice')}
                      >
                        <div className="flex items-center gap-1.5 justify-end cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Masuk (Entry)</span>
                        </div>
                      </th>
                    );
                  case 'exitPrice':
                    return (
                      <th 
                        key="col-exitPrice"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} text-right group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'exitPrice')}
                        onDragOver={(e) => handleDragOver(e, 'exitPrice')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'exitPrice')}
                      >
                        <div className="flex items-center gap-1.5 justify-end cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Keluar (Exit)</span>
                        </div>
                      </th>
                    );
                  case 'quantity':
                    return (
                      <th 
                        key="col-quantity"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} text-right group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'quantity')}
                        onDragOver={(e) => handleDragOver(e, 'quantity')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'quantity')}
                      >
                        <div className="flex items-center gap-1.5 justify-end cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Ukuran Lot</span>
                        </div>
                      </th>
                    );
                  case 'pnl':
                    return (
                      <th 
                        key="col-pnl"
                        onClick={() => toggleSort('pnl')} 
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} text-right cursor-pointer hover:bg-slate-800/40 transition-colors group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'pnl')}
                        onDragOver={(e) => handleDragOver(e, 'pnl')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'pnl')}
                      >
                        <div className="flex items-center justify-end gap-1.5 cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>P&L Hasil</span>
                          <ArrowUpDown size={12} className={sortBy === 'pnl' ? 'text-indigo-400' : 'text-slate-600'} />
                        </div>
                      </th>
                    );
                  case 'roi':
                    return (
                      <th 
                        key="col-roi"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} text-right group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'roi')}
                        onDragOver={(e) => handleDragOver(e, 'roi')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'roi')}
                      >
                        <div className="flex items-center justify-end gap-1.5 cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>ROI %</span>
                        </div>
                      </th>
                    );
                  case 'strategy':
                    return (
                      <th 
                        key="col-strategy"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'strategy')}
                        onDragOver={(e) => handleDragOver(e, 'strategy')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'strategy')}
                      >
                        <div className="flex items-center gap-1.5 justify-start cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Strategi Setup</span>
                        </div>
                      </th>
                    );
                  case 'notes':
                    return (
                      <th 
                        key="col-notes"
                        className={`${isCompact ? 'px-3 py-2' : 'p-4'} group/head relative ${dragClass} ${visibilityClass}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, 'notes')}
                        onDragOver={(e) => handleDragOver(e, 'notes')}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, 'notes')}
                      >
                        <div className="flex items-center gap-1.5 justify-start cursor-grab active:cursor-grabbing">
                          <span className="text-slate-600 opacity-30 group-hover/head:opacity-100 transition-opacity mr-0.5 font-mono text-[10px]">⋮⋮</span>
                          <span>Catatan Jurnal</span>
                        </div>
                      </th>
                    );
                  default:
                    return null;
                }
              })}
              <th className={`${isCompact ? 'px-3 py-2' : 'p-4'} text-center`}>Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50 text-xs">
            <AnimatePresence mode="popLayout">
              {filteredAndSortedTrades.length > 0 ? (
                filteredAndSortedTrades.map((t) => {
                  const isWin = t.status === 'WIN';
                  const isOpen = t.status === 'OPEN';
                  const isEditing = editingId === t.id;

                  if (isEditing) {
                    // Real-time calculations for previewing P&L and ROI
                    const tempEntry = Number(editFields.entryPrice);
                    const tempExit = editFields.exitPrice === '' ? 0 : Number(editFields.exitPrice);
                    const tempQty = Number(editFields.quantity);
                    
                    let tempPnl = 0;
                    let tempRoi = 0;

                    if (tempExit > 0 && !isNaN(tempEntry) && tempEntry > 0 && !isNaN(tempQty)) {
                      if (editFields.type === 'BUY') {
                        tempPnl = (tempExit - tempEntry) * tempQty;
                        tempRoi = ((tempExit - tempEntry) / tempEntry) * 100;
                      } else {
                        tempPnl = (tempEntry - tempExit) * tempQty;
                        tempRoi = ((tempEntry - tempExit) / tempEntry) * 100;
                      }
                    }

                    return (
                      <motion.tr 
                        key={t.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="bg-slate-900/90 border-y border-indigo-500/30 text-slate-300"
                      >
                      {/* Placeholder for checkbox column in edit mode */}
                      <td className="p-2 text-center whitespace-nowrap"></td>
                      {columnOrder.map((colId) => {
                        const dragClass = getCellDragClass(colId);
                        const visibilityClass = getColumnVisibilityClass(colId);
                        switch (colId) {
                          case 'date':
                            return (
                              <td key="edit-date" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="date"
                                  value={editFields.date}
                                  onChange={(e) => setEditFields({ ...editFields, date: e.target.value })}
                                  className="w-full px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-indigo-500 font-mono"
                                />
                              </td>
                            );
                          case 'symbol':
                            return (
                              <td key="edit-symbol" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="text"
                                  placeholder="BTCUSD"
                                  value={editFields.symbol}
                                  onChange={(e) => setEditFields({ ...editFields, symbol: e.target.value })}
                                  className="w-24 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 font-bold uppercase font-mono focus:outline-hidden focus:border-indigo-500 tracking-wider"
                                />
                              </td>
                            );
                          case 'type':
                            return (
                              <td key="edit-type" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <select
                                  value={editFields.type}
                                  onChange={(e) => setEditFields({ ...editFields, type: e.target.value as 'BUY' | 'SELL' })}
                                  className={`px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-[10px] font-extrabold focus:outline-hidden focus:border-indigo-500 cursor-pointer ${
                                    editFields.type === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  <option value="BUY" className="text-emerald-400 font-bold">BUY</option>
                                  <option value="SELL" className="text-rose-400 font-bold">SELL</option>
                                </select>
                              </td>
                            );
                          case 'entryPrice':
                            return (
                              <td key="edit-entryPrice" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="number"
                                  step="any"
                                  placeholder="Entry"
                                  value={editFields.entryPrice}
                                  onChange={(e) => setEditFields({ ...editFields, entryPrice: e.target.value })}
                                  className="w-24 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 font-mono text-right focus:outline-hidden focus:border-indigo-500"
                                />
                              </td>
                            );
                          case 'exitPrice':
                            return (
                              <td key="edit-exitPrice" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="number"
                                  step="any"
                                  placeholder="OPEN"
                                  value={editFields.exitPrice}
                                  onChange={(e) => setEditFields({ ...editFields, exitPrice: e.target.value })}
                                  className="w-24 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 font-mono text-right focus:outline-hidden focus:border-indigo-500"
                                />
                              </td>
                            );
                          case 'quantity':
                            return (
                              <td key="edit-quantity" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="number"
                                  step="any"
                                  placeholder="Qty"
                                  value={editFields.quantity}
                                  onChange={(e) => setEditFields({ ...editFields, quantity: e.target.value })}
                                  className="w-20 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 font-mono text-right focus:outline-hidden focus:border-indigo-500"
                                />
                              </td>
                            );
                          case 'pnl':
                            return (
                              <td key="edit-pnl" className={`p-2 text-right whitespace-nowrap font-mono font-bold ${dragClass} ${visibilityClass}`}>
                                {tempExit > 0 ? (
                                  <span className={tempPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                    {formatCurrency(parseFloat(tempPnl.toFixed(2)), currency)}
                                  </span>
                                ) : (
                                  <span className="text-sky-400/80 font-sans text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 px-2 py-0.5 rounded">
                                    Aktif (OPEN)
                                  </span>
                                )}
                              </td>
                            );
                          case 'roi':
                            return (
                              <td key="edit-roi" className={`p-2 text-right whitespace-nowrap font-bold font-mono ${dragClass} ${visibilityClass}`}>
                                {tempExit > 0 ? (
                                  <span className={tempPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                    {tempRoi >= 0 ? '+' : ''}{tempRoi.toFixed(2)}%
                                  </span>
                                ) : (
                                  <span className="text-slate-500">-</span>
                                )}
                              </td>
                            );
                          case 'strategy':
                            return (
                              <td key="edit-strategy" className={`p-2 whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="text"
                                  list="inline-strategies"
                                  placeholder="Strategy"
                                  value={editFields.strategy}
                                  onChange={(e) => setEditFields({ ...editFields, strategy: e.target.value })}
                                  className="w-28 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-indigo-500 font-medium"
                                />
                                <datalist id="inline-strategies">
                                  <option value="Support Bounce" />
                                  <option value="Resistance Breakout" />
                                  <option value="EMA Crossover" />
                                  <option value="Fibonacci Retracement" />
                                  <option value="Mean Reversion" />
                                  <option value="News Trading" />
                                  {strategies.map((strat, i) => (
                                    <option key={i} value={strat} />
                                  ))}
                                </datalist>
                              </td>
                            );
                          case 'notes':
                            return (
                              <td key="edit-notes" className={`p-2 whitespace-nowrap relative ${dragClass} ${visibilityClass}`}>
                                <input
                                  type="text"
                                  placeholder="Catatan..."
                                  value={editFields.notes}
                                  onChange={(e) => setEditFields({ ...editFields, notes: e.target.value })}
                                  className="w-full min-w-[120px] px-2 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-100 focus:outline-hidden focus:border-indigo-500"
                                />
                                {inlineError && (
                                  <div className="text-[10px] text-rose-400 mt-1 absolute bg-slate-950 border border-rose-500/30 px-2.5 py-1.5 rounded-lg shadow-2xl z-50 animate-fade-in max-w-[200px] whitespace-normal top-full left-2">
                                    {inlineError}
                                  </div>
                                )}
                              </td>
                            );
                          default:
                            return null;
                        }
                      })}

                      {/* Actions */}
                      <td className="p-2 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleInlineSave(t.id)}
                            className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-all cursor-pointer border border-emerald-500/20 hover:scale-[1.05]"
                            title="Simpan Baris"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-all cursor-pointer border border-rose-500/20 hover:scale-[1.05]"
                            title="Batal"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                }

                return (
                  <motion.tr 
                    key={t.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    className={`${
                      selectedTradeIds.includes(t.id) 
                        ? 'bg-indigo-600/10 text-indigo-50 border-l-[3px] border-l-indigo-500 font-medium shadow-xs shadow-indigo-500/5' 
                        : 'hover:bg-slate-800/40 hover:text-white border-l-[3px] border-l-transparent hover:border-l-indigo-500/30'
                    } transition-all duration-200 ease-out text-slate-300 group`}
                  >
                    {/* Checkbox column */}
                    <td className={`w-10 ${isCompact ? 'px-3 py-1.5' : 'p-4'} text-center whitespace-nowrap`}>
                      <input 
                        type="checkbox"
                        checked={selectedTradeIds.includes(t.id)}
                        onChange={() => handleSelectTradeToggle(t.id)}
                        className="rounded border-slate-800 bg-slate-950 text-indigo-500 focus:ring-0 focus:ring-offset-0 cursor-pointer h-4 w-4 accent-indigo-500"
                      />
                    </td>
                    {columnOrder.map((colId) => {
                      const dragClass = getCellDragClass(colId);
                      const visibilityClass = getColumnVisibilityClass(colId);
                      switch (colId) {
                        case 'date':
                          return (
                            <td key="cell-date" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} font-medium whitespace-nowrap font-mono text-slate-400 ${dragClass} ${visibilityClass}`}>
                              {t.date}
                            </td>
                          );
                        case 'symbol':
                          return (
                            <td key="cell-symbol" className={`${isCompact ? 'px-3 py-1.5' : 'p-4'} whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                              <div className="flex flex-col gap-1">
                                <span className={`font-bold font-mono text-slate-100 tracking-wider ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
                                  {t.symbol}
                                </span>
                                {t.tags && Array.isArray(t.tags) && t.tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {t.tags.map((tag, i) => (
                                      <span
                                        key={`${t.id}-tag-${i}`}
                                        className="inline-flex items-center px-1.5 py-0.25 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded text-[8px] font-extrabold tracking-wide uppercase"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        case 'type':
                          return (
                            <td key="cell-type" className={`${isCompact ? 'px-3 py-1.5' : 'p-4'} whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                              <span className={`rounded-md font-extrabold tracking-wider ${
                                isCompact ? 'px-1.5 py-0 text-[9px]' : 'px-2.5 py-0.5 text-[10px]'
                              } ${
                                t.type === 'BUY' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              }`}>
                                {t.type}
                              </span>
                            </td>
                          );
                        case 'entryPrice':
                          return (
                            <td key="cell-entryPrice" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} text-right font-mono text-slate-400 ${dragClass} ${visibilityClass}`}>
                              {t.entryPrice.toLocaleString()}
                            </td>
                          );
                        case 'exitPrice':
                          return (
                            <td key="cell-exitPrice" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} text-right font-mono text-slate-400 ${dragClass} ${visibilityClass}`}>
                              {isOpen ? (
                                <span className="text-slate-500 italic text-[10px]">OPEN / Aktif</span>
                              ) : (
                                t.exitPrice.toLocaleString()
                              )}
                            </td>
                          );
                        case 'quantity':
                          return (
                            <td key="cell-quantity" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} text-right font-mono text-slate-400 ${dragClass} ${visibilityClass}`}>
                              {t.quantity.toLocaleString()}
                            </td>
                          );
                        case 'pnl':
                          return (
                            <td key="cell-pnl" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} text-right font-bold font-mono whitespace-nowrap ${
                              isOpen 
                                ? 'text-sky-400' 
                                : isWin 
                                  ? 'text-emerald-400' 
                                  : 'text-rose-400'
                            } ${dragClass} ${visibilityClass}`}>
                              <div className="flex items-center justify-end gap-1">
                                {!isOpen && (isWin ? <TrendingUp size={isCompact ? 10 : 12} className="text-emerald-400" /> : <TrendingDown size={isCompact ? 10 : 12} className="text-rose-400" />)}
                                {isOpen ? <span className="text-sky-400/80 font-sans text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 px-2 py-0.5 rounded">Aktif</span> : formatCurrency(t.pnl, currency)}
                              </div>
                            </td>
                          );
                        case 'roi':
                          return (
                            <td key="cell-roi" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} text-right font-bold font-mono whitespace-nowrap ${
                              isOpen 
                                ? 'text-slate-500' 
                                : isWin 
                                  ? 'text-emerald-400' 
                                  : 'text-rose-400'
                            } ${dragClass} ${visibilityClass}`}>
                              {isOpen ? '-' : `${t.roi > 0 ? '+' : ''}${t.roi}%`}
                            </td>
                          );
                        case 'strategy':
                          return (
                            <td key="cell-strategy" className={`${isCompact ? 'px-3 py-1.5' : 'p-4'} whitespace-nowrap ${dragClass} ${visibilityClass}`}>
                              <span className={`bg-slate-800/60 rounded-lg text-slate-300 font-semibold border border-slate-800/40 ${isCompact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'}`}>
                                {t.strategy}
                              </span>
                            </td>
                          );
                        case 'notes':
                          return (
                            <td key="cell-notes" className={`${isCompact ? 'px-3 py-1.5 text-[11px]' : 'p-4 text-xs'} max-w-xs truncate text-slate-400 italic ${dragClass} ${visibilityClass}`} title={t.notes}>
                              {t.notes || <span className="text-slate-600">-</span>}
                            </td>
                          );
                        default:
                          return null;
                      }
                    })}

                    {/* Actions */}
                    <td className={`${isCompact ? 'px-3 py-1.5' : 'p-4'} whitespace-nowrap text-center`}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => startInlineEdit(t)}
                          className={`hover:bg-indigo-500/15 hover:text-indigo-400 text-slate-400 rounded-lg transition-all cursor-pointer border border-transparent hover:border-indigo-500/10 hover:scale-[1.05] ${isCompact ? 'p-1' : 'p-2'}`}
                          title="Edit langsung di baris"
                        >
                          <Edit2 size={isCompact ? 11 : 12} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Yakin ingin menghapus trade ${t.symbol} pada ${t.date}?`)) {
                              onDelete(t.id);
                              setSelectedTradeIds(prev => prev.filter(id => id !== t.id));
                            }
                          }}
                          className={`hover:bg-rose-500/15 hover:text-rose-400 text-slate-400 rounded-lg transition-all cursor-pointer border border-transparent hover:border-rose-500/10 hover:scale-[1.05] ${isCompact ? 'p-1' : 'p-2'}`}
                          title="Hapus trade"
                        >
                          <Trash2 size={isCompact ? 11 : 12} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                );
              })
            ) : (
              <motion.tr
                key="empty-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <td colSpan={12} className="p-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-3">
                    <div className="p-3 bg-slate-800/20 text-slate-500 rounded-full border border-slate-800/40">
                      <HelpCircle size={24} />
                    </div>
                    <p className="font-bold text-sm text-slate-300">Tidak ditemukan riwayat transaksi.</p>
                    <p className="text-xs text-slate-500 max-w-md">Gunakan tombol "Unggah Excel" atau "Tambah Transaksi" di bagian atas untuk mencatatkan data transaksi baru.</p>
                  </div>
                </td>
              </motion.tr>
            )}
          </AnimatePresence>
        </tbody>
        </table>
      </div>

      {/* Mobile Swipe-to-Action Card List View */}
      <div className="md:hidden space-y-3 px-1 py-1">
        {filteredAndSortedTrades.length > 0 ? (
          filteredAndSortedTrades.map((t) => (
            <MobileTradeCard
              key={t.id}
              t={t}
              currency={currency}
              onEdit={onEdit}
              onDelete={(id) => {
                onDelete(id);
                setSelectedTradeIds((prev) => prev.filter((item) => item !== id));
              }}
              onSelectToggle={(id) => {
                setSelectedTradeIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                );
              }}
              isSelected={selectedTradeIds.includes(t.id)}
            />
          ))
        ) : (
          <div className="p-8 text-center text-slate-500 bg-slate-950/40 rounded-2xl border border-slate-800/40">
            <div className="flex flex-col items-center justify-center gap-3">
              <div className="p-3 bg-slate-800/20 text-slate-500 rounded-full border border-slate-800/40">
                <HelpCircle size={20} />
              </div>
              <p className="font-bold text-xs text-slate-300">Tidak ada riwayat transaksi.</p>
            </div>
          </div>
        )}
      </div>

      {/* Table Footer */}
      <div className="p-5 bg-slate-950/40 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
        <div>
          Menampilkan <strong className="text-slate-300 font-mono">{filteredAndSortedTrades.length}</strong> dari <strong className="text-slate-300 font-mono">{trades.length}</strong> transaksi terdaftar.
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-indigo-400 font-semibold bg-indigo-500/10 border border-indigo-500/10 px-3 py-1 rounded-xl">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
          <span>Tips: Klik header kolom Tanggal, Simbol, atau P&L untuk melakukan pengurutan.</span>
        </div>
      </div>
    </div>
  );
}

interface MobileTradeCardProps {
  key?: any;
  t: any;
  currency: 'IDR' | 'USD';
  onEdit: (trade: any) => void;
  onDelete: (id: string) => void;
  onSelectToggle: (id: string) => void;
  isSelected: boolean;
}

function MobileTradeCard({ t, currency, onEdit, onDelete, onSelectToggle, isSelected }: MobileTradeCardProps) {
  const isWin = t.status === 'WIN';
  const isOpen = t.status === 'OPEN';

  const [dragDirection, setDragDirection] = useState<'none' | 'left' | 'right'>('none');

  const handleDrag = (_event: any, info: any) => {
    if (info.offset.x > 35) {
      setDragDirection('right');
    } else if (info.offset.x < -35) {
      setDragDirection('left');
    } else {
      setDragDirection('none');
    }
  };

  const handleDragEnd = (_event: any, info: any) => {
    if (info.offset.x > 90) {
      onEdit(t);
    } else if (info.offset.x < -90) {
      if (confirm(`Yakin ingin menghapus trade ${t.symbol} pada ${t.date}?`)) {
        onDelete(t.id);
      }
    }
    setDragDirection('none');
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-800/60 bg-slate-950/20">
      {/* Background action hints */}
      <div className="absolute inset-0 flex items-center justify-between px-5 pointer-events-none">
        {/* Left Action: Edit (Swipe Right) */}
        <div className={`flex items-center gap-2 text-emerald-400 transition-all duration-200 ${dragDirection === 'right' ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
          <Edit2 size={16} />
          <span className="text-xs font-extrabold tracking-wider uppercase">Edit</span>
        </div>

        {/* Right Action: Delete (Swipe Left) */}
        <div className={`flex items-center gap-2 text-rose-500 transition-all duration-200 ${dragDirection === 'left' ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
          <span className="text-xs font-extrabold tracking-wider uppercase">Hapus</span>
          <Trash2 size={16} />
        </div>
      </div>

      {/* Foreground card content */}
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.5}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        className={`relative z-10 p-4 rounded-xl border transition-all duration-200 ${
          isSelected 
            ? 'border-indigo-500/40 bg-indigo-500/5 shadow-md' 
            : 'border-slate-800/80 bg-slate-900/90'
        } cursor-grab active:cursor-grabbing select-none`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onSelectToggle(t.id)}
              className="rounded border-slate-800 bg-slate-950 text-indigo-500 focus:ring-0 focus:ring-offset-0 cursor-pointer h-4 w-4 accent-indigo-500"
              onClick={(e) => e.stopPropagation()}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold font-mono text-slate-100 text-sm tracking-wider uppercase">
                  {t.symbol}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold tracking-wider ${
                  t.type === 'BUY' 
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                }`}>
                  {t.type}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-mono mt-0.5">{t.date}</p>
            </div>
          </div>

          <div className="text-right">
            <div className={`font-mono font-bold text-sm ${isOpen ? 'text-sky-400' : isWin ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isOpen ? (
                <span className="text-sky-400/80 text-[10px] uppercase bg-sky-500/10 px-2 py-0.5 rounded">Aktif</span>
              ) : (
                formatCurrency(t.pnl, currency)
              )}
            </div>
            {!isOpen && (
              <p className={`text-[10px] font-bold font-mono mt-0.5 ${isWin ? 'text-emerald-500/80' : 'text-rose-500/80'}`}>
                {t.roi > 0 ? '+' : ''}{t.roi}%
              </p>
            )}
          </div>
        </div>

        {/* Details grid */}
        <div className="mt-3 grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/40 text-center">
          <div>
            <p className="text-[9px] text-slate-500 uppercase tracking-wider">Entry</p>
            <p className="text-xs font-mono font-semibold text-slate-300 mt-0.5">{t.entryPrice.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-[9px] text-slate-500 uppercase tracking-wider">Exit</p>
            <p className="text-xs font-mono font-semibold text-slate-300 mt-0.5">
              {isOpen ? <span className="text-slate-600 italic">-</span> : t.exitPrice.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[9px] text-slate-500 uppercase tracking-wider">Ukuran Qty</p>
            <p className="text-xs font-mono font-semibold text-slate-300 mt-0.5">{t.quantity.toLocaleString()}</p>
          </div>
        </div>

        {/* Meta / tags */}
        {(t.strategy || t.notes || (t.tags && t.tags.length > 0)) && (
          <div className="mt-3 pt-2 border-t border-slate-800/30 flex flex-col gap-2">
            {t.strategy && (
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-400">Setup:</span>
                <span className="bg-slate-800/50 px-2 py-0.5 rounded-lg text-[10px] text-slate-300 font-semibold border border-slate-800/30">
                  {t.strategy}
                </span>
              </div>
            )}
            
            {t.notes && (
              <p className="text-[10px] text-slate-400 italic bg-slate-950/30 p-2 rounded-lg border border-slate-800/20">
                "{t.notes}"
              </p>
            )}

            {t.tags && t.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {t.tags.map((tag, i) => (
                  <span
                    key={`mobile-${t.id}-tag-${i}`}
                    className="inline-flex items-center px-1.5 py-0.25 bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 rounded text-[8px] font-extrabold tracking-wide uppercase"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
