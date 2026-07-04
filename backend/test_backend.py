import asyncio
import os
import sys

# Add project root to python path to resolve local imports correctly
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.abspath(os.path.join(current_dir, ".."))
sys.path.append(project_root)

# Import the compiled agent graph
from backend.app.agent.graph import agent_graph

async def test_agent():
    print("Testing LangGraph Agent State Machine...")
    
    # Define a sample user question
    test_query = "What is the current stock price of Reliance?"
    print(f"User Query: '{test_query}'")
    
    inputs = {
        "query": test_query,
        "intent": None,
        "tickers": [],
        "gathered_data": {},
        "analysis_score": None,
        "response": None,
        "citations": [],
        "reasoning_trace": []
    }
    
    print("\nExecuting graph flow. This will trigger the MCP Client subprocess...")
    try:
        result = await agent_graph.ainvoke(inputs)
        
        print("\n==========================================")
        print("AGENT GRAPH FLOW RESULTS")
        print("==========================================")
        print(f"Classified Intent: {result.get('intent')}")
        print(f"Extracted Tickers: {result.get('tickers')}")
        print(f"Confidence Score:  {result.get('analysis_score')}")
        print("\n--- Reasoning Trace ---")
        for trace_step in result.get('reasoning_trace', []):
            print(f"  * {trace_step}")
            
        print("\n--- Gathered Data Keys ---")
        print(list(result.get('gathered_data', {}).keys()))
        
        print("\n--- Final Agent Response ---")
        print(result.get('response'))
        print("==========================================")
        
    except Exception as e:
        print(f"Test Execution Failed: {e}")

if __name__ == "__main__":
    # Run the async test
    asyncio.run(test_agent())
