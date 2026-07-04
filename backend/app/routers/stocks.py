from fastapi import APIRouter, HTTPException, Query
from ..mcp_client.client import call_mcp_tool

router = APIRouter(prefix="/stocks", tags=["stocks"])

@router.get("/search")
async def search_stocks(q: str = Query(..., description="Query string to search for stock symbols")):
    res = await call_mcp_tool("search_tickers", {"query": q})
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.get("/{ticker}/quote")
async def get_stock_quote(ticker: str):
    res = await call_mcp_tool("get_price_quote", {"ticker": ticker})
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.get("/{ticker}/info")
async def get_stock_info(ticker: str):
    res = await call_mcp_tool("get_company_info", {"ticker": ticker})
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.get("/{ticker}/history")
async def get_stock_history(ticker: str, period: str = "1mo", interval: str = "1d"):
    res = await call_mcp_tool("get_historical_prices", {"ticker": ticker, "period": period, "interval": interval})
    if isinstance(res, dict) and "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.get("/{ticker}/technicals")
async def get_stock_technicals(ticker: str, period: str = "6mo"):
    res = await call_mcp_tool("calculate_technical_indicators", {"ticker": ticker, "period": period})
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.get("/{ticker}/filings")
async def get_stock_filings(ticker: str, limit: int = 5):
    res = await call_mcp_tool("get_latest_filings", {"ticker": ticker, "limit": limit})
    if isinstance(res, dict) and "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res
