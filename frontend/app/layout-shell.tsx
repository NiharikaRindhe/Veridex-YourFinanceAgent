"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  MessageSquare, 
  Briefcase, 
  Settings, 
  ShieldCheck, 
  TrendingUp, 
  AlertTriangle
} from "lucide-react";

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [backendStatus, setBackendStatus] = useState<"connected" | "disconnected" | "checking">("checking");
  const [usdInrRate, setUsdInrRate] = useState<number | null>(null);
  const [timeStr, setTimeStr] = useState<string>("");

  useEffect(() => {
    // Set initial clock
    setTimeStr(new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
    
    const timeInterval = setInterval(() => {
      setTimeStr(new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
    }, 60000);

    // Check backend health
    async function checkHealth() {
      try {
        const res = await fetch("http://localhost:8000/");
        if (res.ok) {
          setBackendStatus("connected");
        } else {
          setBackendStatus("disconnected");
        }
      } catch {
        setBackendStatus("disconnected");
      }
    }
    
    // Fetch USDINR rate
    async function fetchRate() {
      try {
        const res = await fetch("http://localhost:8000/api/portfolio");
        if (res.ok) {
          const data = await res.json();
          if (data && data.exchange_rate) {
            setUsdInrRate(data.exchange_rate);
          }
        }
      } catch {}
    }
    
    checkHealth();
    fetchRate();
    const interval = setInterval(() => {
      checkHealth();
    }, 10000);
    
    return () => {
      clearInterval(interval);
      clearInterval(timeInterval);
    };
  }, []);

  const menuItems = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "Ask Agent", href: "/ask", icon: MessageSquare },
    { name: "Portfolio", href: "/portfolio", icon: Briefcase },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen text-slate-100 bg-[#090D16]">
      {/* Left Sidebar Navigation */}
      <aside className="w-64 glass-panel border-r border-border flex flex-col justify-between p-6 z-20 shrink-0">
        <div>
          {/* Brand Logo */}
          <div className="flex items-center space-x-3 mb-10">
            <div className="p-2 bg-emerald/10 rounded-lg border border-emerald/20 text-emerald">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <span className="font-bold text-xl tracking-wider text-white">FinSight</span>
              <span className="text-[10px] block text-slate-gray font-medium">Market Intelligence</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 border ${
                    isActive
                      ? "bg-indigo/15 text-indigo border-indigo/20 shadow-lg shadow-indigo/5"
                      : "text-slate-400 hover:text-white hover:bg-white/5 border-transparent"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? "text-indigo" : "text-slate-400"}`} />
                  <span className="font-medium text-sm">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Widgets */}
        <div className="space-y-4">
          {/* Live USDINR Tracker */}
          {usdInrRate && (
            <div className="p-3 bg-white/5 rounded-xl border border-white/5 flex items-center justify-between text-xs">
              <span className="text-slate-400">USD / INR</span>
              <span className="font-semibold text-emerald">₹{usdInrRate.toFixed(2)}</span>
            </div>
          )}

          {/* Server Connection Status */}
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <span className={`w-2.5 h-2.5 rounded-full ${
              backendStatus === "connected" ? "bg-emerald" :
              backendStatus === "disconnected" ? "bg-rose animate-pulse" : "bg-amber animate-pulse"
            }`} />
            <span className="truncate">
              {backendStatus === "connected" ? "Connected to Local Agent" :
               backendStatus === "disconnected" ? "Agent Server Offline" : "Connecting..."}
            </span>
          </div>

          {/* Security Banner */}
          <div className="flex items-center space-x-2 p-3 bg-emerald/5 rounded-xl border border-emerald/10 text-emerald text-xs">
            <ShieldCheck className="w-4.5 h-4.5 shrink-0" />
            <span className="text-[10px] text-slate-300 font-medium leading-tight">Local Portfolio (SQLite) Secured</span>
          </div>
        </div>
      </aside>

      {/* Content Area */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Sticky Header */}
        <header className="glass-panel border-b border-border h-16 flex items-center justify-between px-8 z-10 shrink-0">
          <div>
            <h1 className="text-lg font-semibold text-white">
              {menuItems.find((i) => i.href === pathname)?.name || "FinSight"}
            </h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-xs text-slate-gray font-medium">
              Time: {timeStr}
            </div>
            {backendStatus === "disconnected" && (
              <div className="flex items-center space-x-1.5 px-3 py-1 bg-rose/10 border border-rose/20 rounded-full text-rose text-xs font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Start Python API (port 8000)</span>
              </div>
            )}
          </div>
        </header>

        {/* Page Router Outlet */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl w-full mx-auto space-y-6 pb-12">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
