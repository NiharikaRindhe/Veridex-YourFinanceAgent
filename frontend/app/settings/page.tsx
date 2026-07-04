"use client";

import React, { useEffect, useState } from "react";
import { 
  Settings, 
  Cpu, 
  ShieldCheck, 
  Coins, 
  Download, 
  Save, 
  CheckCircle,
  HelpCircle,
  AlertCircle
} from "lucide-react";

export default function SettingsPage() {
  // Settings States
  const [riskTolerance, setRiskTolerance] = useState<"conservative" | "moderate" | "aggressive">("moderate");
  const [baseCurrency, setBaseCurrency] = useState<"INR" | "USD">("INR");
  const [llmProvider, setLlmProvider] = useState<"gemini" | "openai" | "ollama">("gemini");
  
  // Notice Banner State
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    const savedRisk = localStorage.getItem("risk_tolerance");
    if (savedRisk) setRiskTolerance(savedRisk as any);
    
    const savedCurrency = localStorage.getItem("base_currency");
    if (savedCurrency) setBaseCurrency(savedCurrency as any);

    const savedProvider = localStorage.getItem("llm_provider");
    if (savedProvider) setLlmProvider(savedProvider as any);
  }, []);

  const handleSaveSettings = () => {
    localStorage.setItem("risk_tolerance", riskTolerance);
    localStorage.setItem("base_currency", baseCurrency);
    localStorage.setItem("llm_provider", llmProvider);
    
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
    }, 3000);
  };

  // Export JSON holdings report
  const handleExportData = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/portfolio");
      if (res.ok) {
        const data = await res.json();
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `finsight_portfolio_export_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error("Export failed:", err);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      
      {/* Settings Heading */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center space-x-2">
            <Settings className="w-6 h-6 text-indigo" />
            <span>Application Settings</span>
          </h2>
          <p className="text-xs text-slate-gray">Customize default risk profiles, base currencies, and LLM preferences.</p>
        </div>

        <button
          onClick={handleSaveSettings}
          className="flex items-center space-x-1.5 px-5 py-2.5 bg-indigo hover:bg-indigo/90 text-white text-xs font-semibold rounded-xl transition-all shadow-lg shadow-indigo/10"
        >
          <Save className="w-4 h-4" />
          <span>Save Preferences</span>
        </button>
      </div>

      {/* Save Success Notice Banner */}
      {saveSuccess && (
        <div className="p-3 bg-emerald/10 border border-emerald/20 text-emerald text-xs rounded-xl flex items-center space-x-2 animate-bounce">
          <CheckCircle className="w-4 h-4 text-emerald" />
          <span>Preferences saved successfully to local storage!</span>
        </div>
      )}

      {/* Grid Settings Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* LLM Config Card */}
        <div className="glass-panel p-6 rounded-2xl flex flex-col justify-between space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Cpu className="w-4.5 h-4.5 text-indigo" />
              <span>AI LLM Provider</span>
            </h3>
            <span className="text-[10px] text-slate-gray block">Configure the backend reasoning brain.</span>
          </div>

          <div className="space-y-3 mt-4">
            <label className="flex items-start space-x-3 p-3 bg-white/2 hover:bg-white/5 border border-border rounded-xl cursor-pointer transition-colors">
              <input
                type="radio"
                name="llm_provider"
                value="gemini"
                checked={llmProvider === "gemini"}
                onChange={() => setLlmProvider("gemini")}
                className="mt-1 accent-indigo"
              />
              <div>
                <span className="text-xs font-bold text-white block">Google Gemini (Recommended)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">High-speed, large context, native citation accuracy.</span>
              </div>
            </label>

            <label className="flex items-start space-x-3 p-3 bg-white/2 hover:bg-white/5 border border-border rounded-xl cursor-pointer transition-colors">
              <input
                type="radio"
                name="llm_provider"
                value="openai"
                checked={llmProvider === "openai"}
                onChange={() => setLlmProvider("openai")}
                className="mt-1 accent-indigo"
              />
              <div>
                <span className="text-xs font-bold text-white block">OpenAI (GPT-4o Mini)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Standard cloud reasoning model.</span>
              </div>
            </label>

            <label className="flex items-start space-x-3 p-3 bg-white/2 hover:bg-white/5 border border-border rounded-xl cursor-pointer transition-colors">
              <input
                type="radio"
                name="llm_provider"
                value="ollama"
                checked={llmProvider === "ollama"}
                onChange={() => setLlmProvider("ollama")}
                className="mt-1 accent-indigo"
              />
              <div>
                <span className="text-xs font-bold text-white block">Local Ollama (Llama 3 / Qwen)</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">100% private. Runs models locally on your GPU/CPU.</span>
              </div>
            </label>
          </div>

          <div className="p-3 bg-indigo/5 border border-indigo/15 rounded-xl text-[10px] text-slate-300 leading-normal flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-indigo" />
            <span>
              <strong>Note:</strong> Set your API keys (e.g. `GEMINI_API_KEY`) in the root `.env` file of this project for security.
            </span>
          </div>
        </div>

        {/* Risk profile & export card */}
        <div className="space-y-6 flex flex-col">
          {/* Risk profile Card */}
          <div className="glass-panel p-6 rounded-2xl space-y-4 flex-1">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <ShieldCheck className="w-4.5 h-4.5 text-indigo" />
                <span>Risk Tolerance Profile</span>
              </h3>
              <span className="text-[10px] text-slate-gray block">Adjusts portfolio warning parameters and diversification metrics.</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-6">
              {(["conservative", "moderate", "aggressive"] as const).map((level) => (
                <button
                  key={level}
                  onClick={() => setRiskTolerance(level)}
                  className={`py-2 text-center rounded-xl text-xs font-bold uppercase transition-all border ${
                    riskTolerance === level
                      ? "bg-indigo/15 border-indigo/35 text-indigo shadow-md"
                      : "bg-white/2 hover:bg-white/5 border-border text-slate-400"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>

            <p className="text-[10px] text-slate-500 leading-relaxed pt-2">
              *Conservative flags concentrations &gt;25%. Moderate flags &gt;40%. Aggressive flags concentration alerts only if single asset weight exceeds 65%.
            </p>
          </div>

          {/* Base currency & backup Card */}
          <div className="glass-panel p-6 rounded-2xl space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Coins className="w-4.5 h-4.5 text-indigo" />
                <span>Base Currency Preference</span>
              </h3>
              <span className="text-[10px] text-slate-gray block">Set the default dashboard rendering currency.</span>
            </div>

            <div className="flex bg-slate-900/60 p-1 border border-border rounded-xl">
              <button
                onClick={() => setBaseCurrency("INR")}
                className={`w-1/2 py-2 text-center rounded-lg text-xs font-bold transition-all ${
                  baseCurrency === "INR" ? "bg-indigo text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                INR (₹)
              </button>
              <button
                onClick={() => setBaseCurrency("USD")}
                className={`w-1/2 py-2 text-center rounded-lg text-xs font-bold transition-all ${
                  baseCurrency === "USD" ? "bg-indigo text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                USD ($)
              </button>
            </div>
            
            <button
              onClick={handleExportData}
              className="w-full flex items-center justify-center space-x-1.5 py-2.5 bg-white/5 hover:bg-white/10 border border-border text-slate-300 hover:text-white text-xs font-semibold rounded-xl transition-all"
            >
              <Download className="w-4 h-4 text-indigo" />
              <span>Export Portfolio Backup JSON</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
