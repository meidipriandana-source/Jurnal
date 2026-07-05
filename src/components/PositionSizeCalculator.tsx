import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Calculator, 
  Percent, 
  DollarSign, 
  ShieldAlert, 
  TrendingUp, 
  Coins, 
  Info,
  Scale,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { formatCurrency } from '../utils';

interface PositionSizeCalculatorProps {
  isOpen: boolean;
  onClose: () => void;
  currency: 'USD' | 'IDR';
}

type AssetType = 'crypto_stock' | 'forex' | 'gold';

export default function PositionSizeCalculator({ isOpen, onClose, currency }: PositionSizeCalculatorProps) {
  // Calculator States
  const [assetType, setAssetType] = useState<AssetType>('crypto_stock');
  const [accountSize, setAccountSize] = useState<number>(() => {
    return currency === 'IDR' ? 150000000 : 10000;
  });
  const [riskPercent, setRiskPercent] = useState<number>(1); // default 1%
  const [entryPrice, setEntryPrice] = useState<number>(0);
  const [stopLossPrice, setStopLossPrice] = useState<number>(0);
  const [stopLossPips, setStopLossPips] = useState<number>(20); // for forex
  const [pipValuePerLot, setPipValuePerLot] = useState<number>(10); // Standard Lot EUR/USD typical $10 pip value

  // Leverage slider or input for capital requirements
  const [leverage, setLeverage] = useState<number>(1);

  // Auto-calculated fields
  const riskAmount = useMemo(() => {
    return (accountSize * riskPercent) / 100;
  }, [accountSize, riskPercent]);

  // Adjust account size preset if currency changes
  useEffect(() => {
    if (currency === 'IDR') {
      setAccountSize(150000000);
      setEntryPrice(12000);
      setStopLossPrice(11500);
    } else {
      setAccountSize(10000);
      setEntryPrice(150);
      setStopLossPrice(145);
    }
  }, [currency]);

  // Quick risk presets
  const riskPresets = [0.5, 1, 1.5, 2, 3, 5];

  // Primary position calculation logic
  const results = useMemo(() => {
    let units = 0;
    let lots = 0;
    let stopLossPercent = 0;
    let totalPositionValue = 0;
    let marginRequired = 0;
    let stopLossDistancePrice = 0;
    let isValid = false;

    if (assetType === 'crypto_stock') {
      if (entryPrice > 0 && stopLossPrice > 0 && entryPrice !== stopLossPrice) {
        stopLossDistancePrice = Math.abs(entryPrice - stopLossPrice);
        stopLossPercent = (stopLossDistancePrice / entryPrice) * 100;
        
        if (stopLossDistancePrice > 0) {
          units = riskAmount / stopLossDistancePrice;
          lots = units / 100; // Indonestock has 100 units = 1 lot, typical crypto uses raw units
          totalPositionValue = units * entryPrice;
          marginRequired = totalPositionValue / leverage;
          isValid = true;
        }
      }
    } else if (assetType === 'gold') {
      // Gold (XAU/USD) 1 Standard Lot = 100 oz. 
      // 1 pip (0.10 price change) or typical distance in price.
      // Let's use entry and stop loss price
      if (entryPrice > 0 && stopLossPrice > 0 && entryPrice !== stopLossPrice) {
        stopLossDistancePrice = Math.abs(entryPrice - stopLossPrice);
        stopLossPercent = (stopLossDistancePrice / entryPrice) * 100;
        // In Gold: 1 USD move on 1 Standard Lot (100 oz) is $100 PnL.
        // So PnL = (Entry - Exit) * Lots * 100
        // Risk Amount = Distance * Lots * 100 -> Lots = Risk Amount / (Distance * 100)
        if (stopLossDistancePrice > 0) {
          lots = riskAmount / (stopLossDistancePrice * 100);
          units = lots * 100; // ounces
          totalPositionValue = units * entryPrice;
          marginRequired = totalPositionValue / leverage;
          isValid = true;
        }
      }
    } else {
      // Forex
      // Position Size (Lots) = Risk Amount / (Stop Loss in Pips * Pip Value per Standard Lot)
      if (stopLossPips > 0 && pipValuePerLot > 0) {
        lots = riskAmount / (stopLossPips * pipValuePerLot);
        units = lots * 100000; // Standard lot size is 100,000 units
        
        if (entryPrice > 0) {
          totalPositionValue = units * entryPrice;
          marginRequired = totalPositionValue / leverage;
        } else {
          totalPositionValue = units; // Approximate base currency value
          marginRequired = totalPositionValue / leverage;
        }
        isValid = true;
      }
    }

    return {
      units,
      lots,
      stopLossPercent,
      totalPositionValue,
      marginRequired,
      stopLossDistancePrice,
      isValid
    };
  }, [assetType, accountSize, riskAmount, entryPrice, stopLossPrice, stopLossPips, pipValuePerLot, leverage]);

  // Handle click on body backdrop
  const handleBackdropClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).id === 'calculator-overlay') {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div 
          className="fixed inset-0 z-50 overflow-hidden flex justify-end"
          id="position-calculator-sidebar-wrapper"
        >
          {/* Dark Glass Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity"
            id="calculator-overlay"
          />

          {/* Slide-out Sidebar Drawer container */}
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="relative w-full max-w-lg bg-slate-900 border-l border-slate-800/80 shadow-2xl flex flex-col h-full z-10"
          >
            {/* Header */}
            <div className="p-5 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/90 backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 rounded-xl">
                  <Calculator size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-100 text-sm tracking-tight font-display">Kalkulator Ukuran Posisi</h3>
                  <p className="text-[10px] font-medium text-slate-500">Hitung presisi risiko dan ukuran lot Anda secara instan</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-all cursor-pointer"
                id="close-calculator-btn"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Content Form */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
              
              {/* ASSET TYPE SWITCH */}
              <div className="space-y-2">
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Kategori Aset Finansial</label>
                <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-1 rounded-xl border border-slate-800/60">
                  <button
                    onClick={() => {
                      setAssetType('crypto_stock');
                      if (entryPrice === 0) {
                        setEntryPrice(currency === 'USD' ? 150 : 12000);
                        setStopLossPrice(currency === 'USD' ? 145 : 11500);
                      }
                    }}
                    className={`px-3 py-2 text-[10px] font-bold rounded-lg transition-all cursor-pointer text-center ${
                      assetType === 'crypto_stock' 
                        ? 'bg-indigo-600 text-indigo-50 shadow-md' 
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                    }`}
                  >
                    Saham & Kripto
                  </button>
                  <button
                    onClick={() => {
                      setAssetType('forex');
                      if (entryPrice === 0) setEntryPrice(1.0850);
                    }}
                    className={`px-3 py-2 text-[10px] font-bold rounded-lg transition-all cursor-pointer text-center ${
                      assetType === 'forex' 
                        ? 'bg-indigo-600 text-indigo-50 shadow-md' 
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                    }`}
                  >
                    Forex (Mata Uang)
                  </button>
                  <button
                    onClick={() => {
                      setAssetType('gold');
                      setEntryPrice(currency === 'USD' ? 2350 : 38000000);
                      setStopLossPrice(currency === 'USD' ? 2330 : 37500000);
                    }}
                    className={`px-3 py-2 text-[10px] font-bold rounded-lg transition-all cursor-pointer text-center ${
                      assetType === 'gold' 
                        ? 'bg-indigo-600 text-indigo-50 shadow-md' 
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                    }`}
                  >
                    Emas (Gold/XAU)
                  </button>
                </div>
              </div>

              {/* SECTION 1: ACCOUNT & CAPITAL RISK */}
              <div className="bg-slate-950/40 p-4 border border-slate-800/40 rounded-2xl space-y-4">
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">
                  1. Ukuran Modal & Batas Risiko
                </span>

                {/* Account Size Input */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs text-slate-300 font-semibold">Total Saldo Akun</label>
                    <span className="text-[10px] text-slate-500 font-medium">Beban ekuitas trading harian</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500 font-bold text-xs">
                      {currency === 'USD' ? '$' : 'Rp'}
                    </div>
                    <input
                      type="number"
                      value={accountSize || ''}
                      onChange={(e) => setAccountSize(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                      placeholder="Masukkan saldo akun"
                    />
                  </div>
                </div>

                {/* Risk Percentage Slider */}
                <div className="space-y-2 pt-1">
                  <div className="flex justify-between items-center text-xs">
                    <label className="text-slate-300 font-semibold">Risiko per Transaksi</label>
                    <span className="font-mono font-bold text-indigo-400 px-2 py-0.5 bg-indigo-500/10 rounded-md">
                      {riskPercent}% (≈ {formatCurrency(riskAmount, currency)})
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="10"
                    step="0.1"
                    value={riskPercent}
                    onChange={(e) => setRiskPercent(Number(e.target.value))}
                    className="w-full accent-indigo-500 h-1.5 bg-slate-850 rounded-lg appearance-none cursor-pointer"
                  />
                  {/* Presets */}
                  <div className="flex justify-between gap-1">
                    {riskPresets.map((preset) => (
                      <button
                        key={preset}
                        onClick={() => setRiskPercent(preset)}
                        className={`flex-1 py-1 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${
                          riskPercent === preset 
                            ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 shadow-xs' 
                            : 'bg-slate-900 border-slate-800/60 text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* SECTION 2: ENTRY AND STOP LOSS PARAMETERS */}
              <div className="bg-slate-950/40 p-4 border border-slate-800/40 rounded-2xl space-y-4">
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">
                  2. Parameter Harga Masuk & Proteksi
                </span>

                {assetType !== 'forex' ? (
                  // PRICE BASED INPUTS FOR STOCKS, CRYPTO, AND GOLD
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-300 font-semibold">Harga Masuk (Entry)</label>
                      <input
                        type="number"
                        value={entryPrice || ''}
                        onChange={(e) => setEntryPrice(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                        placeholder="Harga entry"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-300 font-semibold">Harga Stop Loss (SL)</label>
                      <input
                        type="number"
                        value={stopLossPrice || ''}
                        onChange={(e) => setStopLossPrice(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                        placeholder="Harga SL"
                      />
                    </div>
                  </div>
                ) : (
                  // FOREX PIP BASED INPUTS
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-300 font-semibold">Jarak SL (dalam Pip)</label>
                        <input
                          type="number"
                          value={stopLossPips || ''}
                          onChange={(e) => setStopLossPips(Math.max(1, Number(e.target.value)))}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                          placeholder="Jarak SL"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-300 font-semibold">Nilai Pip per Standard Lot</label>
                        <input
                          type="number"
                          value={pipValuePerLot || ''}
                          onChange={(e) => setPipValuePerLot(Math.max(0.1, Number(e.target.value)))}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                          placeholder="Nilai Pip per Lot"
                        />
                      </div>
                    </div>
                    
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-850 text-[10px] text-slate-400 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-slate-300">
                        <Info size={11} className="text-indigo-400" />
                        <span>Panduan Pip & Ukuran Lot Forex:</span>
                      </div>
                      <p className="leading-relaxed">
                        • <strong>Standard Lot (100.000 unit)</strong>: Nilai default pip EUR/USD adalah <strong>10 USD</strong>.
                        <br />
                        • Untuk pair JPY (seperti USD/JPY): default pip value sekitar <strong>6.5 s/d 9 USD</strong> tergantung kurs berjalan.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-300 font-semibold flex justify-between">
                        <span>Harga Entry Opsional (Untuk mengukur total leverage & margin)</span>
                        <span className="text-[10px] text-slate-500">Boleh dikosongkan</span>
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        value={entryPrice || ''}
                        onChange={(e) => setEntryPrice(Math.max(0, Number(e.target.value)))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition-all font-mono"
                        placeholder="Contoh: 1.0850"
                      />
                    </div>
                  </div>
                )}

                {/* Leverage Slider (For Margin Required Calculation) */}
                <div className="space-y-2 pt-2 border-t border-slate-800/40">
                  <div className="flex justify-between items-center text-xs">
                    <label className="text-slate-300 font-semibold">Daya Ungkit (Leverage)</label>
                    <span className="font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-md">
                      1:{leverage}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="500"
                    step="1"
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    className="w-full accent-amber-500 h-1.5 bg-slate-850 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                    <span>1:1 (Tanpa Leverage)</span>
                    <span>1:100</span>
                    <span>1:200</span>
                    <span>1:500 (Maks)</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Sticky Results Footer / Analysis Box */}
            <div className="p-5 border-t border-slate-800 bg-slate-950 rounded-b-lg space-y-4 shadow-inner">
              
              {results.isValid ? (
                <div className="space-y-4">
                  
                  {/* LOT SIZE / UNIT RESULT HIGHLIGHT */}
                  <div className="bg-gradient-to-r from-indigo-900/40 to-indigo-950/30 rounded-2xl p-4 border border-indigo-500/20 shadow-lg flex items-center justify-between relative overflow-hidden">
                    <div className="absolute -right-3 -bottom-3 text-indigo-500/5 rotate-12">
                      <Scale size={120} />
                    </div>
                    
                    <div className="space-y-1 z-10">
                      <span className="text-[9px] text-indigo-300 font-extrabold uppercase tracking-widest flex items-center gap-1">
                        <Sparkles size={11} className="text-indigo-400" />
                        Ukuran Posisi Direkomendasikan
                      </span>
                      
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold font-mono tracking-tight text-white">
                          {assetType === 'forex' ? results.lots.toFixed(2) : results.units.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </span>
                        <span className="text-xs font-bold text-indigo-300">
                          {assetType === 'forex' ? 'Standard Lot' : assetType === 'gold' ? 'Lot' : 'Unit'}
                        </span>
                      </div>
                      
                      {assetType === 'crypto_stock' && (
                        <p className="text-[10px] text-indigo-400">
                          Setara dengan <strong className="font-mono">{results.lots.toFixed(2)} Lot</strong> (Bursa Efek Indonesia / 100 Lembar)
                        </p>
                      )}
                      {assetType === 'gold' && (
                        <p className="text-[10px] text-indigo-400">
                          Setara dengan <strong className="font-mono">{results.units.toFixed(1)} Ounces (Oz)</strong> logam mulia
                        </p>
                      )}
                      {assetType === 'forex' && (
                        <p className="text-[10px] text-indigo-400">
                          Setara dengan <strong className="font-mono">{results.units.toLocaleString(undefined, { maximumFractionDigits: 0 })} Unit</strong> base currency
                        </p>
                      )}
                    </div>

                    <div className="text-right z-10 shrink-0">
                      <span className="text-[9px] text-slate-400 block uppercase font-bold tracking-wider mb-1">Batas Rugi</span>
                      <span className="text-rose-400 font-extrabold font-mono text-sm bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-xl">
                        -{formatCurrency(riskAmount, currency)}
                      </span>
                    </div>
                  </div>

                  {/* SUB CALCULATIONS GRID */}
                  <div className="grid grid-cols-2 gap-3 text-xs font-sans">
                    <div className="bg-slate-900/70 rounded-xl p-3 border border-slate-800/60 flex flex-col justify-between">
                      <span className="text-[9.5px] text-slate-500 font-bold uppercase tracking-wider block mb-1">Nilai Kontrak Total</span>
                      <span className="font-mono font-bold text-slate-200">
                        {results.totalPositionValue > 0 ? formatCurrency(results.totalPositionValue, currency) : 'N/A'}
                      </span>
                      <span className="text-[9px] text-slate-500 mt-1">Estimasi volume transaksi pasar</span>
                    </div>

                    <div className="bg-slate-900/70 rounded-xl p-3 border border-slate-800/60 flex flex-col justify-between">
                      <span className="text-[9.5px] text-slate-500 font-bold uppercase tracking-wider block mb-1 flex items-center gap-1">
                        Margin Dibutuhkan 
                        <span className="px-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-md text-[8px] font-mono">1:{leverage}</span>
                      </span>
                      <span className="font-mono font-bold text-amber-400">
                        {results.totalPositionValue > 0 ? formatCurrency(results.marginRequired, currency) : 'N/A'}
                      </span>
                      <span className="text-[9px] text-slate-500 mt-1">Uang jaminan minimum yang ditahan</span>
                    </div>
                  </div>

                  {/* Distance info */}
                  {assetType !== 'forex' && results.stopLossPercent > 0 && (
                    <div className="p-3 bg-indigo-500/5 rounded-xl border border-indigo-500/10 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Jarak harga ke Stop Loss:</span>
                      <span className="font-mono font-bold text-slate-200">
                        {results.stopLossDistancePrice.toLocaleString(undefined, { maximumFractionDigits: 4 })} ({results.stopLossPercent.toFixed(2)}%)
                      </span>
                    </div>
                  )}

                  <div className="flex items-start gap-2 text-[10px] text-slate-500 pt-1 leading-relaxed">
                    <ShieldAlert size={12} className="text-indigo-400 shrink-0 mt-0.5" />
                    <span>Rekomendasi ini dihitung secara matematis. Pastikan parameter harga masuk, stop loss, dan margin leverage broker Anda sesuai sebelum melakukan order eksekusi pasar.</span>
                  </div>

                </div>
              ) : (
                <div className="py-4 text-center text-slate-500 text-xs">
                  <Calculator size={20} className="mx-auto text-slate-600 mb-2" />
                  <p className="font-semibold">Menunggu Parameter Input Lengkap</p>
                  <p className="text-[10px] text-slate-600 mt-1 max-w-xs mx-auto">
                    {assetType === 'forex' 
                      ? 'Harap tentukan jarak stop loss dalam Pip untuk menampilkan kalkulasi lot.' 
                      : 'Harap lengkapi harga masuk dan harga stop loss di atas dengan benar.'}
                  </p>
                </div>
              )}

            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
