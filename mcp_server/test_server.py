import json
import os
from server import (
    search_tickers,
    get_price_quote,
    get_historical_prices,
    get_company_info,
    calculate_technical_indicators,
    get_latest_filings,
    get_macro_data,
    add_portfolio_holding,
    get_portfolio_holdings,
    remove_portfolio_holding
)

def test_tool(name, func, *args, **kwargs):
    print(f"\n======================================")
    print(f"TESTING TOOL: {name}")
    print(f"Args: {args} {kwargs}")
    print(f"======================================")
    try:
        res = func(*args, **kwargs)
        # Parse json to print formatted
        try:
            parsed = json.loads(res)
            print(json.dumps(parsed, indent=2)[:1000] + ("\n... [TRUNCATED]" if len(str(parsed)) > 1000 else ""))
        except Exception:
            print(str(res)[:1000] + ("\n... [TRUNCATED]" if len(str(res)) > 1000 else ""))
    except Exception as e:
        print(f"ERROR: {e}")

if __name__ == "__main__":
    print("Starting FinSight MCP Server Tools Verification Tests...")
    
    # 1. Test Global + Indian Stock Search Autocomplete
    test_tool("search_tickers ('Tata')", search_tickers, "Tata")
    test_tool("search_tickers ('Microsoft')", search_tickers, "Microsoft")
    
    # 2. Test Live Quote (Indian & US)
    test_tool("get_price_quote ('TATAMOTORS.NS')", get_price_quote, "TATAMOTORS.NS")
    test_tool("get_price_quote ('AAPL')", get_price_quote, "AAPL")
    
    # 3. Test Historical prices
    test_tool("get_historical_prices ('AAPL', period='5d')", get_historical_prices, "AAPL", period="5d")
    
    # 4. Test Company Info
    test_tool("get_company_info ('MSFT')", get_company_info, "MSFT")
    
    # 5. Test Technical Indicators (calculates SMA, RSI, MACD, Bollinger Bands)
    test_tool("calculate_technical_indicators ('AAPL')", calculate_technical_indicators, "AAPL", period="3mo")
    
    # 6. Test Filings (incorporates SEC for US, Yahoo Finance Announcements for India)
    test_tool("get_latest_filings ('TATAMOTORS.NS', limit=2)", get_latest_filings, "TATAMOTORS.NS", limit=2)
    test_tool("get_latest_filings ('AAPL', limit=2)", get_latest_filings, "AAPL", limit=2)
    
    # 7. Test Macro Data (fetching Indian & Global indices + Yields without API key)
    test_tool("get_macro_data ('market_indices')", get_macro_data, "market_indices")
    test_tool("get_macro_data ('macro_yields')", get_macro_data, "macro_yields")
    test_tool("get_macro_data ('india_macro')", get_macro_data, "india_macro")
    
    # 8. Test Local Portfolio Operations (SQLite)
    print("\n--- Portfolio Database Tests ---")
    test_tool("add_portfolio_holding ('TCS.NS', 10, 3200.0, 'INR')", add_portfolio_holding, "TCS.NS", 10, 3200.0, "INR")
    test_tool("add_portfolio_holding ('AAPL', 5, 175.5, 'USD')", add_portfolio_holding, "AAPL", 5, 175.5, "USD")
    test_tool("get_portfolio_holdings", get_portfolio_holdings)
    test_tool("remove_portfolio_holding ('TCS.NS')", remove_portfolio_holding, "TCS.NS")
    test_tool("get_portfolio_holdings (post remove)", get_portfolio_holdings)
    
    print("\nVerification tests complete!")
