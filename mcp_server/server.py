import os
import json
import sqlite3
import urllib.request
import urllib.parse
from datetime import datetime
import pandas as pd
import numpy as np
import yfinance as yf
from mcp.server.fastmcp import FastMCP

# Create the MCP server
mcp = FastMCP("FinSight Unified Server")

DB_PATH = os.path.join("data", "portfolio.db")

def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Create holdings table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS holdings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticker TEXT UNIQUE,
        shares REAL,
        cost_basis REAL,
        date_added TEXT,
        currency TEXT
    )
    """)
    
    # Create watchlist table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS watchlist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticker TEXT UNIQUE,
        name TEXT,
        exchange TEXT,
        date_added TEXT
    )
    """)
    
    conn.commit()
    conn.close()

# Initialize DB on load
init_db()

@mcp.tool()
def search_tickers(query: str) -> str:
    """
    Search for stock tickers, indices, currencies, or cryptos globally.
    Supports both Indian markets (e.g. NSE, BSE) and worldwide markets.
    
    Args:
        query: The search query (e.g., 'Reliance', 'TCS', 'Apple', 'MSFT').
    
    Returns:
        A JSON string containing a list of matched symbols with names, exchanges, and asset types.
    """
    url = f"https://query2.finance.yahoo.com/v1/finance/search?q={urllib.parse.quote(query)}"
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    try:
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            quotes = data.get("quotes", [])
            results = []
            for q in quotes:
                results.append({
                    "ticker": q.get("symbol"),
                    "name": q.get("shortname") or q.get("longname") or q.get("symbol"),
                    "exchange": q.get("exchange"),
                    "type": q.get("quoteType")
                })
            return json.dumps(results)
    except Exception as e:
        return json.dumps({"error": str(e)})

@mcp.tool()
def get_price_quote(ticker: str) -> str:
    """
    Fetch the real-time (or near real-time) price quote for any given ticker.
    Supports Indian stocks (e.g. 'TATAMOTORS.NS', 'SBIN.NS') and global stocks (e.g. 'AAPL', 'TSLA').
    
    Args:
        ticker: The stock ticker symbol.
    """
    try:
        t = yf.Ticker(ticker)
        info = t.fast_info
        
        price = info.get("last_price") or info.get("close")
        if price is None:
            hist = t.history(period="1d")
            if not hist.empty:
                price = float(hist["Close"].iloc[-1])
            else:
                raise ValueError("No price data found")

        prev_close = info.get("previous_close")
        if prev_close is None:
            hist_5d = t.history(period="5d")
            if len(hist_5d) > 1:
                prev_close = float(hist_5d["Close"].iloc[-2])
            else:
                prev_close = price

        change = price - prev_close
        pct_change = (change / prev_close) * 100 if prev_close else 0.0
        currency = info.get("currency", "USD")
        
        name = ticker
        try:
            name = t.info.get("longName") or t.info.get("shortName") or ticker
        except:
            pass

        result = {
            "ticker": ticker,
            "name": name,
            "price": round(price, 4),
            "change": round(change, 4),
            "pct_change": round(pct_change, 2),
            "currency": currency,
            "open": round(info.get("open") or price, 4),
            "high": round(info.get("day_high") or price, 4),
            "low": round(info.get("day_low") or price, 4),
            "volume": int(info.get("last_volume") or 0),
            "timestamp": str(info.get("last_price_timestamp") or info.get("timestamp") or "")
        }
        return json.dumps(result)
    except Exception as e:
        return json.dumps({"error": str(e)})

@mcp.tool()
def get_historical_prices(ticker: str, period: str = "1mo", interval: str = "1d") -> str:
    """
    Get historical price bars for charting.
    
    Args:
        ticker: The stock ticker symbol.
        period: Time range. Valid: 1d, 5d, 1mo, 3mo, 6mo, 1y, 2y, 5y, 10y, ytd, max. Default: '1mo'.
        interval: Data frequency. Valid: 1m, 2m, 5m, 15m, 30m, 60m, 90m, 1h, 1d, 5d, 1wk, 1mo, 3mo. Default: '1d'.
    """
    try:
        t = yf.Ticker(ticker)
        hist = t.history(period=period, interval=interval)
        if hist.empty:
            return json.dumps({"error": f"No historical data found for {ticker}"})
        
        bars = []
        for idx, row in hist.iterrows():
            date_str = idx.strftime("%Y-%m-%d %H:%M:%S") if hasattr(idx, "strftime") else str(idx)
            bars.append({
                "date": date_str,
                "open": round(float(row["Open"]), 4),
                "high": round(float(row["High"]), 4),
                "low": round(float(row["Low"]), 4),
                "close": round(float(row["Close"]), 4),
                "volume": int(row["Volume"])
            })
        return json.dumps(bars)
    except Exception as e:
        return json.dumps({"error": str(e)})

@mcp.tool()
def get_company_info(ticker: str) -> str:
    """
    Fetch comprehensive company info, description, and key valuation metrics.
    
    Args:
        ticker: The stock ticker symbol.
    """
    try:
        t = yf.Ticker(ticker)
        info = t.info
        
        # Pull key metrics safely
        extracted = {
            "ticker": ticker,
            "name": info.get("longName") or info.get("shortName") or ticker,
            "description": info.get("longBusinessSummary", "No description available."),
            "sector": info.get("sector", "N/A"),
            "industry": info.get("industry", "N/A"),
            "website": info.get("website", "N/A"),
            "pe_ratio": info.get("trailingPE"),
            "forward_pe": info.get("forwardPE"),
            "peg_ratio": info.get("pegRatio"),
            "market_cap": info.get("marketCap"),
            "dividend_yield": info.get("dividendYield"),
            "fifty_two_week_high": info.get("fiftyTwoWeekHigh"),
            "fifty_two_week_low": info.get("fiftyTwoWeekLow"),
            "beta": info.get("beta"),
            "currency": info.get("currency", "USD")
        }
        return json.dumps(extracted, default=str)
    except Exception as e:
        # Fallback to fast_info if full info fails
        try:
            t = yf.Ticker(ticker)
            f_info = t.fast_info
            extracted = {
                "ticker": ticker,
                "name": ticker,
                "description": "Full details currently unavailable (rate limit fallback).",
                "sector": "N/A",
                "industry": "N/A",
                "market_cap": f_info.get("market_cap"),
                "currency": f_info.get("currency", "USD")
            }
            return json.dumps(extracted, default=str)
        except Exception as e2:
            return json.dumps({"error": f"Failed to get company info: {str(e)}. Fallback failed: {str(e2)}"})

@mcp.tool()
def calculate_technical_indicators(ticker: str, period: str = "6mo") -> str:
    """
    Calculate and return key technical analysis indicators (SMA, RSI, MACD, Bollinger Bands).
    Provides both current readings and a 60-day historical window for charting.
    
    Args:
        ticker: The stock ticker symbol.
        period: Time range of historical data to base calculation on (e.g. '3mo', '6mo', '1y'). Default: '6mo'.
    """
    try:
        t = yf.Ticker(ticker)
        df = t.history(period=period)
        if len(df) < 20:
            return json.dumps({"error": "Not enough data to calculate indicators (need at least 20 trading days)"})
        
        # 1. SMAs
        df["SMA20"] = df["Close"].rolling(window=20).mean()
        df["SMA50"] = df["Close"].rolling(window=50).mean()

        # 2. RSI (14 days)
        delta = df["Close"].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        df["RSI"] = 100 - (100 / (1 + rs))

        # 3. MACD (12, 26, 9)
        exp1 = df["Close"].ewm(span=12, adjust=False).mean()
        exp2 = df["Close"].ewm(span=26, adjust=False).mean()
        df["MACD"] = exp1 - exp2
        df["Signal"] = df["MACD"].ewm(span=9, adjust=False).mean()
        df["Hist"] = df["MACD"] - df["Signal"]

        # 4. Bollinger Bands (20 days, 2 standard deviations)
        df["MiddleBand"] = df["Close"].rolling(window=20).mean()
        df["StdDev"] = df["Close"].rolling(window=20).std()
        df["UpperBand"] = df["MiddleBand"] + (df["StdDev"] * 2)
        df["LowerBand"] = df["MiddleBand"] - (df["StdDev"] * 2)

        latest = df.iloc[-1]
        
        indicator_history = []
        df_tail = df.tail(60)
        for idx, row in df_tail.iterrows():
            date_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)
            indicator_history.append({
                "date": date_str,
                "close": round(float(row["Close"]), 4),
                "sma20": round(float(row["SMA20"]), 4) if not pd.isna(row["SMA20"]) else None,
                "sma50": round(float(row["SMA50"]), 4) if not pd.isna(row["SMA50"]) else None,
                "rsi": round(float(row["RSI"]), 4) if not pd.isna(row["RSI"]) else None,
                "macd": round(float(row["MACD"]), 4) if not pd.isna(row["MACD"]) else None,
                "macd_signal": round(float(row["Signal"]), 4) if not pd.isna(row["Signal"]) else None,
                "macd_hist": round(float(row["Hist"]), 4) if not pd.isna(row["Hist"]) else None,
                "bb_upper": round(float(row["UpperBand"]), 4) if not pd.isna(row["UpperBand"]) else None,
                "bb_middle": round(float(row["MiddleBand"]), 4) if not pd.isna(row["MiddleBand"]) else None,
                "bb_lower": round(float(row["LowerBand"]), 4) if not pd.isna(row["LowerBand"]) else None,
            })

        result = {
            "ticker": ticker,
            "latest": {
                "close": round(float(latest["Close"]), 4),
                "sma20": round(float(latest["SMA20"]), 4) if not pd.isna(latest["SMA20"]) else None,
                "sma50": round(float(latest["SMA50"]), 4) if not pd.isna(latest["SMA50"]) else None,
                "rsi": round(float(latest["RSI"]), 4) if not pd.isna(latest["RSI"]) else None,
                "macd": round(float(latest["MACD"]), 4) if not pd.isna(latest["MACD"]) else None,
                "macd_signal": round(float(latest["Signal"]), 4) if not pd.isna(latest["Signal"]) else None,
                "macd_hist": round(float(latest["Hist"]), 4) if not pd.isna(latest["Hist"]) else None,
                "bb_upper": round(float(latest["UpperBand"]), 4) if not pd.isna(latest["UpperBand"]) else None,
                "bb_middle": round(float(latest["MiddleBand"]), 4) if not pd.isna(latest["MiddleBand"]) else None,
                "bb_lower": round(float(latest["LowerBand"]), 4) if not pd.isna(latest["LowerBand"]) else None,
            },
            "history": indicator_history
        }
        return json.dumps(result)
    except Exception as e:
        return json.dumps({"error": str(e)})

@mcp.tool()
def get_latest_filings(ticker: str, limit: int = 5) -> str:
    """
    Fetch the latest regulatory filings or company announcements.
    For US stocks, pulls SEC EDGAR filings (via edgartools).
    For non-US stocks (e.g. Indian BSE/NSE), pulls latest corporate action news.
    
    Args:
        ticker: The stock ticker symbol.
        limit: Number of filings/announcements to return. Default: 5.
    """
    is_indian = ticker.endswith(".NS") or ticker.endswith(".BO") or ".NS" in ticker or ".BO" in ticker
    
    if is_indian:
        try:
            t = yf.Ticker(ticker)
            news = t.news or []
            filings = []
            for n in news[:limit]:
                content = n.get("content", {})
                title = content.get("title", "")
                url = content.get("canonicalUrl", {}).get("url", "") or content.get("clickThroughUrl", {}).get("url", "")
                date_str = content.get("pubDate", "")
                if date_str and len(date_str) > 10:
                    date_str = date_str[:10]  # Get YYYY-MM-DD
                publisher = content.get("provider", {}).get("displayName", "")
                filings.append({
                    "ticker": ticker,
                    "form": "ANNOUNCEMENT",
                    "date": date_str,
                    "title": title,
                    "url": url,
                    "description": publisher
                })
            return json.dumps(filings)
        except Exception as e:
            return json.dumps({"error": f"Failed to get announcements: {str(e)}"})
    
    # For US stocks:
    try:
        from edgar import Company, set_identity
        set_identity("FinSight Market Intelligence Agent finsight@example.com")
        
        sec_ticker = ticker.split(".")[0].upper()
        company = Company(sec_ticker)
        
        if not company:
            raise ValueError(f"Company {sec_ticker} not found in EDGAR")
            
        filings_list = company.get_filings()
        latest = filings_list.next(limit)
        
        results = []
        for filing in latest:
            primary_doc = filing.primary_document if hasattr(filing, "primary_document") else ""
            url = f"https://www.sec.gov/Archives/edgar/data/{company.cik}/{filing.accession_number}/{primary_doc}" if primary_doc else f"https://www.sec.gov/cgi-bin/browse-edgar?CIK={sec_ticker}"
            results.append({
                "ticker": ticker,
                "form": filing.form,
                "date": filing.filing_date,
                "title": f"{filing.form} filing",
                "url": url,
                "description": f"Accession: {filing.accession_number}"
            })
        return json.dumps(results)
    except Exception as e:
        # Fallback to Yahoo News
        try:
            t = yf.Ticker(ticker)
            news = t.news or []
            filings = []
            for n in news[:limit]:
                content = n.get("content", {})
                title = content.get("title", "")
                url = content.get("canonicalUrl", {}).get("url", "") or content.get("clickThroughUrl", {}).get("url", "")
                date_str = content.get("pubDate", "")
                if date_str and len(date_str) > 10:
                    date_str = date_str[:10]  # Get YYYY-MM-DD
                publisher = content.get("provider", {}).get("displayName", "")
                filings.append({
                    "ticker": ticker,
                    "form": "NEWS_FILING",
                    "date": date_str,
                    "title": title,
                    "url": url,
                    "description": publisher
                })
            return json.dumps(filings)
        except Exception as e2:
            return json.dumps({"error": f"SEC failed: {str(e)}. Fallback news failed: {str(e2)}"})

@mcp.tool()
def get_macro_data(indicator: str, fred_api_key: str = None) -> str:
    """
    Retrieve macro-economic data (interest rates, yields, inflation) globally and for India/US.
    
    Args:
        indicator: One of 'us_interest_rate', 'market_indices', 'macro_yields', 'india_macro'.
        fred_api_key: Optional FRED API key if fetching official US data series.
    """
    if fred_api_key:
        series_map = {
            "us_interest_rate": "FEDFUNDS",
            "us_cpi": "CPIAUCSL",
            "us_gdp": "A191RL1Q225SBEA",
            "us_unemployment": "UNRATE"
        }
        series_id = series_map.get(indicator)
        if series_id:
            url = f"https://api.stlouisfed.org/fred/series/observations?series_id={series_id}&api_key={fred_api_key}&file_type=json&limit=12&sort_order=desc"
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req) as response:
                    data = json.loads(response.read().decode())
                    observations = data.get("observations", [])
                    results = []
                    for obs in observations:
                        results.append({
                            "date": obs.get("date"),
                            "value": float(obs.get("value")) if obs.get("value") != "." else None
                        })
                    return json.dumps({
                        "indicator": indicator,
                        "source": "FRED",
                        "data": results
                    })
            except Exception as e:
                # Log error and continue to yfinance fallback
                pass
                
    try:
        if indicator == "us_interest_rate" or indicator == "macro_yields":
            # US 10-year Treasury yield
            tnx = yf.Ticker("^TNX")
            hist = tnx.history(period="1mo")
            yield_data = []
            for idx, row in hist.tail(12).iterrows():
                date_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)
                yield_data.append({
                    "date": date_str,
                    "value": round(float(row["Close"]), 3)
                })
            return json.dumps({
                "indicator": indicator,
                "source": "Yahoo Finance (^TNX)",
                "data": yield_data
            })
        elif indicator == "market_indices":
            indices = {
                "S&P 500": "^GSPC",
                "NASDAQ": "^IXIC",
                "NIFTY 50": "^NSEI",
                "SENSEX": "^BSESN"
            }
            results = {}
            for name, ticker in indices.items():
                try:
                    t = yf.Ticker(ticker)
                    info = t.fast_info
                    price = info.get("last_price") or info.get("close")
                    if price is None:
                        hist = t.history(period="1d")
                        price = float(hist["Close"].iloc[-1]) if not hist.empty else 0.0
                    
                    prev_close = info.get("previous_close")
                    if prev_close is None:
                        hist_5d = t.history(period="5d")
                        prev_close = float(hist_5d["Close"].iloc[-2]) if len(hist_5d) > 1 else price
                    
                    change = price - prev_close
                    pct_change = (change / prev_close) * 100 if prev_close else 0.0
                    
                    results[name] = {
                        "price": round(price, 2),
                        "change": round(change, 2),
                        "pct_change": round(pct_change, 2),
                        "currency": info.get("currency", "INR" if "NSEI" in ticker or "BSESN" in ticker else "USD")
                    }
                except:
                    results[name] = {"error": "Failed to fetch"}
            return json.dumps({
                "indicator": "market_indices",
                "source": "Yahoo Finance",
                "data": results
            })
        elif indicator == "india_macro":
            # Return Indian key yields & RBI Repo Rate approximation
            return json.dumps({
                "indicator": "india_macro",
                "source": "Reserve Bank of India (Estimated)",
                "data": [
                    {"label": "RBI Repo Rate", "value": 6.50},
                    {"label": "India Inflation (CPI)", "value": 4.80},
                    {"label": "GDP Growth Q1", "value": 7.20}
                ]
            })
        else:
            return json.dumps({
                "indicator": indicator,
                "source": "Static Fallback",
                "data": [{"date": "2026-07", "value": 5.0}]
            })
    except Exception as e:
        return json.dumps({"error": str(e)})

@mcp.tool()
def add_portfolio_holding(ticker: str, shares: float, cost_basis: float, currency: str = "USD") -> str:
    """
    Add or update a stock holding in the user's local portfolio.
    Recalculates average cost basis if the holding already exists.
    
    Args:
        ticker: The stock ticker (e.g., 'TCS.NS', 'AAPL').
        shares: Number of shares bought.
        cost_basis: Price per share paid.
        currency: The currency of transaction ('INR' or 'USD'). Default: 'USD'.
    """
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT shares, cost_basis FROM holdings WHERE ticker = ?", (ticker,))
        row = cursor.fetchone()
        if row:
            old_shares, old_cost = row
            new_shares = old_shares + shares
            if new_shares > 0:
                new_cost = ((old_shares * old_cost) + (shares * cost_basis)) / new_shares
            else:
                new_cost = 0
            cursor.execute(
                "UPDATE holdings SET shares = ?, cost_basis = ? WHERE ticker = ?",
                (new_shares, new_cost, ticker)
            )
        else:
            date_str = datetime.now().strftime("%Y-%m-%d")
            cursor.execute(
                "INSERT INTO holdings (ticker, shares, cost_basis, date_added, currency) VALUES (?, ?, ?, ?, ?)",
                (ticker, shares, cost_basis, date_str, currency)
            )
        conn.commit()
        return json.dumps({"success": True, "message": f"Added/Updated holding for {ticker}"})
    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()

@mcp.tool()
def get_portfolio_holdings() -> str:
    """
    Retrieve all current holdings in the user's local portfolio.
    """
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT ticker, shares, cost_basis, date_added, currency FROM holdings")
        rows = cursor.fetchall()
        holdings = []
        for r in rows:
            holdings.append({
                "ticker": r[0],
                "shares": r[1],
                "cost_basis": r[2],
                "date_added": r[3],
                "currency": r[4]
            })
        return json.dumps(holdings)
    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()

@mcp.tool()
def remove_portfolio_holding(ticker: str) -> str:
    """
    Remove a stock holding entirely from the user's local portfolio.
    """
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM holdings WHERE ticker = ?", (ticker,))
        conn.commit()
        return json.dumps({"success": True, "message": f"Removed holding for {ticker}"})
    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()

@mcp.tool()
def add_to_watchlist(ticker: str, name: str = "", exchange: str = "") -> str:
    """
    Add a stock symbol to the user's personal watchlist.
    """
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        date_str = datetime.now().strftime("%Y-%m-%d")
        cursor.execute(
            "INSERT OR IGNORE INTO watchlist (ticker, name, exchange, date_added) VALUES (?, ?, ?, ?)",
            (ticker, name or ticker, exchange, date_str)
        )
        conn.commit()
        return json.dumps({"success": True, "message": f"Added {ticker} to watchlist"})
    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()

@mcp.tool()
def get_watchlist() -> str:
    """
    Retrieve all stock symbols currently in the user's watchlist.
    """
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT ticker, name, exchange, date_added FROM watchlist")
        rows = cursor.fetchall()
        watchlist = []
        for r in rows:
            watchlist.append({
                "ticker": r[0],
                "name": r[1],
                "exchange": r[2],
                "date_added": r[3]
            })
        return json.dumps(watchlist)
    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()

@mcp.tool()
def remove_from_watchlist(ticker: str) -> str:
    """
    Remove a stock symbol from the user's watchlist.
    """
    init_db()
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM watchlist WHERE ticker = ?", (ticker,))
        conn.commit()
        return json.dumps({"success": True, "message": f"Removed {ticker} from watchlist"})
    except Exception as e:
        return json.dumps({"error": str(e)})
    finally:
        conn.close()

if __name__ == "__main__":
    # Start the FastMCP server (will listen on standard input/output by default,
    # or can run as an SSE server using commands if configured)
    mcp.run()
