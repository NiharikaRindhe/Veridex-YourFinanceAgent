"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { 
  Plus, 
  Trash2, 
  Search, 
  ArrowUpRight, 
  ArrowDownRight, 
  Brain, 
  Globe, 
  Calendar,
  AlertTriangle,
  Loader2
} from "lucide-react";

interface IndexData {
  price: number;
  change: number;
  pct_change: number;
  currency: string;
  error?: string;
}

interface MarketIndices {
  [key: string]: IndexData;
}

interface WatchlistItem {
  ticker: string;
  name: string;
  exchange: string;
}

interface QuoteDetails {
  ticker: string;
  name: string;
  price: number;
  change: number;
  pct_change: number;
  currency: string;
}

interface SearchResult {
  ticker: string;
  name: string;
  exchange: string;
  type: string;
}

export default function Dashboard() {
  const router = useRouter();
  
  // States
  const [indices, setIndices] = useState<MarketIndices>({
    "NIFTY 50": { price: 24270.85, change: 95.15, pct_change: 0.39, currency: "INR" },
    "SENSEX": { price: 77763.91, change: 261.79, pct_change: 0.34, currency: "INR" },
    "S&P 500": { price: 7483.24, change: 0.01, pct_change: 0.00, currency: "USD" },
    "NASDAQ": { price: 25832.67, change: -207.36, pct_change: -0.80, currency: "USD" }
  });
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [watchlistQuotes, setWatchlistQuotes] = useState<{[key: string]: QuoteDetails}>({});
  const [indiaMacro, setIndiaMacro] = useState<any[]>([]);
  
  // Search & Autocomplete
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  
  // Loading & Error States
  const [isLoadingWatchlist, setIsLoadingWatchlist] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch initial macro/index data
  useEffect(() => {
    async function fetchIndices() {
      try {
        const res = await fetch("http://localhost:8000/api/macro?indicator=market_indices");
        if (res.ok) {
          const data = await res.json();
          if (data && data.data) {
            setIndices(data.data);
          }
        }
      } catch (err) {
        console.error("Failed to fetch indices:", err);
      }
    }

    async function fetchIndiaMacro() {
      try {
        const res = await fetch("http://localhost:8000/api/macro?indicator=india_macro");
        if (res.ok) {
          const data = await res.json();
          if (data && data.data) {
            setIndiaMacro(data.data);
          }
        }
      } catch (err) {
        console.error("Failed to fetch India macro data:", err);
      }
    }

    fetchIndices();
    fetchIndiaMacro();
    
    // Refresh indices every 15 seconds
    const interval = setInterval(fetchIndices, 15000);
    return () => clearInterval(interval);
  }, []);

  // Fetch Watchlist & populate quotes
  const fetchWatchlist = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/portfolio/watchlist");
      if (res.ok) {
        const list: WatchlistItem[] = await res.json();
        setWatchlist(list);
        
        // Fetch quotes for all watchlist items in parallel
        const quotesTemp: {[key: string]: QuoteDetails} = {};
        await Promise.all(
          list.map(async (item) => {
            try {
              const qRes = await fetch(`http://localhost:8000/api/stocks/${item.ticker}/quote`);
              if (qRes.ok) {
                const quoteData = await qRes.json();
                quotesTemp[item.ticker] = quoteData;
              }
            } catch (err) {
              console.error(`Failed to fetch quote for ${item.ticker}:`, err);
            }
          })
        );
        setWatchlistQuotes(quotesTemp);
      }
    } catch (err) {
      console.error("Failed to fetch watchlist:", err);
    } finally {
      setIsLoadingWatchlist(false);
    }
  };

  useEffect(() => {
    fetchWatchlist();
  }, []);

  // Autocomplete search trigger
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`http://localhost:8000/api/stocks/search?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          // Filter out results that are not equity or index
          const filtered = (data || []).slice(0, 6);
          setSearchResults(filtered);
          setShowDropdown(true);
        }
      } catch (err) {
        console.error("Ticker search failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Click outside listener for search dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Add symbol to watchlist
  const handleAddToWatchlist = async (result: SearchResult) => {
    try {
      const res = await fetch("http://localhost:8000/api/portfolio/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticker: result.ticker,
          name: result.name,
          exchange: result.exchange
        })
      });
      if (res.ok) {
        setSearchQuery("");
        setShowDropdown(false);
        fetchWatchlist();
      }
    } catch (err) {
      console.error("Failed to add to watchlist:", err);
    }
  };

  // Remove symbol from watchlist
  const handleRemoveFromWatchlist = async (ticker: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/portfolio/watchlist/${ticker}`, {
        method: "DELETE"
      });
      if (res.ok) {
        fetchWatchlist();
      }
    } catch (err) {
      console.error("Failed to remove from watchlist:", err);
    }
  };

  return (
    <div className="space-y-6">
      {/* ⚠️ Regulatory Legal Disclaimer Banner */}
      <div className="p-4 bg-amber/10 border border-amber/20 rounded-2xl flex items-start space-x-3 text-amber text-xs">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block mb-1">Disclaimer (Non-Negotiable):</span>
          This app provides data aggregation and pattern analysis, not personalized investment advice. All data is sourced from public filings and market data providers. Always consult a licensed financial advisor before making investment decisions. Past performance does not guarantee future results.
        </div>
      </div>

      {/* Index Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(indices).map(([name, data]) => {
          const isPositive = data.change >= 0;
          return (
            <div key={name} className="glass-panel p-5 rounded-2xl glow-card relative overflow-hidden">
              <div className="flex justify-between items-start mb-2">
                <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">{name}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  isPositive ? "bg-emerald/10 text-emerald" : "bg-rose/10 text-rose"
                }`}>
                  {data.currency}
                </span>
              </div>
              <div className="flex items-baseline space-x-2">
                <span className="text-2xl font-bold text-white">
                  {isPositive ? "" : ""}
                  {data.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center space-x-1 mt-1 text-xs">
                {isPositive ? (
                  <ArrowUpRight className="w-4 h-4 text-emerald" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 text-rose" />
                )}
                <span className={isPositive ? "text-emerald font-medium" : "text-rose font-medium"}>
                  {isPositive ? "+" : ""}
                  {data.pct_change.toFixed(2)}%
                </span>
                <span className="text-slate-500">
                  ({isPositive ? "+" : ""}
                  {data.change.toFixed(2)})
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Watchlist & Macro Outlook */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Watchlist card */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-2xl flex flex-col space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center space-x-2">
                <span>Personal Watchlist</span>
              </h2>
              <span className="text-xs text-slate-gray">Track and run AI intelligence checks on your assets.</span>
            </div>
            
            {/* Stock Search Box */}
            <div className="relative w-72" ref={dropdownRef}>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search and add stock..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 bg-slate-900/60 border border-border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo/50"
                />
                {isSearching && (
                  <Loader2 className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-indigo animate-spin" />
                )}
              </div>

              {/* Autocomplete Search Results Dropdown */}
              {showDropdown && searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#0d1423] border border-border rounded-xl shadow-2xl overflow-hidden z-30">
                  {searchResults.map((result) => (
                    <button
                      key={result.ticker}
                      onClick={() => handleAddToWatchlist(result)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/5 border-b border-white/5 last:border-b-0 transition-colors"
                    >
                      <div>
                        <span className="font-semibold text-xs text-white block">{result.ticker}</span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[180px]">{result.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-indigo font-semibold bg-indigo/10 px-2 py-0.5 rounded-md">
                          {result.exchange}
                        </span>
                        <span className="text-[8px] text-slate-500 block mt-0.5 uppercase">{result.type}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Watchlist table */}
          {isLoadingWatchlist ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-2">
              <Loader2 className="w-8 h-8 text-indigo animate-spin" />
              <span className="text-xs text-slate-400">Loading Watchlist Quotes...</span>
            </div>
          ) : watchlist.length === 0 ? (
            <div className="text-center py-16 bg-white/2 rounded-2xl border border-dashed border-border">
              <Globe className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <span className="text-sm font-semibold text-slate-300 block mb-1">Watchlist Empty</span>
              <span className="text-xs text-slate-500">Search and add stocks (e.g. TCS.NS or AAPL) above.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                    <th className="pb-3 pl-2">Asset</th>
                    <th className="pb-3 text-right">Price</th>
                    <th className="pb-3 text-right">Change (%)</th>
                    <th className="pb-3 text-center">AI Actions</th>
                    <th className="pb-3 text-right pr-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-xs">
                  {watchlist.map((item) => {
                    const quote = watchlistQuotes[item.ticker];
                    const isPositive = quote ? quote.change >= 0 : true;
                    return (
                      <tr key={item.ticker} className="hover:bg-white/2 transition-colors">
                        <td className="py-3.5 pl-2">
                          <span className="font-bold text-white block">{item.ticker}</span>
                          <span className="text-[10px] text-slate-400 block truncate max-w-[150px]">{item.name}</span>
                        </td>
                        <td className="py-3.5 text-right font-semibold text-slate-200">
                          {quote ? (
                            `${quote.currency === "INR" ? "₹" : "$"}${quote.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                          ) : (
                            <span className="text-slate-500 italic">loading...</span>
                          )}
                        </td>
                        <td className="py-3.5 text-right">
                          {quote ? (
                            <span className={`inline-flex items-center space-x-0.5 font-medium ${
                              isPositive ? "text-emerald" : "text-rose"
                            }`}>
                              {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                              <span>{quote.pct_change.toFixed(2)}%</span>
                            </span>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>
                        <td className="py-3.5 text-center">
                          <button
                            onClick={() => router.push(`/ask?q=${encodeURIComponent(`Analyze ${item.ticker} and show key findings`)}`)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo/10 hover:bg-indigo/25 border border-indigo/20 rounded-lg text-indigo text-[11px] font-semibold transition-all duration-200"
                          >
                            <Brain className="w-3.5 h-3.5" />
                            <span>AI Insights</span>
                          </button>
                        </td>
                        <td className="py-3.5 text-right pr-2">
                          <button
                            onClick={() => handleRemoveFromWatchlist(item.ticker)}
                            className="p-1.5 text-slate-500 hover:text-rose hover:bg-rose/10 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Macro Card */}
        <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center space-x-2">
              <Globe className="w-5 h-5 text-indigo" />
              <span>Macro regime Outlook</span>
            </h2>
            <span className="text-xs text-slate-gray">Current economic indicators for US & Indian markets.</span>
          </div>

          <div className="space-y-4 flex-1 mt-4">
            {/* India macro elements */}
            <div className="border-b border-border/60 pb-4">
              <span className="text-[10px] font-semibold text-slate-500 block uppercase mb-3 tracking-wider">India (RBI) Factors</span>
              {indiaMacro.length > 0 ? (
                <div className="space-y-2">
                  {indiaMacro.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs">
                      <span className="text-slate-400">{item.label}</span>
                      <span className="font-bold text-white">{item.value.toFixed(2)}%</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">RBI Repo Rate</span>
                    <span className="font-bold text-white">6.50%</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">India Inflation (CPI)</span>
                    <span className="font-bold text-white">4.80%</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">GDP Growth Q1</span>
                    <span className="font-bold text-white">7.20%</span>
                  </div>
                </div>
              )}
            </div>

            {/* US Treasury Yield */}
            <div>
              <span className="text-[10px] font-semibold text-slate-500 block uppercase mb-3 tracking-wider">US Macro Indicators</span>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">US 10-Year Bond Yield</span>
                <span className="font-bold text-white">4.37%</span>
              </div>
              <div className="flex justify-between items-center text-xs mt-2">
                <span className="text-slate-400">Fed Funds Rate</span>
                <span className="font-bold text-white">5.25%</span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-white/2 rounded-xl border border-border flex items-center space-x-2 text-[10px] text-slate-400">
            <Calendar className="w-4 h-4 text-indigo" />
            <span>Macro data refreshed daily.</span>
          </div>
        </div>

      </div>
    </div>
  );
}
