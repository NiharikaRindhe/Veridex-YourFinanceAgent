from langgraph.graph import StateGraph, START, END
from .nodes import AgentState, classify_node, gather_node, analyze_node, synthesize_node

def create_agent_graph():
    # Initialize the state graph
    workflow = StateGraph(AgentState)
    
    # Register our processing nodes
    workflow.add_node("classify", classify_node)
    workflow.add_node("gather", gather_node)
    workflow.add_node("analyze", analyze_node)
    workflow.add_node("synthesize", synthesize_node)
    
    # Establish edges representing the workflow transitions
    workflow.add_edge(START, "classify")
    workflow.add_edge("classify", "gather")
    workflow.add_edge("gather", "analyze")
    workflow.add_edge("analyze", "synthesize")
    workflow.add_edge("synthesize", END)
    
    # Compile the workflow graph
    agent_app = workflow.compile()
    return agent_app

# Instantiate the graph app
agent_graph = create_agent_graph()
