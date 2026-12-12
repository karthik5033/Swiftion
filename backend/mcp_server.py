"""RushLess MCP server: lets any MCP client (Claude Desktop, an Ollama agent, VS Code, ...) drive the
simulator as an ops copilot. Every tool runs on a fork of the simulation; nothing live changes.

    python mcp_server.py            (from backend/, stdio transport)

Example client config:
    {"mcpServers": {"rushless": {"command": "python", "args": ["mcp_server.py"], "cwd": "<repo>/backend"}}}

Tables are returned in TOON, a compact row format that cuts tokens versus JSON.
"""
import json

try:  # mcp >= 2
    from mcp.server.mcpserver import MCPServer
except ImportError:  # mcp 1.x
    from mcp.server.fastmcp import FastMCP as MCPServer

from rushless import scenarios, tools
from rushless.copilot import toon

mcp = MCPServer("rushless")


def _out(obj) -> str:
    text = toon(obj if isinstance(obj, dict) else {"rows": obj})
    saved = 100 * (1 - len(text) / max(1, len(json.dumps(obj))))
    return f"{text}\n# TOON, {saved:.0f}% smaller than JSON"


@mcp.tool()
def list_scenarios() -> str:
    """List the scenario cards (id, name, description) you can fork."""
    return _out(scenarios.listing())


@mcp.tool()
def get_state(scenario: str = "normal_weekday", seed: int = 7, minute: int = 90) -> str:
    """Snapshot of stores, riders and open orders at a sim minute (0 = 17:30, 180 = 20:30)."""
    return _out(tools.get_state(scenario, seed, minute))


@mcp.tool()
def inject_event(event_type: str, at_min: int = 60, count: int = 8, store: str = "S2", multiplier: float = 1.5,
                 duration_min: int = 60) -> str:
    """Build a what-if event for fork_sim. event_type: rain | riders_off | stockout | surge | traffic | gated.
    at_min is minutes after 17:30. Returns the event as JSON to pass to fork_sim."""
    params = {"rain": {"duration_min": duration_min}, "riders_off": {"count": count}, "stockout": {"store": store},
              "surge": {"multiplier": multiplier}, "traffic": {"duration_min": duration_min}, "gated": {}}.get(event_type, {})
    return json.dumps(tools.inject_event(event_type, at_min, **params))


@mcp.tool()
def fork_sim(scenario: str = "normal_weekday", seed: int = 7, events_json: str = "[]", policy: str = "") -> str:
    """Fork a scenario, apply events (JSON list from inject_event), run baseline and RushLess on the same
    orders, and return both KPI rows plus a run_id for compare_kpis. policy: '' or 'big_batches'."""
    pol = {"batch": "big"} if policy == "big_batches" else {}
    return _out(tools.fork_sim(scenario, seed, json.loads(events_json or "[]"), pol))


@mcp.tool()
def compare_kpis(run_a: str, run_b: str) -> str:
    """Compare two runs from fork_sim, e.g. '<run_id>:baseline' vs '<run_id>:rushless'."""
    return _out(tools.compare_kpis(run_a, run_b))


@mcp.tool()
def test_policies(scenario: str = "normal_weekday", seed: int = 7, events_json: str = "[]") -> str:
    """Try operator policies (adaptive, bigger batches, Gate-Meet push) on a fork and rank them."""
    return _out(tools.test_policies(scenario, seed, json.loads(events_json or "[]")))


@mcp.tool()
def explain_order(order_id: str, scenario: str = "normal_weekday", seed: int = 7) -> str:
    """Why an order went to its store, rider and batch, and how its ETA promise turned out."""
    return _out(tools.explain_order(scenario, seed, order_id))


if __name__ == "__main__":
    mcp.run()
