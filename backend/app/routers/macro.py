from fastapi import APIRouter, HTTPException, Query, Header
from typing import Optional
from ..mcp_client.client import call_mcp_tool

router = APIRouter(prefix="/macro", tags=["macro"])

@router.get("")
async def get_macro_data_endpoint(
    indicator: str = Query(..., description="Indicator name: e.g. 'market_indices', 'macro_yields', 'india_macro'"),
    x_fred_api_key: Optional[str] = Header(None, alias="X-FRED-API-Key", description="Optional FRED API key header")
):
    """
    Fetches macroeconomic indexes, yields, and indicators from the Unified MCP server.
    """
    arguments = {
        "indicator": indicator
    }
    if x_fred_api_key:
        arguments["fred_api_key"] = x_fred_api_key
        
    res = await call_mcp_tool("get_macro_data", arguments)
    if "error" in res:
        raise HTTPException(status_code=500, detail=res["error"])
    return res
