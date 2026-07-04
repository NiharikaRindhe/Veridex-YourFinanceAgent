"use client";

import React, { useEffect, useState, useRef } from "react";
import { 
  Plus, 
  Trash2, 
  Briefcase, 
  TrendingUp, 
  TrendingDown, 
  PieChart as PieIcon, 
  ShieldAlert, 
  Search,
  DollarSign,
  Loader2,
  CheckCircle2
} from "lucide-react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";

interface Holding {
  ticker: string;
  name: string;
  shares: number;
  cost_basis: number;
  current_price: number;
  currency: string;
  cost_basis_total_usd: number;
  cost_basis_total_inr: number;
  current_value_usd: number;
  current_value_inr: number;
  gain_usd: number;
  gain_inr: number;
  gain_pct: number;
}

interface PortfolioSummary {
  total_value_usd: number;
  total_value_inr: number;
  total_cost_usd: number;
  total_cost_inr: number;
  total_gain_usd: number;
  total_gain_inr: number;
  total_gain_pct: number;
}

interface SearchResult {
  ticker: string;
  name: string;
  exchange: string;
  type: string;
}

const COLORS = ["#6366F1", "#10B981", "#F59E0B", "#F43F5E", "#EC4899", "#8B5CF6", "#06B6D4"];

export default function PortfolioTracker() {
  // States
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [summary, setSummary] = useState<PortfolioSummary>({
    total_value_usd: 0,
    total_value_inr: 0,
    total_cost_usd: 0,
    total_cost_inr: 0,
    total_gain_usd: 0,
    total_gain_inr: 0,
    total_gain_pct: 0
  });
  const [displayCurrency, setDisplayCurrency] = useState<"USD" | "INR">("INR");
  const [exchangeRate, setExchangeRate] = useState<number>(83.50);
  const [isLoading, setIsLoading] = useState(true);

  // Form States
  const [showAddForm, setShowAddForm] = useState(false);
  const [formTicker, setFormTicker] = useState("");
  const [formShares, setFormShares] = useState("");
  const [formCost, setFormCost] = useState("");
  const [formCurrency, setFormCurrency] = useState<"USD" | "INR">("INR");
  
  // Autocomplete Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch holdings
  const fetchPortfolio = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/portfolio");
      if (res.ok) {
        const data = await res.json();
        setHoldings(data.holdings || []);
        if (data.summary) {
          setSummary(data.summary);
        }
        if (data.exchange_rate) {
          setExchangeRate(data.exchange_rate);
        }
      }
    } catch (err) {
      console.error("Failed to load portfolio:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPortfolio();
  }, []);

  // Autocomplete search trigger for adding transaction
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
          setSearchResults((data || []).slice(0, 5));
          setShowDropdown(true);
        }
      } catch (err) {
        console.error("Ticker lookup failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Click outside listener for dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Select symbol from autocomplete
  const handleSelectSymbol = (result: SearchResult) => {
    setFormTicker(result.ticker);
    setSearchQuery(result.ticker);
    // Auto-detect currency based on exchange
    if (result.exchange === "NSI" || result.exchange === "BSE" || result.ticker.endsWith(".NS") || result.ticker.endsWith(".BO")) {
      setFormCurrency("INR");
    } else {
      setFormCurrency("USD");
    }
    setShowDropdown(false);
  };

  // Add holding
  const handleAddHolding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTicker || !formShares || !formCost) return;

    try {
      const res = await fetch("http://localhost:8000/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticker: formTicker.trim().toUpperCase(),
          shares: parseFloat(formShares),
          cost_basis: parseFloat(formCost),
          currency: formCurrency
        })
      });

      if (res.ok) {
        // Reset Form
        setFormTicker("");
        setFormShares("");
        setFormCost("");
        setSearchQuery("");
        setShowAddForm(false);
        fetchPortfolio();
      }
    } catch (err) {
      console.error("Failed to record transaction:", err);
    }
  };

  // Delete holding
  const handleDeleteHolding = async (ticker: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/portfolio/${ticker}`, {
        method: "DELETE"
      });
      if (res.ok) {
        fetchPortfolio();
      }
    } catch (err) {
      console.error("Failed to delete holding:", err);
    }
  };

  // Calculate weights for Donut Chart
  const chartData = holdings.map((h) => {
    const val = displayCurrency === "INR" ? h.current_value_inr : h.current_value_usd;
    return {
      name: h.ticker,
      value: val
    };
  });

  const currencySymbol = displayCurrency === "INR" ? "₹" : "$";
  const totalValue = displayCurrency === "INR" ? summary.total_value_inr : summary.total_value_usd;
  const totalCost = displayCurrency === "INR" ? summary.total_cost_inr : summary.total_cost_usd;
  const totalGain = displayCurrency === "INR" ? summary.total_gain_inr : summary.total_gain_usd;
  const isPositive = totalGain >= 0;

  // Calculate concentration warnings (Risk analysis)
  const concentrationWarnings = holdings.filter((h) => {
    const val = displayCurrency === "INR" ? h.current_value_inr : h.current_value_usd;
    const weight = totalValue > 0 ? (val / totalValue) * 100 : 0;
    return weight > 40; // Warning if single stock exceeds 40% of portfolio
  });

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Briefcase className="w-6 h-6 text-indigo" />
            <span>Local Asset Portfolio</span>
          </h2>
          <p className="text-xs text-slate-gray">Record transactions manually to review allocation weightings and risk analytics.</p>
        </div>

        {/* Currency & Add Buttons */}
        <div className="flex items-center space-x-3">
          {/* Currency Toggle */}
          <div className="flex bg-slate-900/60 p-1 border border-border rounded-xl">
            <button
              onClick={() => setDisplayCurrency("INR")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                displayCurrency === "INR" 
                  ? "bg-indigo text-white shadow-md shadow-indigo/5" 
                  : "text-slate-400 hover:text-white"
              }`}
            >
              INR (₹)
            </button>
            <button
              onClick={() => setDisplayCurrency("USD")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                displayCurrency === "USD" 
                  ? "bg-indigo text-white shadow-md shadow-indigo/5" 
                  : "text-slate-400 hover:text-white"
              }`}
            >
              USD ($)
            </button>
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo hover:bg-indigo/90 border border-indigo/25 text-white text-xs font-semibold rounded-xl transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Manual Add Form (Expandable Panel) */}
      {showAddForm && (
        <div className="glass-panel p-6 rounded-2xl glow-card relative">
          <h3 className="text-sm font-bold text-white mb-4">Record New Stock Transaction</h3>
          
          <form onSubmit={handleAddHolding} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            {/* Search Input Autocomplete */}
            <div className="relative" ref={dropdownRef}>
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">Search Stock</label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="e.g. TCS or Apple"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-slate-900/60 border border-border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo/50"
                />
                {isSearching && (
                  <Loader2 className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-indigo animate-spin" />
                )}
              </div>
              
              {/* Autocomplete dropdown list */}
              {showDropdown && searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-[#0d1423] border border-border rounded-xl shadow-2xl overflow-hidden z-30">
                  {searchResults.map((result) => (
                    <button
                      key={result.ticker}
                      type="button"
                      onClick={() => handleSelectSymbol(result)}
                      className="w-full px-4 py-2 flex items-center justify-between text-left hover:bg-white/5 border-b border-white/5 last:border-b-0 transition-colors"
                    >
                      <div>
                        <span className="font-semibold text-xs text-white block">{result.ticker}</span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[120px]">{result.name}</span>
                      </div>
                      <span className="text-[9px] text-indigo bg-indigo/10 px-2 py-0.5 rounded-md font-semibold">
                        {result.exchange}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Shares input */}
            <div>
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">Number of Shares</label>
              <input
                type="number"
                step="any"
                placeholder="e.g. 10"
                value={formShares}
                onChange={(e) => setFormShares(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-slate-900/60 border border-border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo/50"
              />
            </div>

            {/* Cost Basis input */}
            <div>
              <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">Average Buy Price</label>
              <input
                type="number"
                step="any"
                placeholder={`Buy price per share (${formCurrency === "INR" ? "₹" : "$"})`}
                value={formCost}
                onChange={(e) => setFormCost(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-slate-900/60 border border-border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo/50"
              />
            </div>

            {/* Currency toggle and Submit */}
            <div className="flex gap-2 items-center">
              <div className="w-1/2">
                <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">Currency</label>
                <select
                  value={formCurrency}
                  onChange={(e) => setFormCurrency(e.target.value as "USD" | "INR")}
                  className="w-full px-4 py-2.5 bg-slate-900/60 border border-border rounded-xl text-xs text-white focus:outline-none focus:border-indigo/50"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              
              <button
                type="submit"
                className="w-1/2 py-2.5 bg-emerald hover:bg-emerald/90 text-white rounded-xl text-xs font-semibold transition-all mt-6"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Portfolio overview blocks */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-2">
          <Loader2 className="w-8 h-8 text-indigo animate-spin" />
          <span className="text-xs text-slate-400">Loading Portfolio Holdings...</span>
        </div>
      ) : holdings.length === 0 ? (
        <div className="text-center py-20 glass-panel rounded-2xl border border-dashed border-border/80">
          <Briefcase className="w-10 h-10 text-slate-500 mx-auto mb-2" />
          <h3 className="text-md font-bold text-slate-300 mb-1">No Holdings Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">Click "Add Transaction" above to record your purchases manually and review asset allocations.</p>
        </div>
      ) : (
        <>
          {/* Summary Grid & Pie Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Detailed summary stats card */}
            <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between space-y-6 lg:col-span-1">
              <div>
                <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-2">Current Value</span>
                <h3 className="text-3xl font-extrabold text-white">
                  {currencySymbol}{totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-border/60 pt-4">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Total Cost</span>
                  <span className="text-sm font-bold text-slate-200">
                    {currencySymbol}{totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Total Return</span>
                  <div className="flex items-center space-x-1 font-bold text-sm">
                    {isPositive ? (
                      <TrendingUp className="w-4 h-4 text-emerald" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-rose" />
                    )}
                    <span className={isPositive ? "text-emerald" : "text-rose"}>
                      {isPositive ? "+" : ""}
                      {summary.total_gain_pct.toFixed(2)}%
                    </span>
                  </div>
                  <span className={`text-[10px] block mt-0.5 ${isPositive ? "text-emerald/80" : "text-rose/80"}`}>
                    ({isPositive ? "+" : ""}
                    {currencySymbol}{totalGain.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                  </span>
                </div>
              </div>

              {/* Dynamic Risk Concentration warning */}
              <div className="pt-2">
                {concentrationWarnings.length > 0 ? (
                  <div className="p-3 bg-rose/10 border border-rose/20 rounded-xl flex items-start space-x-2 text-[10px] text-rose">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-0.5">High Asset Concentration Risk:</span>
                      {concentrationWarnings.map(c => c.ticker).join(", ")} exceeds 40% of total portfolio value. Consider diversifying.
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-emerald/5 border border-emerald/15 rounded-xl flex items-start space-x-2 text-[10px] text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald" />
                    <div>
                      <span className="font-bold block mb-0.5">Asset Concentration: Balanced</span>
                      No single stock symbol exceeds 40% weighting. Your portfolio is well-diversified.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Recharts allocation Pie Chart card */}
            <div className="glass-panel p-6 rounded-2xl lg:col-span-2 flex flex-col items-center justify-center min-h-[220px]">
              <h3 className="text-xs font-semibold text-slate-400 self-start uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                <PieIcon className="w-4 h-4 text-indigo" />
                <span>Portfolio Weighting</span>
              </h3>
              
              <div className="w-full h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ background: "#0d1423", borderColor: "rgba(255,255,255,0.08)", borderRadius: "8px" }}
                      itemStyle={{ color: "#fff", fontSize: "11px" }}
                      formatter={(value: any) => [`${currencySymbol}${parseFloat(value).toLocaleString(undefined, {minimumFractionDigits: 2})}`, "Valuation"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Legend list */}
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 mt-2">
                {holdings.map((h, idx) => {
                  const val = displayCurrency === "INR" ? h.current_value_inr : h.current_value_usd;
                  const weight = totalValue > 0 ? (val / totalValue) * 100 : 0;
                  return (
                    <div key={h.ticker} className="flex items-center space-x-1.5 text-[10px]">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className="text-slate-400 font-medium">{h.ticker}</span>
                      <span className="text-slate-500 font-mono">({weight.toFixed(1)}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Holdings detail table */}
          <div className="glass-panel p-6 rounded-2xl">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Stock holdings Details</h3>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-[9px] uppercase font-semibold text-slate-500 tracking-wider">
                    <th className="pb-3 pl-2">Asset</th>
                    <th className="pb-3 text-right">Shares</th>
                    <th className="pb-3 text-right">Avg Cost</th>
                    <th className="pb-3 text-right">Live Price</th>
                    <th className="pb-3 text-right">Total Cost</th>
                    <th className="pb-3 text-right">Total Value</th>
                    <th className="pb-3 text-right">Return (%)</th>
                    <th className="pb-3 text-right pr-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-xs">
                  {holdings.map((h) => {
                    const costVal = displayCurrency === "INR" ? h.cost_basis_total_inr : h.cost_basis_total_usd;
                    const curVal = displayCurrency === "INR" ? h.current_value_inr : h.current_value_usd;
                    const profit = displayCurrency === "INR" ? h.gain_inr : h.gain_usd;
                    const isPos = profit >= 0;
                    
                    return (
                      <tr key={h.ticker} className="hover:bg-white/2 transition-colors">
                        <td className="py-4 pl-2">
                          <span className="font-bold text-white block">{h.ticker}</span>
                          <span className="text-[10px] text-slate-400 block truncate max-w-[150px]">{h.name}</span>
                        </td>
                        <td className="py-4 text-right font-mono text-slate-200">
                          {h.shares.toLocaleString()}
                        </td>
                        <td className="py-4 text-right font-mono text-slate-200">
                          {h.currency === "INR" ? "₹" : "$"}{h.cost_basis.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-4 text-right font-mono text-slate-200">
                          {h.currency === "INR" ? "₹" : "$"}{h.current_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-4 text-right font-mono text-slate-300">
                          {currencySymbol}{costVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-4 text-right font-mono text-white font-semibold">
                          {currencySymbol}{curVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-4 text-right">
                          <div className={`flex items-center justify-end space-x-0.5 font-bold font-mono ${
                            isPos ? "text-emerald" : "text-rose"
                          }`}>
                            {isPos ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                            <span>{h.gain_pct.toFixed(2)}%</span>
                          </div>
                          <span className={`text-[9px] font-mono block mt-0.5 ${isPos ? "text-emerald/80" : "text-rose/80"}`}>
                            {isPos ? "+" : ""}{currencySymbol}{profit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </td>
                        <td className="py-4 text-right pr-2">
                          <button
                            onClick={() => handleDeleteHolding(h.ticker)}
                            className="p-1.5 text-slate-500 hover:text-rose hover:bg-rose/10 rounded-lg transition-colors"
                            title="Delete Holding"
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
          </div>
        </>
      )}
    </div>
  );
}
