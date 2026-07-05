/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Trade {
  id: string;
  date: string; // YYYY-MM-DD
  symbol: string; // BTCUSD, EURUSD, AAPL, etc.
  type: 'BUY' | 'SELL';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number; // Profit & Loss (positive or negative)
  roi: number; // Return on investment %
  status: 'WIN' | 'LOSS' | 'OPEN';
  strategy: string; // e.g. "Breakout", "EMA Crossover", etc.
  time?: string; // e.g. "14:30" (HH:mm)
  notes?: string;
  tags?: string[];
  stopLoss?: number;
  takeProfit?: number;
}

export interface TradingStats {
  totalTrades: number;
  totalWins: number;
  totalLosses: number;
  totalOpen: number;
  winRate: number;
  totalPnL: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
}

export interface DailyJournalNote {
  date: string; // YYYY-MM-DD
  note: string;
  emotion?: string; // e.g., "Sabar", "FOMO", "Disiplin", "Overtrading", "Tenang", "Ragu"
  tags?: string[];
  dailyNote?: string;
}

