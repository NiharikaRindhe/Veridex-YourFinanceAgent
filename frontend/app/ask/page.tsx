"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { 
  Send, 
  Brain, 
  Database, 
  FileText, 
  HelpCircle, 
  ShieldAlert, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  Play, 
  Loader2,
  Bookmark
} from "lucide-react";

interface Message {
  id: string;
  sender: "user" | "agent";
  text: string;
  intent?: string;
  confidenceScore?: number;
  reasoningTrace?: string[];
  rawData?: any;
  timestamp: Date;
}

function ChatContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  // States
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Expandable state indices
  const [expandedReasoning, setExpandedReasoning] = useState<{[key: string]: boolean}>({});
  const [expandedRawData, setExpandedRawData] = useState<{[key: string]: boolean}>({});
  
  const bottomRef = useRef<HTMLDivElement>(null);

  // Pre-filled suggested prompts
  const suggestedPrompts = [
    "Should I buy RELIANCE.NS right now?",
    "Show me the technical analysis for AAPL",
    "What is the macro outlook for US and Indian markets?",
    "Show me my local portfolio holdings review"
  ];

  // Auto-scroll to bottom of chat
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

  // Load URL query parameter '?q=...' if present
  useEffect(() => {
    const queryParam = searchParams.get("q");
    if (queryParam) {
      triggerAgentMessage(queryParam);
      // Clear URL parameter so refreshing doesn't re-trigger it
      router.replace("/ask");
    }
  }, [searchParams]);

  // Core agent message submit pipeline
  const triggerAgentMessage = async (queryText: string) => {
    if (!queryText.trim() || isGenerating) return;
    
    const userMsgId = Date.now().toString();
    const userMessage: Message = {
      id: userMsgId,
      sender: "user",
      text: queryText,
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInputMessage("");
    setIsGenerating(true);

    try {
      const res = await fetch("http://localhost:8000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: queryText })
      });
      
      if (res.ok) {
        const data = await res.json();
        const agentMsgId = (Date.now() + 1).toString();
        const agentMessage: Message = {
          id: agentMsgId,
          sender: "agent",
          text: data.response || "No response received.",
          intent: data.intent,
          confidenceScore: data.confidence_score,
          reasoningTrace: data.reasoning_trace,
          rawData: data.gathered_data,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, agentMessage]);
      } else {
        throw new Error("API call failed");
      }
    } catch (err) {
      console.error(err);
      const errorMsgId = (Date.now() + 1).toString();
      setMessages(prev => [...prev, {
        id: errorMsgId,
        sender: "agent",
        text: "Error: I encountered an issue connecting to the FinSight Python API. Please ensure the backend server is running on `http://localhost:8000`.",
        timestamp: new Date()
      }]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerAgentMessage(inputMessage);
  };

  // Toggle helpers
  const toggleReasoning = (id: string) => {
    setExpandedReasoning(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleRawData = (id: string) => {
    setExpandedRawData(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Helper to parse text citations and make them bold/highlighted
  const renderMessageText = (text: string) => {
    // Regex matches [Yahoo Finance, age] or [SEC EDGAR, date]
    const parts = text.split(/(\[[A-Za-z0-9\s,\-\/\.]+\])/g);
    return parts.map((part, index) => {
      if (part.startsWith("[") && part.endsWith("]")) {
        return (
          <span 
            key={index} 
            className="inline-flex items-center mx-1 px-2 py-0.5 rounded bg-emerald/10 border border-emerald/20 text-emerald text-[11px] font-medium"
            title="Evidence Verified Citation"
          >
            <Bookmark className="w-3 h-3 mr-1" />
            {part.slice(1, -1)}
          </span>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] max-w-4xl mx-auto glass-panel border border-border rounded-2xl overflow-hidden shadow-2xl relative">
      
      {/* Active Conversation Feed */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          // Empty State
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6 px-4">
            <div className="p-4 bg-indigo/10 rounded-2xl border border-indigo/20 text-indigo animate-pulse">
              <Brain className="w-10 h-10" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Ask FinSight Agent</h2>
              <p className="text-xs text-slate-gray max-w-md mt-1 mx-auto leading-relaxed">
                Connect watchlists, verify metrics, and analyze technical signals. Every AI answer is cited back to official source documents.
              </p>
            </div>
            
            {/* Suggested prompts list */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-lg w-full">
              {suggestedPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => triggerAgentMessage(prompt)}
                  className="p-3 text-left bg-white/2 hover:bg-white/5 border border-border/60 hover:border-indigo/35 rounded-xl text-xs text-slate-300 hover:text-white transition-all duration-200 flex items-center space-x-2"
                >
                  <Play className="w-3 h-3 shrink-0 text-indigo" />
                  <span className="truncate">{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.sender === "user";
            return (
              <div 
                key={msg.id} 
                className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                {/* Bubble message */}
                <div 
                  className={`max-w-[85%] rounded-2xl p-4 shadow-md border ${
                    isUser 
                      ? "bg-indigo/10 border-indigo/20 text-slate-200" 
                      : "bg-[#0b1220]/75 border-border/80 text-slate-300"
                  }`}
                >
                  <div className="text-xs whitespace-pre-wrap leading-relaxed">
                    {isUser ? msg.text : renderMessageText(msg.text)}
                  </div>
                </div>

                {/* Metadata & Observability (Only for agent responses) */}
                {!isUser && msg.intent && (
                  <div className="mt-2 w-[85%] space-y-2">
                    <div className="flex items-center space-x-3 text-xs">
                      {/* Confidence score indicator */}
                      {msg.confidenceScore !== undefined && (
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[10px] text-slate-gray uppercase font-semibold">Confidence:</span>
                          <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            msg.confidenceScore >= 0.8 ? "bg-emerald/10 text-emerald" :
                            msg.confidenceScore >= 0.5 ? "bg-amber/10 text-amber" : "bg-rose/10 text-rose"
                          }`}>
                            {msg.confidenceScore >= 0.8 ? (
                              <CheckCircle2 className="w-3.5 h-3.5 mr-0.5 text-emerald" />
                            ) : (
                              <ShieldAlert className="w-3.5 h-3.5 mr-0.5 text-amber" />
                            )}
                            {Math.round(msg.confidenceScore * 100)}%
                          </span>
                        </div>
                      )}
                      
                      {/* Intent label */}
                      <span className="text-[10px] text-slate-gray font-semibold uppercase">
                        Intent: {msg.intent.replace("_", " ")}
                      </span>
                    </div>

                    {/* Expandable Reasoning Trace */}
                    {msg.reasoningTrace && msg.reasoningTrace.length > 0 && (
                      <div className="bg-[#0c1424] border border-border/60 rounded-xl overflow-hidden">
                        <button
                          onClick={() => toggleReasoning(msg.id)}
                          className="w-full px-4 py-2 flex items-center justify-between text-[11px] text-slate-400 font-semibold hover:bg-white/2 transition-colors"
                        >
                          <span className="flex items-center space-x-1.5">
                            <Brain className="w-3.5 h-3.5 text-indigo" />
                            <span>Show Agent Reasoning Trace</span>
                          </span>
                          {expandedReasoning[msg.id] ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                        
                        {expandedReasoning[msg.id] && (
                          <div className="px-4 pb-3 pt-2 text-[10px] text-slate-500 font-mono space-y-1.5 border-t border-white/5 bg-[#090e1b]">
                            {msg.reasoningTrace.map((step, idx) => (
                              <div key={idx} className="flex items-start space-x-2">
                                <span className="text-indigo shrink-0">→</span>
                                <span>{step}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Expandable Raw Data JSON viewer */}
                    {msg.rawData && Object.keys(msg.rawData).length > 0 && (
                      <div className="bg-[#0c1424] border border-border/60 rounded-xl overflow-hidden">
                        <button
                          onClick={() => toggleRawData(msg.id)}
                          className="w-full px-4 py-2 flex items-center justify-between text-[11px] text-slate-400 font-semibold hover:bg-white/2 transition-colors"
                        >
                          <span className="flex items-center space-x-1.5">
                            <Database className="w-3.5 h-3.5 text-indigo" />
                            <span>Inspect Raw MCP Tools Data</span>
                          </span>
                          {expandedRawData[msg.id] ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                        
                        {expandedRawData[msg.id] && (
                          <div className="px-4 pb-3 pt-2 border-t border-white/5 bg-[#090e1b]">
                            <pre className="text-[9px] text-slate-400 font-mono overflow-x-auto max-h-48 p-2 bg-black/40 rounded-lg">
                              {JSON.stringify(msg.rawData, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        
        {/* Streaming Loader */}
        {isGenerating && (
          <div className="flex items-start space-x-3">
            <div className="p-3 bg-white/2 border border-border/50 rounded-2xl flex items-center space-x-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 text-indigo animate-spin" />
              <span>Agent is classifying query & executing parallel MCP tool checks...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Query input form */}
      <form onSubmit={handleFormSubmit} className="p-4 bg-[#090D16] border-t border-border flex items-center space-x-3 shrink-0">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder="Ask a market intelligence question (e.g. 'Run technical overlays for HDFCBANK.NS')..."
          disabled={isGenerating}
          className="flex-1 px-4 py-3 bg-slate-900/60 border border-border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo/50 disabled:opacity-55"
        />
        <button
          type="submit"
          disabled={!inputMessage.trim() || isGenerating}
          className="p-3 bg-indigo hover:bg-indigo/90 text-white rounded-xl disabled:opacity-40 transition-all duration-200"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
}

export default function AskAgent() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-2">
        <Loader2 className="w-8 h-8 text-indigo animate-spin" />
        <span className="text-xs text-slate-400">Initializing FinSight Chat...</span>
      </div>
    }>
      <ChatContent />
    </Suspense>
  );
}
