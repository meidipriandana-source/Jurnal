/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { Trade, TradingStats } from './types';

// Helper to generate a unique random ID
export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

// Robust float parser handling currency formats and different locales (USD vs. IDR)
export function cleanAndParseFloat(val: any, isIDR: boolean = false): number {
  if (val === undefined || val === null || val === '') return 0;
  if (typeof val === 'number') return val;
  
  let str = String(val).trim();
  
  // Remove currency symbols and common prefix/suffix characters
  str = str.replace(/(Rp|\$|€|£|¥|IDR|USD)/gi, '');
  // Remove all whitespace
  str = str.replace(/\s+/g, '');
  
  if (str === '') return 0;

  const dotCount = (str.match(/\./g) || []).length;
  const commaCount = (str.match(/,/g) || []).length;

  if (dotCount > 1) {
    // Multiple dots -> thousand separators (IDR style: 1.500.000)
    str = str.replace(/\./g, '');
    if (commaCount === 1) {
      str = str.replace(/,/g, '.');
    }
  } else if (commaCount > 1) {
    // Multiple commas -> thousand separators (USD style: 1,500,000)
    str = str.replace(/,/g, '');
  } else if (dotCount === 1 && commaCount === 1) {
    const dotIndex = str.indexOf('.');
    const commaIndex = str.indexOf(',');
    if (commaIndex > dotIndex) {
      // IDR style: 1.500,50 -> remove dot, replace comma with dot
      str = str.replace(/\./g, '').replace(/,/g, '.');
    } else {
      // USD style: 1,500.50 -> remove comma
      str = str.replace(/,/g, '');
    }
  } else if (commaCount === 1) {
    // Single comma, no dot (e.g. "1,5" or "1,500")
    const parts = str.split(',');
    const lastPart = parts[parts.length - 1];
    if (lastPart.length === 3 && !isIDR) {
      // USD style thousand separator, e.g. "1,500" -> "1500"
      str = str.replace(/,/g, '');
    } else {
      // Decimal separator, e.g. "1,5" -> "1.5"
      str = str.replace(/,/g, '.');
    }
  } else if (dotCount === 1) {
    // Single dot, no comma (e.g. "1.500" or "12.5" or "1.0850")
    const parts = str.split('.');
    const firstPart = parts[0];
    const lastPart = parts[1];
    // In IDR, a single dot followed by exactly 3 digits is usually a thousand separator
    if (isIDR && lastPart.length === 3 && firstPart !== '0') {
      str = str.replace(/\./g, '');
    }
  }

  const num = Number(str);
  return isNaN(num) ? 0 : num;
}

// Format number as Indonesian Rupiah or USD
export function formatCurrency(amount: number, currency: 'IDR' | 'USD' = 'USD'): string {
  if (currency === 'IDR') {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } else {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }
}

// Download Excel Template for users to fill in
export function downloadExcelTemplate() {
  const headers = [
    'Tanggal (YYYY-MM-DD)',
    'Simbol/Pasangan',
    'Tipe (BUY/SELL)',
    'Harga Masuk',
    'Harga Keluar',
    'Jumlah/Ukuran',
    'Strategi/Setup',
    'P&L (Keuntungan/Kerugian)',
    'Catatan'
  ];

  const sampleData = [
    [
      '2026-07-01',
      'BTCUSD',
      'BUY',
      62500,
      64200,
      0.5,
      'Support Bounce',
      850,
      'Breakout resistansi minor H4, target tercapai'
    ],
    [
      '2026-07-02',
      'EURUSD',
      'SELL',
      1.0850,
      1.0810,
      100000,
      'EMA Crossover',
      400,
      'Rejection di EMA 200, take profit tercapai'
    ],
    [
      '2026-07-02',
      'AAPL',
      'BUY',
      185.50,
      182.00,
      50,
      'Breakout',
      -175,
      'False breakout, kena stop loss'
    ],
    [
      '2026-07-03',
      'ETHUSD',
      'BUY',
      3450,
      0,
      1,
      'Support Bounce',
      0,
      'Posisi masih terbuka (Keluar/Exit = 0 untuk posisi terbuka)'
    ]
  ];

  // Combine headers and sample rows
  const wsData = [headers, ...sampleData];

  // Create workbook and worksheet
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Set column widths
  const colWidths = [
    { wch: 22 }, // Tanggal
    { wch: 16 }, // Simbol
    { wch: 15 }, // Tipe
    { wch: 14 }, // Harga Masuk
    { wch: 14 }, // Harga Keluar
    { wch: 14 }, // Jumlah
    { wch: 18 }, // Strategi
    { wch: 24 }, // P&L
    { wch: 35 }  // Catatan
  ];
  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, 'Template Jurnal Trading');

  // Trigger download
  XLSX.writeFile(wb, 'template_jurnal_trading.xlsx');
}

/**
 * Suggests tags ('Scalping', 'Swing', etc.) for an imported trade by analyzing
 * its duration and P&L volatility.
 */
export function suggestTradeTags(
  symbol: string,
  type: 'BUY' | 'SELL',
  entryPrice: number,
  exitPrice: number,
  quantity: number,
  pnl: number,
  roi: number,
  status: 'WIN' | 'LOSS' | 'OPEN',
  entryDate: Date | null,
  exitDate: Date | null,
  durationMinutesVal?: number
): string[] {
  const tags: string[] = [];
  
  // 1. Calculate duration in minutes if possible
  let durationMins: number | null = null;
  
  if (durationMinutesVal !== undefined && durationMinutesVal > 0) {
    durationMins = durationMinutesVal;
  } else if (entryDate && exitDate) {
    try {
      const diffMs = exitDate.getTime() - entryDate.getTime();
      if (diffMs > 0) {
        durationMins = diffMs / (1000 * 60);
      }
    } catch {
      // Ignore
    }
  }
  
  // 2. Classify based on duration
  let durationCategory: 'Scalping' | 'Day Trading' | 'Swing' | 'Position' | null = null;
  if (durationMins !== null) {
    if (durationMins <= 15) {
      durationCategory = 'Scalping';
    } else if (durationMins <= 360) { // 6 hours (short holding time is usually scalping/intraday)
      durationCategory = 'Scalping';
    } else if (durationMins <= 1440) { // 24 hours (1 day)
      durationCategory = 'Day Trading';
    } else if (durationMins <= 10080) { // 7 days
      durationCategory = 'Swing';
    } else {
      durationCategory = 'Position';
    }
  }

  // 3. Classify based on P&L volatility (ROI size relative to standard movements)
  const absRoi = Math.abs(roi);
  let volatilityCategory: 'Scalping' | 'Day Trading' | 'Swing' | 'Position' | null = null;
  if (absRoi > 0) {
    if (absRoi < 0.4) {
      volatilityCategory = 'Scalping';
    } else if (absRoi < 1.5) {
      volatilityCategory = 'Day Trading';
    } else if (absRoi < 5.0) {
      volatilityCategory = 'Swing';
    } else {
      volatilityCategory = 'Position';
    }
  }

  // 4. Combine duration and volatility classifications
  let tradingStyle = 'Swing'; // Default fallback
  if (durationCategory && volatilityCategory) {
    if (durationCategory === volatilityCategory) {
      tradingStyle = durationCategory;
    } else {
      // Lean towards duration for trading style, as it's the defining dimension for style
      tradingStyle = durationCategory; 
    }
  } else if (durationCategory) {
    tradingStyle = durationCategory;
  } else if (volatilityCategory) {
    tradingStyle = volatilityCategory;
  } else {
    // Fallback if no numeric info: analyze based on absolute P&L
    const absPnL = Math.abs(pnl);
    if (absPnL > 0) {
      if (absPnL < 15) {
        tradingStyle = 'Scalping';
      } else if (absPnL < 120) {
        tradingStyle = 'Day Trading';
      } else {
        tradingStyle = 'Swing';
      }
    }
  }

  tags.push(tradingStyle);

  // 5. Add complementary asset-class tag based on the symbol
  const sym = symbol.toUpperCase();
  if (
    sym.includes('BTC') ||
    sym.includes('ETH') ||
    sym.includes('SOL') ||
    sym.includes('DOGE') ||
    sym.includes('XRP') ||
    sym.includes('ADA') ||
    sym.includes('USDT') ||
    sym.includes('USDC') ||
    sym.includes('CRYPTO')
  ) {
    tags.push('Crypto');
  } else if (
    sym.includes('XAU') ||
    sym.includes('GOLD') ||
    sym.includes('XAG') ||
    sym.includes('SILVER') ||
    sym.includes('WTI') ||
    sym.includes('OIL') ||
    sym.includes('BRN')
  ) {
    tags.push('Emas');
  } else if (
    sym.length === 6 ||
    sym.includes('/') ||
    sym.includes('EUR') ||
    sym.includes('GBP') ||
    sym.includes('JPY') ||
    sym.includes('AUD') ||
    sym.includes('CAD') ||
    sym.includes('CHF') ||
    sym.includes('NZD')
  ) {
    if (!sym.includes('US30') && !sym.includes('NAS100') && !sym.includes('SPX') && !sym.includes('GER30')) {
      tags.push('Forex');
    } else {
      tags.push('Saham');
    }
  } else {
    tags.push('Saham');
  }

  // 6. Outcome quality / behavior tag
  if (status === 'WIN') {
    tags.push('Disiplin');
  } else if (status === 'LOSS') {
    if (absRoi > 4.5 && pnl < -150) {
      tags.push('FOMO');
    } else {
      tags.push('Disiplin');
    }
  }

  return tags;
}

// Parse Excel / CSV File
export function parseExcelFile(file: File): Promise<Trade[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          throw new Error('Gagal membaca file: Data kosong');
        }

        const workbook = XLSX.read(data, { type: 'binary', cellDates: true });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Convert sheet to JSON array
        const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (rows.length < 2) {
          throw new Error('File excel kosong atau tidak memiliki data baris.');
        }

        const isIDR = JSON.stringify(rows).toLowerCase().includes('rp') || 
                      JSON.stringify(rows).toLowerCase().includes('idr') || 
                      JSON.stringify(rows).toLowerCase().includes('rupiah') ||
                      JSON.stringify(rows).toLowerCase().includes('hasil bersih') ||
                      JSON.stringify(rows).toLowerCase().includes('keuntungan');

        const rawHeaders = rows[0].map((h: any) => String(h).toLowerCase().trim());
        const dataRows = rows.slice(1);

        // Find column indices by mapping potential names (Indonesian & English)
        const findIndex = (aliases: string[]): number => {
          return rawHeaders.findIndex((h) =>
            aliases.some((alias) => h.includes(alias.toLowerCase()))
          );
        };

        const idxDate = findIndex(['tanggal', 'date', 'time', 'waktu']);
        const idxSymbol = findIndex(['simbol', 'pasangan', 'symbol', 'pair', 'ticker']);
        const idxType = findIndex(['tipe', 'type', 'aksi', 'action', 'buy/sell', 'arah', 'direction']);
        const idxEntry = findIndex(['masuk', 'entry', 'harga masuk', 'buy price', 'sell price']);
        const idxExit = findIndex(['keluar', 'exit', 'harga keluar', 'close price']);
        const idxQty = findIndex(['jumlah', 'ukuran', 'quantity', 'qty', 'size', 'lot', 'vol', 'volume']);
        const idxStrategy = findIndex(['strategi', 'setup', 'strategy', 'metode', 'method']);
        const idxPnL = findIndex(['p&l', 'pnl', 'untung', 'rugi', 'profit', 'loss', 'hasil', 'gain']);
        const idxNotes = findIndex(['catatan', 'keterangan', 'notes', 'note', 'comment', 'deskripsi']);
        const idxExitDate = findIndex(['tanggal keluar', 'exit date', 'close date', 'waktu keluar', 'exit time', 'close time', 'tanggal exit', 'waktu exit', 'close_time', 'exit_time']);
        const idxDuration = findIndex(['durasi', 'duration', 'hold time', 'holding time', 'lama hold', 'duration minutes']);

        const parsedTrades: Trade[] = [];

        for (let i = 0; i < dataRows.length; i++) {
          const row = dataRows[i];
          // Skip empty rows
          if (!row || row.length === 0 || row.every((cell: any) => cell === undefined || cell === null || cell === '')) {
            continue;
          }

          // Parse Tanggal (Date)
          let dateStr = '2026-07-03';
          let entryDateVal: Date | null = null;
          if (idxDate !== -1 && row[idxDate] !== undefined) {
            const rawVal = row[idxDate];
            if (rawVal instanceof Date) {
              entryDateVal = rawVal;
              dateStr = rawVal.toISOString().split('T')[0];
            } else if (typeof rawVal === 'number') {
              // Handle Excel serial date
              const excelEpoch = new Date(Date.UTC(1899, 11, 30));
              const jsDate = new Date(excelEpoch.getTime() + rawVal * 86400000);
              entryDateVal = jsDate;
              dateStr = jsDate.toISOString().split('T')[0];
            } else {
              // Attempt to clean string format (e.g. DD-MM-YYYY to YYYY-MM-DD or similar)
              const str = String(rawVal).trim();
              if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
                dateStr = str;
                entryDateVal = new Date(str);
              } else {
                // Try converting standard Date parser
                const parsedDate = new Date(str);
                if (!isNaN(parsedDate.getTime())) {
                  entryDateVal = parsedDate;
                  dateStr = parsedDate.toISOString().split('T')[0];
                }
              }
            }
          }

          // Parse Exit Date / Time if available
          let exitDateVal: Date | null = null;
          let exitDateStr: string | null = null;
          if (idxExitDate !== -1 && row[idxExitDate] !== undefined) {
            const rawExitVal = row[idxExitDate];
            if (rawExitVal instanceof Date) {
              exitDateVal = rawExitVal;
              exitDateStr = rawExitVal.toISOString().split('T')[0];
            } else if (typeof rawExitVal === 'number') {
              const excelEpoch = new Date(Date.UTC(1899, 11, 30));
              const jsDate = new Date(excelEpoch.getTime() + rawExitVal * 86400000);
              exitDateVal = jsDate;
              exitDateStr = jsDate.toISOString().split('T')[0];
            } else {
              const str = String(rawExitVal).trim();
              if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
                exitDateStr = str;
                exitDateVal = new Date(str);
              } else {
                const parsedDate = new Date(str);
                if (!isNaN(parsedDate.getTime())) {
                  exitDateVal = parsedDate;
                  exitDateStr = parsedDate.toISOString().split('T')[0];
                }
              }
            }
          }

          // Parse Duration if available
          let durationMinutesVal: number | undefined;
          if (idxDuration !== -1 && row[idxDuration] !== undefined) {
            const rawDur = row[idxDuration];
            if (typeof rawDur === 'number') {
              // If it's a number, it could be fractional days or minutes
              if (rawDur < 1) {
                durationMinutesVal = rawDur * 24 * 60;
              } else {
                durationMinutesVal = rawDur;
              }
            } else {
              const strDur = String(rawDur).toLowerCase().trim();
              const mMatch = strDur.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|menit)$/);
              const hMatch = strDur.match(/^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|jam)$/);
              const dMatch = strDur.match(/^(\d+(?:\.\d+)?)\s*(?:d|day|days|hari)$/);
              
              if (mMatch) {
                durationMinutesVal = parseFloat(mMatch[1]);
              } else if (hMatch) {
                durationMinutesVal = parseFloat(hMatch[1]) * 60;
              } else if (dMatch) {
                durationMinutesVal = parseFloat(dMatch[1]) * 24 * 60;
              } else {
                const rawNum = parseFloat(strDur);
                if (!isNaN(rawNum)) {
                  durationMinutesVal = rawNum;
                }
              }
            }
          }

          // If no explicit duration column, but we have entry and exit date objects with times
          if (entryDateVal && exitDateVal && !durationMinutesVal) {
            const diffMs = exitDateVal.getTime() - entryDateVal.getTime();
            if (diffMs > 0) {
              durationMinutesVal = diffMs / (1000 * 60);
            }
          }

          // Parse Simbol/Pasangan
          const symbol = idxSymbol !== -1 && row[idxSymbol] !== undefined
            ? String(row[idxSymbol]).toUpperCase().trim()
            : 'BTCUSD';

          // Parse Tipe
          let type: 'BUY' | 'SELL' = 'BUY';
          if (idxType !== -1 && row[idxType] !== undefined) {
            const rawType = String(row[idxType]).toUpperCase().trim();
            if (rawType.includes('SELL') || rawType.includes('JUAL') || rawType === 'S') {
              type = 'SELL';
            }
          }

          // Parse entry, exit, qty
          const entryPrice = idxEntry !== -1 && row[idxEntry] !== undefined ? cleanAndParseFloat(row[idxEntry], isIDR) : 0;
          const exitPrice = idxExit !== -1 && row[idxExit] !== undefined ? cleanAndParseFloat(row[idxExit], isIDR) : 0;
          const quantity = idxQty !== -1 && row[idxQty] !== undefined ? cleanAndParseFloat(row[idxQty], isIDR) : 1;

          // Parse PnL
          let pnl = idxPnL !== -1 && row[idxPnL] !== undefined ? cleanAndParseFloat(row[idxPnL], isIDR) : 0;

          // If exit price and entry price are provided, and pnl is 0, we can calculate pnl automatically
          if (pnl === 0 && entryPrice > 0 && exitPrice > 0) {
            if (type === 'BUY') {
              pnl = (exitPrice - entryPrice) * quantity;
            } else {
              pnl = (entryPrice - exitPrice) * quantity;
            }
          }

          // Parse Status
          let status: 'WIN' | 'LOSS' | 'OPEN' = 'OPEN';
          if (exitPrice === 0 || exitPrice === undefined) {
            status = 'OPEN';
          } else {
            status = pnl > 0 ? 'WIN' : pnl < 0 ? 'LOSS' : 'WIN'; // 0 pnl is classified as WIN or user choice
          }

          // Calculate ROI %
          let roi = 0;
          if (entryPrice > 0) {
            if (type === 'BUY') {
              roi = ((exitPrice - entryPrice) / entryPrice) * 100;
            } else {
              roi = ((entryPrice - exitPrice) / entryPrice) * 100;
            }
          }
          if (status === 'OPEN') {
            roi = 0;
          }

          const finalRoi = parseFloat(roi.toFixed(2));

          // Suggest tags automatically
          const suggestedTags = suggestTradeTags(
            symbol,
            type,
            entryPrice,
            exitPrice,
            quantity,
            pnl,
            finalRoi,
            status,
            entryDateVal,
            exitDateVal,
            durationMinutesVal
          );

          // Parse Strategi
          const strategy = idxStrategy !== -1 && row[idxStrategy] !== undefined
            ? String(row[idxStrategy]).trim()
            : 'Umum';

          // Parse Catatan
          const notes = idxNotes !== -1 && row[idxNotes] !== undefined
            ? String(row[idxNotes]).trim()
            : '';

          parsedTrades.push({
            id: generateId(),
            date: dateStr,
            symbol,
            type,
            entryPrice,
            exitPrice,
            quantity,
            pnl,
            roi: finalRoi,
            status,
            strategy: strategy || 'Umum',
            notes,
            tags: suggestedTags,
          });
        }

        resolve(parsedTrades);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
}

// Calculate statistical metrics
export function calculateStats(trades: Trade[]): TradingStats {
  const totalTrades = trades.length;
  const totalOpen = trades.filter((t) => t.status === 'OPEN').length;
  const closedTrades = trades.filter((t) => t.status !== 'OPEN');

  const totalWins = closedTrades.filter((t) => t.status === 'WIN').length;
  const totalLosses = closedTrades.filter((t) => t.status === 'LOSS').length;

  const winRate = closedTrades.length > 0 ? (totalWins / closedTrades.length) * 100 : 0;
  const totalPnL = trades.reduce((sum, t) => sum + t.pnl, 0);

  const wins = closedTrades.filter((t) => t.pnl > 0).map((t) => t.pnl);
  const losses = closedTrades.filter((t) => t.pnl < 0).map((t) => t.pnl);

  const averageWin = wins.length > 0 ? wins.reduce((sum, v) => sum + v, 0) / wins.length : 0;
  const averageLoss = losses.length > 0 ? losses.reduce((sum, v) => sum + v, 0) / losses.length : 0;

  const grossProfit = wins.reduce((sum, v) => sum + v, 0);
  const grossLoss = Math.abs(losses.reduce((sum, v) => sum + v, 0));

  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;

  return {
    totalTrades,
    totalWins,
    totalLosses,
    totalOpen,
    winRate: parseFloat(winRate.toFixed(1)),
    totalPnL: parseFloat(totalPnL.toFixed(2)),
    averageWin: parseFloat(averageWin.toFixed(2)),
    averageLoss: parseFloat(averageLoss.toFixed(2)),
    profitFactor: parseFloat(profitFactor.toFixed(2)),
  };
}

// Generate fallback mock trades if user has no trades yet, to make the dashboard look instantly interactive and stunning!
export function getMockTrades(): Trade[] {
  return [
    {
      id: 'mock-1',
      date: '2026-06-25',
      time: '09:30',
      symbol: 'BTCUSD',
      type: 'BUY',
      entryPrice: 61200,
      exitPrice: 63800,
      quantity: 0.8,
      pnl: 2080,
      roi: 4.25,
      status: 'WIN',
      strategy: 'Support Bounce',
      notes: 'Pantulan kuat dari level support H4 harian. Trend bullish solid.',
      tags: ['Swing', 'Disiplin', 'Crypto']
    },
    {
      id: 'mock-2',
      date: '2026-06-26',
      time: '14:15',
      symbol: 'EURUSD',
      type: 'SELL',
      entryPrice: 1.0890,
      exitPrice: 1.0830,
      quantity: 150000,
      pnl: 900,
      roi: 0.55,
      status: 'WIN',
      strategy: 'EMA Crossover',
      notes: 'EMA 20 & 50 crossover bearish di TF M30. Sesuai rencana.',
      tags: ['Scalping', 'Disiplin', 'Forex']
    },
    {
      id: 'mock-3',
      date: '2026-06-27',
      time: '16:45',
      symbol: 'XAUUSD',
      type: 'BUY',
      entryPrice: 2320,
      exitPrice: 2305,
      quantity: 20,
      pnl: -300,
      roi: -0.65,
      status: 'LOSS',
      strategy: 'Breakout',
      notes: 'False breakout pada level resistansi 2325, stop loss tersentuh.',
      tags: ['Breakout', 'FOMO', 'Emas']
    },
    {
      id: 'mock-4',
      date: '2026-06-29',
      time: '20:30',
      symbol: 'AAPL',
      type: 'BUY',
      entryPrice: 182.40,
      exitPrice: 189.60,
      quantity: 100,
      pnl: 720,
      roi: 3.95,
      status: 'WIN',
      strategy: 'Breakout',
      notes: 'Breakout all-time high dengan volume besar, target R:R 1:2 terpenuhi.',
      tags: ['Swing', 'Disiplin', 'Saham']
    },
    {
      id: 'mock-5',
      date: '2026-06-30',
      time: '21:15',
      symbol: 'TSLA',
      type: 'SELL',
      entryPrice: 178.50,
      exitPrice: 181.20,
      quantity: 50,
      pnl: -135,
      roi: -1.51,
      status: 'LOSS',
      strategy: 'Mean Reversion',
      notes: 'Melawan arah tren naik utama, stop loss terlalu ketat.',
      tags: ['Swing', 'Ragu', 'Saham']
    },
    {
      id: 'mock-6',
      date: '2026-07-01',
      time: '15:00',
      symbol: 'GBPUSD',
      type: 'BUY',
      entryPrice: 1.2650,
      exitPrice: 1.2720,
      quantity: 100000,
      pnl: 700,
      roi: 0.55,
      status: 'WIN',
      strategy: 'Support Bounce',
      notes: 'Double bottom di support psikologis 1.2600. Rebound mulus.',
      tags: ['Swing', 'Disiplin', 'Forex']
    },
    {
      id: 'mock-7',
      date: '2026-07-02',
      time: '10:45',
      symbol: 'SOLUSD',
      type: 'BUY',
      entryPrice: 142,
      exitPrice: 138,
      quantity: 30,
      pnl: -120,
      roi: -2.82,
      status: 'LOSS',
      strategy: 'EMA Crossover',
      notes: 'Pasar bergejolak tinggi menjelang rilis data ekonomi.',
      tags: ['Scalping', 'Overtrading', 'Crypto']
    },
    {
      id: 'mock-8',
      date: new Date().toLocaleDateString('en-CA'),
      time: '19:30',
      symbol: 'ETHUSD',
      type: 'BUY',
      entryPrice: 3450,
      exitPrice: 3600,
      quantity: 1,
      pnl: 150,
      roi: 4.35,
      status: 'WIN',
      strategy: 'Breakout',
      notes: 'Breakout konfirmasi harian. Transaksi hari ini mencapai target harian.',
      tags: ['Scalping', 'Disiplin', 'Crypto']
    }
  ];
}
