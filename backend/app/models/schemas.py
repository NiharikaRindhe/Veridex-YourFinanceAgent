from pydantic import BaseModel
from typing import List, Optional

class ChatRequest(BaseModel):
    message: str

class PortfolioAddRequest(BaseModel):
    ticker: str
    shares: float
    cost_basis: float
    currency: Optional[str] = "USD"

class WatchlistAddRequest(BaseModel):
    ticker: str
    name: Optional[str] = ""
    exchange: Optional[str] = ""
