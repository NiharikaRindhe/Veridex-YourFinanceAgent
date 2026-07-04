import asyncio
import os
import sys
import json
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

# Locate the server.py script relative to this client script
current_dir = os.path.dirname(os.path.abspath(__file__))
# Navigate up to the veridex-financeagent root directory
project_root = os.path.abspath(os.path.join(current_dir, "..", "..", ".."))
server_script = os.path.join(project_root, "mcp_server", "server.py")

server_params = StdioServerParameters(
    command=sys.executable,
    args=[server_script],
)

async def call_mcp_tool(tool_name: str, arguments: dict = None) -> dict:
    """
    Connects to the Unified MCP server, calls the specified tool, 
    and returns the parsed result.
    """
    if arguments is None:
        arguments = {}
        
    try:
        async with stdio_client(server_params) as (read_stream, write_stream):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
                result = await session.call_tool(tool_name, arguments)
                if not result.content:
                    return {"error": "Empty response from MCP server"}
                
                text_data = result.content[0].text
                try:
                    return json.loads(text_data)
                except json.JSONDecodeError:
                    return {"result": text_data}
    except Exception as e:
        return {"error": f"Failed to execute MCP tool '{tool_name}': {str(e)}"}
