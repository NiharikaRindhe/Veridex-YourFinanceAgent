# FinSight — AI-Powered Personal Market Intelligence Agent

FinSight is an open-source, local-first, transparent market intelligence assistant designed for Indian and worldwide stock markets. 

Users can connect their watchlist, ask natural-language questions about global and Indian assets, and receive AI-synthesized answers backed by verified data from trustable sources. Every price quote, technical moving average, or financial ratio includes clickable citation cards linking back to official documents (SEC filings for US stocks, corporate news feeds for Indian stocks, or FRED/Yahoo Finance for macro-economic indicators).

---

## 🏗️ Architecture Overview

```
 ┌─────────────────────────────────────────────────────────┐
 │                USER INTERFACE (Next.js)                 │
 │  Dashboard (Charts)  |  Ask Agent (Chat)  |  Portfolio  │
 └────────────────────────────┬────────────────────────────┘
                              │ HTTP Requests / CORS
                              ▼
 ┌─────────────────────────────────────────────────────────┐
 │               FASTAPI BACKEND (Python)                  │
 │                                                         │
 │   ┌─────────────────────────────────────────────────┐   │
 │   │          LANGGRAPH AGENT ORCHESTRATOR           │   │
 │   │  Classify ──► Gather Data ──► Analyze ──► Cite  │   │
 │   └────────────────────────┬────────────────────────┘   │
 │                            │ Subprocess Stdio
 │                            ▼
 │   ┌─────────────────────────────────────────────────┐   │
 │   │               UNIFIED MCP CLIENT                │   │
 │   └────────────────────────┬────────────────────────┘   │
 └────────────────────────────┼────────────────────────────┘
                              │ JSON-RPC (Stdio)
                              ▼
 ┌─────────────────────────────────────────────────────────┐
 │           UNIFIED MCP SERVER (Python Process)           │
 │                                                         │
 │  ┌───────────────┐ ┌───────────────┐ ┌───────────────┐  │
 │  │ Yahoo Finance │ │  SEC EDGAR    │ │ Local SQLite  │  │
 │  │ (Quotes, Hist)│ │ (edgartools)  │ │ (Portfolio)   │  │
 │  └───────────────┘ └───────────────┘ └───────────────┘  │
 └─────────────────────────────────────────────────────────┘
```

*   **Frontend**: Next.js 15, Tailwind CSS v4, Lucide Icons, and Recharts.
*   **Backend API**: FastAPI (Python) hosting router endpoints and orchestrating the LangGraph agent state machine.
*   **Agentic Orchestration**: LangGraph StateGraph governing query classification, parallel tool executions, data verification/confidence scoring, and citation syntheses.
*   **Unified MCP Server**: Implements the official Model Context Protocol (MCP) using the `fastmcp` SDK to aggregate yfinance, SEC fillings, and SQLite db tasks.

---

## ⚡ Quick Start

### Prerequisites
*   Node.js 20+
*   Python 3.10+

### 1. Setup Backend & MCP dependencies
In the root directory, install Python dependencies:
```bash
pip install -r mcp_server/requirements.txt
pip install --upgrade fastapi langgraph google-generativeai
```

### 2. Configure Environment variables
Copy the environment template and set your API keys:
```bash
cp .env.example .env
```
*Modify `.env` and set `GEMINI_API_KEY` (highly recommended for high-speed, free/low-cost agent reasoning).*

### 3. Run the FastAPI Backend Server
Start the backend server on port `8000`:
```bash
python -m uvicorn backend.app.main:app --reload --port 8000
```
*Note: The backend automatically spawns the Unified MCP Server as a subprocess on startup.*

### 4. Run the Next.js Frontend
In a new terminal window, navigate to the `frontend` folder, install npm packages, and run the development server:
```bash
cd frontend
npm install
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser to view the application.

---

## 🧪 Verification & Testing
You can run automated test scripts to verify backend and MCP integrity:

*   **Verify Unified MCP Tools**:
    ```bash
    python mcp_server/test_server.py
    ```
*   **Verify LangGraph Agent Workflow**:
    ```bash
    python backend/test_backend.py
    ```

---

## 🔒 User Privacy & Disclaimers
*   **No Brokerage Login required**: Holdings are stored strictly in your local SQLite database (`data/portfolio.db`). No OAuth or external logins are needed.
*   **Compliance Disclaimer**: This app provides data aggregation and pattern analysis, not personalized investment advice. All data is sourced from public filings and market data providers.
