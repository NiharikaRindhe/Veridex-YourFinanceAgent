from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routers import chat, stocks, portfolio, macro

app = FastAPI(
    title="FinSight Backend API",
    description="Backend API for the FinSight Personal Market Intelligence Agent, integrating LangGraph and Unified MCP.",
    version="1.0.0"
)

# Configure CORS so our Next.js frontend can interact with this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For local development ease, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(chat.router, prefix="/api")
app.include_router(stocks.router, prefix="/api")
app.include_router(portfolio.router, prefix="/api")
app.include_router(macro.router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "status": "healthy",
        "app": "FinSight Backend API",
        "version": "1.0.0"
    }
