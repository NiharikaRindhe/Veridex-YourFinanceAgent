from fastapi import APIRouter, HTTPException, Path
from ..models.schemas import PortfolioAddRequest, WatchlistAddRequest
from ..mcp_client.client import call_mcp_tool

router = APIRouter(prefix="/portfolio", tags=["portfolio"])

async def get_usd_inr_rate() -> float:
    """Helper to fetch live USD to INR conversion rate from Yahoo Finance."""
    try:
        quote = await call_mcp_tool("get_price_quote", {"ticker": "USDINR=X"})
        if quote and "price" in quote:
            return float(quote["price"])
    except:
        pass
    return 83.50  # Reasonable static default in case of api error

@router.get("")
async def get_portfolio():
    """
    Retrieve all local portfolio holdings, enrich with real-time stock prices, 
    and output unified cost, valuation, and return metrics in both USD and INR.
    """
    holdings = await call_mcp_tool("get_portfolio_holdings", {})
    if isinstance(holdings, dict) and "error" in holdings:
        raise HTTPException(status_code=500, detail=holdings["error"])
        
    rate = await get_usd_inr_rate()
    
    detailed_holdings = []
    total_value_usd = 0.0
    total_value_inr = 0.0
    total_cost_usd = 0.0
    total_cost_inr = 0.0
    
    for h in holdings:
        ticker = h["ticker"]
        shares = float(h["shares"])
        cost_basis = float(h["cost_basis"])
        currency = h["currency"]  # Original transaction currency ('USD' or 'INR')
        
        # Default live fields in case quote api fails
        live_price = cost_basis
        name = ticker
        live_currency = currency
        
        try:
            quote = await call_mcp_tool("get_price_quote", {"ticker": ticker})
            if quote and "price" in quote:
                live_price = float(quote["price"])
                name = quote.get("name", ticker)
                live_currency = quote.get("currency", currency)
        except:
            pass
            
        current_value = shares * live_price
        cost_basis_total = shares * cost_basis
        
        # Standardize transaction costs to USD and INR
        if currency == "INR":
            cost_usd = cost_basis_total / rate
            cost_inr = cost_basis_total
        else:
            cost_usd = cost_basis_total
            cost_inr = cost_basis_total * rate
            
        # Standardize current valuations to USD and INR
        if live_currency == "INR":
            val_usd = current_value / rate
            val_inr = current_value
        else:
            val_usd = current_value
            val_inr = current_value * rate
            
        gain_usd = val_usd - cost_usd
        gain_inr = val_inr - cost_inr
        gain_pct = (gain_usd / cost_usd) * 100 if cost_usd else 0.0
        
        total_value_usd += val_usd
        total_value_inr += val_inr
        total_cost_usd += cost_usd
        total_cost_inr += cost_inr
        
        detailed_holdings.append({
            "ticker": ticker,
            "name": name,
            "shares": shares,
            "cost_basis": cost_basis,
            "current_price": live_price,
            "currency": currency,
            "cost_basis_total_usd": round(cost_usd, 2),
            "cost_basis_total_inr": round(cost_inr, 2),
            "current_value_usd": round(val_usd, 2),
            "current_value_inr": round(val_inr, 2),
            "gain_usd": round(gain_usd, 2),
            "gain_inr": round(gain_inr, 2),
            "gain_pct": round(gain_pct, 2)
        })
        
    total_gain_usd = total_value_usd - total_cost_usd
    total_gain_inr = total_value_inr - total_cost_inr
    total_gain_pct = (total_gain_usd / total_cost_usd) * 100 if total_cost_usd else 0.0
    
    return {
        "holdings": detailed_holdings,
        "summary": {
            "total_value_usd": round(total_value_usd, 2),
            "total_value_inr": round(total_value_inr, 2),
            "total_cost_usd": round(total_cost_usd, 2),
            "total_cost_inr": round(total_cost_inr, 2),
            "total_gain_usd": round(total_gain_usd, 2),
            "total_gain_inr": round(total_gain_inr, 2),
            "total_gain_pct": round(total_gain_pct, 2)
        },
        "exchange_rate": rate
    }

@router.post("")
async def add_holding(req: PortfolioAddRequest):
    """Add a stock holding to the SQLite database."""
    res = await call_mcp_tool("add_portfolio_holding", {
        "ticker": req.ticker,
        "shares": req.shares,
        "cost_basis": req.cost_basis,
        "currency": req.currency
    })
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.delete("/{ticker}")
async def remove_holding(ticker: str = Path(..., description="The ticker symbol to delete")):
    """Remove a stock holding from the SQLite database."""
    res = await call_mcp_tool("remove_portfolio_holding", {"ticker": ticker})
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.get("/watchlist")
async def get_portfolio_watchlist():
    """Retrieve all symbols in the user's watchlist."""
    res = await call_mcp_tool("get_watchlist", {})
    if isinstance(res, dict) and "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.post("/watchlist")
async def add_watchlist(req: WatchlistAddRequest):
    """Add a symbol to the watchlist."""
    res = await call_mcp_tool("add_to_watchlist", {
        "ticker": req.ticker,
        "name": req.name,
        "exchange": req.exchange
    })
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res

@router.delete("/watchlist/{ticker}")
async def remove_watchlist(ticker: str = Path(..., description="The symbol to remove from watchlist")):
    """Remove a symbol from the watchlist."""
    res = await call_mcp_tool("remove_from_watchlist", {"ticker": ticker})
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res
