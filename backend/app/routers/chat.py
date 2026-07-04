from fastapi import APIRouter, HTTPException
from ..models.schemas import ChatRequest
from ..agent.graph import agent_graph

router = APIRouter(prefix="/chat", tags=["chat"])

@router.post("")
async def chat_endpoint(req: ChatRequest):
    """
    Executes the LangGraph agent state machine for a financial query.
    Returns the agent's response, reasoning logs, intent, and raw data.
    """
    try:
        # Initialize inputs for the LangGraph state graph
        inputs = {
            "query": req.message,
            "intent": None,
            "tickers": [],
            "gathered_data": {},
            "analysis_score": None,
            "response": None,
            "citations": [],
            "reasoning_trace": []
        }
        
        # Run graph execution asynchronously
        result = await agent_graph.ainvoke(inputs)
        
        return {
            "response": result.get("response"),
            "intent": result.get("intent"),
            "tickers": result.get("tickers"),
            "confidence_score": result.get("analysis_score", 1.0),
            "reasoning_trace": result.get("reasoning_trace", []),
            "gathered_data": result.get("gathered_data", {})
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent Graph Execution failed: {str(e)}")
