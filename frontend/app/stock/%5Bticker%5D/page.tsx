"use client";

import React, { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  FileText, 
  ExternalLink,
  Loader2,
  Sliders,
  DollarSign
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

interface ParamsPromise {
  ticker: string;
}

export default function StockDetail({ params }: { params: Promise<ParamsPromise> }) {
  const resolvedParams = use(params);
  const ticker = decodeURIComponent(resolvedParams.ticker);
  const router = useRouter();

  // Core Data States
  const [quote, setQuote] = useState<any>(null);
  const [info, setInfo] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [technicals, setTechnicals] = useState<any>(null);
  const [filings, setFilings] = useState<any[]>([]);

  // Loading States
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Chart Config Toggle Overlays
  const [showSMA20, setShowSMA20] = useState(false);
  const [showSMA50, setShowSMA50] = useState(false);
  const [showBollinger, setShowBollinger] = useState(false);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setErrorMsg(null);
      
      try {
        // Fetch quote first to verify symbol exists
        const qRes = await fetch(`http://localhost:8000/api/stocks/${ticker}/quote`);
        if (!qRes.ok) throw new Error(`Stock symbol ${ticker} not found`);
        const quoteData = await qRes.json();
        setQuote(quoteData);

        // Fetch company profile info
        try {
          const iRes = await fetch(`http://localhost:8000/api/stocks/${ticker}/info`);
          if (iRes.ok) setInfo(await iRes.json());
        } catch (e) { console.error("Info fetch failed:", e); }

        // Fetch technical indicators history
        try {
          const tRes = await fetch(`http://localhost:8000/api/stocks/${ticker}/technicals?period=6mo`);
          if (tRes.ok) {
            const techData = await tRes.json();
            setTechnicals(techData.latest);
            // We use the technical indicator history as our chart history because it contains dates, prices, SMAs and Bollinger Bands pre-calculated!
            setHistory(techData.history || []);
          } else {
            // Fallback to standard history if technicals endpoint fails
            const hRes = await fetch(`http://localhost:8000/api/stocks/${ticker}/history?period=6mo`);
            if (hRes.ok) setHistory(await hRes.json());
          }
        } catch (e) { console.error("Technicals fetch failed:", e); }

        // Fetch filings announcements
        try {
          const fRes = await fetch(`http://localhost:8000/api/stocks/${ticker}/filings?limit=6`);
          if (fRes.ok) setFilings(await fRes.json());
        } catch (e) { console.error("Filings fetch failed:", e); }

      } catch (err: any) {
        setErrorMsg(err.message || "Failed to load stock detail data");
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [ticker]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3">
        <Loader2 className="w-10 h-10 text-indigo animate-spin" />
        <span className="text-sm text-slate-400">Fetching live market quotes & technical indicators for {ticker}...</span>
      </div>
    );
  }

  if (errorMsg || !quote) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="inline-flex p-3 bg-rose/10 border border-rose/20 rounded-full text-rose">
          <Sliders className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-white">Failed to Load Details</h3>
        <p className="text-xs text-slate-gray">{errorMsg || "Stock ticker not found."}</p>
        <button
          onClick={() => router.push("/")}
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-indigo text-white text-xs font-semibold rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>
      </div>
    );
  }

  const isPositive = quote.change >= 0;
  const currencySymbol = quote.currency === "INR" ? "₹" : "$";
  
  // Calculate RSI text status
  const getRSIStatus = (rsiVal: number | null) => {
    if (rsiVal === null) return "N/A";
    if (rsiVal >= 70) return "Overbought (Sell Signal)";
    if (rsiVal <= 30) return "Oversold (Buy Signal)";
    return "Neutral";
  };

  return (
    <div className="space-y-6">
      {/* Back button and title header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <button
          onClick={() => router.push("/")}
          className="inline-flex items-center space-x-1 text-slate-400 hover:text-white text-xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => router.push(`/ask?q=${encodeURIComponent(`Show me a comprehensive analysis of ${ticker}`)}`)}
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-indigo/15 hover:bg-indigo/25 border border-indigo/25 text-indigo text-xs font-bold rounded-xl transition-all"
        >
          <Sliders className="w-4 h-4" />
          <span>Run AI Agent Audit</span>
        </button>
      </div>

      {/* Stock Quote Info Header */}
      <div className="glass-panel p-6 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-2xl font-black text-white">{ticker}</h2>
            <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 border border-border text-slate-400 font-semibold uppercase">
              {info?.sector || "Equity"}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-slate-400 mt-1">{quote.name}</h3>
        </div>

        <div className="text-left md:text-right">
          <div className="text-3xl font-black text-white">
            {currencySymbol}{quote.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="flex items-center md:justify-end space-x-1 text-xs mt-1">
            {isPositive ? (
              <TrendingUp className="w-4 h-4 text-emerald" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose" />
            )}
            <span className={isPositive ? "text-emerald font-bold" : "text-rose font-bold"}>
              {isPositive ? "+" : ""}{quote.pct_change.toFixed(2)}%
            </span>
            <span className="text-slate-500">
              ({isPositive ? "+" : ""}{quote.change.toFixed(2)})
            </span>
          </div>
        </div>
      </div>

      {/* Grid: Chart and Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive Price Chart with overlay checkboxes */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl flex flex-col space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">6-Month Price History</h3>
              <span className="text-[10px] text-slate-gray">Overlay technical moving averages and Bollinger Bands.</span>
            </div>
            
            {/* Overlay Options */}
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center space-x-2 text-[10px] text-slate-400 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSMA20}
                  onChange={() => setShowSMA20(!showSMA20)}
                  className="accent-indigo"
                />
                <span>SMA 20</span>
              </label>
              <label className="flex items-center space-x-2 text-[10px] text-slate-400 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSMA50}
                  onChange={() => setShowSMA50(!showSMA50)}
                  className="accent-indigo"
                />
                <span>SMA 50</span>
              </label>
              <label className="flex items-center space-x-2 text-[10px] text-slate-400 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showBollinger}
                  onChange={() => setShowBollinger(!showBollinger)}
                  className="accent-indigo"
                />
                <span>Bollinger Bands</span>
              </label>
            </div>
          </div>

          {/* Chart Canvas */}
          <div className="w-full h-72 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis 
                  dataKey="date" 
                  stroke="#475569" 
                  fontSize={9} 
                  tickLine={false}
                  tickFormatter={(str) => {
                    try {
                      return str.split(" ")[0].slice(5); // Show MM-DD
                    } catch { return str; }
                  }}
                />
                <YAxis 
                  stroke="#475569" 
                  fontSize={9} 
                  tickLine={false} 
                  domain={["auto", "auto"]}
                  tickFormatter={(val) => `${currencySymbol}${val}`}
                />
                <Tooltip 
                  contentStyle={{ background: "#0d1423", borderColor: "rgba(255,255,255,0.08)", borderRadius: "8px" }}
                  labelStyle={{ color: "#94a3b8", fontSize: "10px", fontFamily: "monospace" }}
                  itemStyle={{ color: "#fff", fontSize: "11px" }}
                  formatter={(value: any, name: any) => {
                    const labelMap: {[key: string]: string} = {
                      close: "Close Price",
                      sma20: "SMA (20)",
                      sma50: "SMA (50)",
                      bb_upper: "Bollinger Upper",
                      bb_middle: "Bollinger Middle",
                      bb_lower: "Bollinger Lower"
                    };
                    return [`${currencySymbol}${parseFloat(value).toFixed(2)}`, labelMap[name] || name];
                  }}
                />
                {/* Core close price line */}
                <Area 
                  type="monotone" 
                  dataKey="close" 
                  stroke="#6366F1" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorPrice)" 
                />
                {/* SMA lines */}
                {showSMA20 && (
                  <Area type="monotone" dataKey="sma20" stroke="#10B981" strokeWidth={1.5} fill="none" dot={false} />
                )}
                {showSMA50 && (
                  <Area type="monotone" dataKey="sma50" stroke="#F59E0B" strokeWidth={1.5} fill="none" dot={false} />
                )}
                {/* Bollinger Bands */}
                {showBollinger && (
                  <>
                    <Area type="monotone" dataKey="bb_upper" stroke="#F43F5E" strokeDasharray="3 3" strokeWidth={1} fill="none" dot={false} />
                    <Area type="monotone" dataKey="bb_middle" stroke="#475569" strokeDasharray="3 3" strokeWidth={1} fill="none" dot={false} />
                    <Area type="monotone" dataKey="bb_lower" stroke="#F43F5E" strokeDasharray="3 3" strokeWidth={1} fill="none" dot={false} />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Column: Key Financial Valuation Metrics & Technical Status */}
        <div className="space-y-6">
          {/* Key Metrics */}
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Valuation Metrics</h3>
            
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block mb-0.5">Market Cap</span>
                <span className="font-bold text-white">
                  {info?.market_cap ? (
                    `${currencySymbol}${(info.market_cap / 1e9).toFixed(2)}B`
                  ) : "N/A"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block mb-0.5">Trailing P/E</span>
                <span className="font-bold text-white">{info?.pe_ratio ? info.pe_ratio.toFixed(2) : "N/A"}</span>
              </div>
              <div>
                <span className="text-slate-500 block mb-0.5">Dividend Yield</span>
                <span className="font-bold text-white">
                  {info?.dividend_yield ? `${(info.dividend_yield * 100).toFixed(2)}%` : "0.00%"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block mb-0.5">Beta (5Y Monthly)</span>
                <span className="font-bold text-white">{info?.beta ? info.beta.toFixed(2) : "N/A"}</span>
              </div>
              <div className="col-span-2 border-t border-border/60 pt-3">
                <span className="text-slate-500 block mb-1">52-Week Price Range</span>
                <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                  <span>Low: {currencySymbol}{info?.fifty_two_week_low?.toLocaleString() || "-"}</span>
                  <span>High: {currencySymbol}{info?.fifty_two_week_high?.toLocaleString() || "-"}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Technical analysis status */}
          {technicals && (
            <div className="glass-panel p-6 rounded-2xl space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                <Activity className="w-4 h-4 text-indigo" />
                <span>Technical Indicators</span>
              </h3>
              
              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">RSI (14-Day)</span>
                  <div className="text-right">
                    <span className="font-bold text-white block">{technicals.rsi ? technicals.rsi.toFixed(2) : "N/A"}</span>
                    <span className={`text-[10px] block font-semibold ${
                      technicals.rsi >= 70 ? "text-rose" :
                      technicals.rsi <= 30 ? "text-emerald" : "text-indigo"
                    }`}>
                      {getRSIStatus(technicals.rsi)}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center border-t border-border/60 pt-2">
                  <span className="text-slate-400">MACD Histogram</span>
                  <div className="text-right">
                    <span className="font-bold text-white block">{technicals.macd_hist ? technicals.macd_hist.toFixed(4) : "N/A"}</span>
                    <span className={`text-[10px] block font-semibold ${
                      technicals.macd_hist >= 0 ? "text-emerald" : "text-rose"
                    }`}>
                      {technicals.macd_hist >= 0 ? "Bullish Crossover" : "Bearish Momentum"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Corporate Filings / Announcements Timeline */}
      <div className="glass-panel p-6 rounded-2xl">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-2">
          <FileText className="w-4.5 h-4.5 text-indigo" />
          <span>Filings & Corporate announcements</span>
        </h3>

        {filings.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-xs italic">
            No recent regulatory filings or corporate action records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-[9px] uppercase font-semibold text-slate-500 tracking-wider">
                  <th className="pb-3">Form/Type</th>
                  <th className="pb-3">Filing Date</th>
                  <th className="pb-3">Title</th>
                  <th className="pb-3 text-right">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filings.map((filing, index) => (
                  <tr key={index} className="hover:bg-white/2 transition-colors">
                    <td className="py-3 font-semibold text-white">
                      <span className="px-2 py-0.5 rounded-md bg-indigo/15 text-indigo font-bold text-[10px] uppercase">
                        {filing.form}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400">{filing.date || "Recent"}</td>
                    <td className="py-3 text-slate-300 max-w-sm truncate">{filing.title}</td>
                    <td className="py-3 text-right">
                      {filing.url ? (
                        <a
                          href={filing.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center space-x-1 text-indigo hover:text-indigo-400 font-semibold"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-500 italic">none</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Company Profile Description */}
      {info?.description && (
        <div className="glass-panel p-6 rounded-2xl space-y-2">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Business Summary</h3>
          <p className="text-xs text-slate-300 leading-relaxed font-light">{info.description}</p>
        </div>
      )}

    </div>
  );
}
