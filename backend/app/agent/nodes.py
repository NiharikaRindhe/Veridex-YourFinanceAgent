import json
import asyncio
from typing import Dict, Any, List, Optional, TypedDict
from .prompts import SYSTEM_CLASSIFY_PROMPT, AGENT_SYSTEM_PROMPT
from ..mcp_client.client import call_mcp_tool

# TypedDict defining the state representation of our agent graph
class AgentState(TypedDict):
    query: str
    intent: Optional[str]
    tickers: List[str]
    gathered_data: Dict[str, Any]
    analysis_score: Optional[float]
    response: Optional[str]
    citations: List[str]
    reasoning_trace: List[str]

# High-level LLM router supporting Gemini, OpenAI, Ollama, and a rule-based fallback
async def call_llm(system_prompt: str, user_prompt: str) -> str:
    import os
    import httpx
    
    # 1. Try Google Gemini API
    gemini_key = os.getenv("GEMINI_API_KEY")
    if gemini_key:
        try:
            import google.generativeai as genai
            genai.configure(api_key=gemini_key)
            model = genai.GenerativeModel(
                model_name="gemini-1.5-flash",
                system_instruction=system_prompt
            )
            response = await asyncio.to_thread(model.generate_content, user_prompt)
            return response.text
        except Exception as e:
            print(f"Gemini LLM invocation error: {e}")
            
    # 2. Try OpenAI API
    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        try:
            import openai
            client = openai.AsyncOpenAI(api_key=openai_key)
            response = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ]
            )
            return response.choices[0].message.content
        except Exception as e:
            print(f"OpenAI LLM invocation error: {e}")
            
    # 3. Try Local Ollama Instance
    ollama_model = os.getenv("OLLAMA_MODEL", "qwen2.5:7b" if os.getenv("OLLAMA_MODEL") is None else os.getenv("OLLAMA_MODEL"))
    ollama_host = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{ollama_host}/api/generate",
                json={
                    "model": ollama_model,
                    "system": system_prompt,
                    "prompt": user_prompt,
                    "stream": False
                }
            )
            if resp.status_code == 200:
                return resp.json().get("response", "")
    except Exception as e:
        print(f"Local Ollama invocation error: {e}")
        
    # 4. Structured Rule-Based Fallback (if no LLM is configured)
    return f"""### Rule-Based Data Synthesis Fallback
*(Note: No external API keys were found in the environment and local Ollama is offline. This response is synthesized by FinSight's internal rule-based engine.)*

#### Market Data Overview
Based on the raw data extracted from our tools:
- **Query intent classification**: `{user_prompt}`

Please configure your `GEMINI_API_KEY` in the project's `.env` file to enable the fully fledged conversational agent.
"""

async def classify_node(state: AgentState) -> dict:
    query = state["query"]
    trace = list(state.get("reasoning_trace", []))
    trace.append("[Classify] Classifying query intent and extracting stock symbols...")
    
    try:
        raw_classification = await call_llm(SYSTEM_CLASSIFY_PROMPT, query)
        
        # Clean potential markdown block wrapping
        clean_json = raw_classification.strip()
        if clean_json.startswith("```json"):
            clean_json = clean_json[7:]
        if clean_json.endswith("```"):
            clean_json = clean_json[:-3]
        clean_json = clean_json.strip()
        
        parsed = json.loads(clean_json)
        intent = parsed.get("intent", "price_query")
        tickers = parsed.get("tickers", [])
        
        trace.append(f"[Classify] Classified intent as '{intent}' for ticker(s): {tickers}")
        return {
            "intent": intent,
            "tickers": tickers,
            "reasoning_trace": trace
        }
    except Exception as e:
        trace.append(f"[Classify] Classification parse error: {e}. Defaulting to 'price_query'")
        # Quick regex fallback for capitalized symbols
        import re
        words = re.findall(r'[A-Za-z]+(?:\.[A-Za-z]+)?', query)
        tickers = [w.upper() for w in words if w.isupper() or w.endswith(".NS") or w.endswith(".BO")]
        return {
            "intent": "price_query",
            "tickers": tickers,
            "reasoning_trace": trace
        }

async def gather_node(state: AgentState) -> dict:
    intent = state.get("intent", "price_query")
    tickers = state.get("tickers", [])
    trace = list(state.get("reasoning_trace", []))
    gathered = dict(state.get("gathered_data", {}))
    
    trace.append(f"[Gather] Gathering real-time market data matching intent '{intent}'...")
    
    # Gather based on classified intent
    if intent == "price_query":
        for ticker in tickers:
            trace.append(f"[Gather] Calling MCP: get_price_quote('{ticker}')")
            quote = await call_mcp_tool("get_price_quote", {"ticker": ticker})
            gathered[f"{ticker}_quote"] = quote
            
    elif intent == "technical_analysis":
        for ticker in tickers:
            trace.append(f"[Gather] Calling MCP: get_price_quote('{ticker}') & calculate_technical_indicators('{ticker}')")
            quote = await call_mcp_tool("get_price_quote", {"ticker": ticker})
            indicators = await call_mcp_tool("calculate_technical_indicators", {"ticker": ticker})
            gathered[f"{ticker}_quote"] = quote
            gathered[f"{ticker}_indicators"] = indicators
            
    elif intent == "fundamental_analysis":
        for ticker in tickers:
            trace.append(f"[Gather] Calling MCP: get_price_quote, get_company_info, & get_latest_filings for '{ticker}'")
            quote = await call_mcp_tool("get_price_quote", {"ticker": ticker})
            info = await call_mcp_tool("get_company_info", {"ticker": ticker})
            filings = await call_mcp_tool("get_latest_filings", {"ticker": ticker, "limit": 5})
            gathered[f"{ticker}_quote"] = quote
            gathered[f"{ticker}_info"] = info
            gathered[f"{ticker}_filings"] = filings

    elif intent == "news_sentiment":
        for ticker in tickers:
            trace.append(f"[Gather] Calling MCP: get_price_quote & get_latest_filings (news feed) for '{ticker}'")
            quote = await call_mcp_tool("get_price_quote", {"ticker": ticker})
            news = await call_mcp_tool("get_latest_filings", {"ticker": ticker, "limit": 5})
            gathered[f"{ticker}_quote"] = quote
            gathered[f"{ticker}_news"] = news

    elif intent == "macro_outlook":
        trace.append("[Gather] Calling MCP: get_macro_data for global/Indian indices, yields and macro factors")
        indices = await call_mcp_tool("get_macro_data", {"indicator": "market_indices"})
        yields = await call_mcp_tool("get_macro_data", {"indicator": "macro_yields"})
        india = await call_mcp_tool("get_macro_data", {"indicator": "india_macro"})
        gathered["macro_indices"] = indices
        gathered["macro_yields"] = yields
        gathered["india_macro"] = india
        
    elif intent == "portfolio_review":
        trace.append("[Gather] Calling MCP: get_portfolio_holdings")
        holdings = await call_mcp_tool("get_portfolio_holdings", {})
        gathered["portfolio_holdings"] = holdings
        
        if isinstance(holdings, list):
            for h in holdings:
                t = h.get("ticker")
                if t:
                    trace.append(f"[Gather] Calling MCP: get_price_quote('{t}') for portfolio stock")
                    quote = await call_mcp_tool("get_price_quote", {"ticker": t})
                    gathered[f"{t}_quote"] = quote
                    
    trace.append("[Gather] Data gathering complete.")
    return {
        "gathered_data": gathered,
        "reasoning_trace": trace
    }

async def analyze_node(state: AgentState) -> dict:
    trace = list(state.get("reasoning_trace", []))
    trace.append("[Analyze] Scoring data confidence & checking completeness...")
    
    gathered = state.get("gathered_data", {})
    tickers = state.get("tickers", [])
    intent = state.get("intent", "price_query")
    
    score = 100
    deductions = []
    
    if intent == "macro_outlook":
        if not gathered.get("macro_indices") or "error" in gathered.get("macro_indices", {}):
            score -= 30
            deductions.append("Macro index statistics failed to load")
    elif intent == "portfolio_review":
        if not gathered.get("portfolio_holdings") or "error" in gathered.get("portfolio_holdings", {}):
            score -= 40
            deductions.append("Portfolio database failed to read")
    else:
        for t in tickers:
            quote_key = f"{t}_quote"
            if quote_key not in gathered or "error" in gathered[quote_key]:
                score -= 20
                deductions.append(f"Missing live price quote for {t}")
            
            if intent == "technical_analysis":
                ind_key = f"{t}_indicators"
                if ind_key not in gathered or "error" in gathered[ind_key]:
                    score -= 30
                    deductions.append(f"Missing technical indicators for {t}")
                    
            if intent == "fundamental_analysis":
                info_key = f"{t}_info"
                if info_key not in gathered or "error" in gathered[info_key]:
                    score -= 30
                    deductions.append(f"Missing company valuation/profile for {t}")
    
    final_score = max(0, score) / 100.0
    trace.append(f"[Analyze] Analyzed. Confidence Score: {final_score * 100}%" + 
                 (f" (Deductions: {', '.join(deductions)})" if deductions else ""))
                 
    return {
        "analysis_score": final_score,
        "reasoning_trace": trace
    }

async def synthesize_node(state: AgentState) -> dict:
    trace = list(state.get("reasoning_trace", []))
    trace.append("[Synthesize] Synthesizing response with citation context...")
    
    user_payload = {
        "query": state["query"],
        "intent": state["intent"],
        "tickers": state["tickers"],
        "data_confidence_score": state["analysis_score"],
        "data": state["gathered_data"]
    }
    
    try:
        response_text = await call_llm(
            AGENT_SYSTEM_PROMPT, 
            json.dumps(user_payload, default=str)
        )
        trace.append("[Synthesize] Synthesis finalized.")
        return {
            "response": response_text,
            "reasoning_trace": trace
        }
    except Exception as e:
        trace.append(f"[Synthesize] Synthesis error: {e}")
        return {
            "response": f"Error synthesizing the agent response. Raw data gathered: {json.dumps(state['gathered_data'])}",
            "reasoning_trace": trace
        }
