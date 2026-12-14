"""Optional external-client interop check: Python MCP SDK 1.29.0 (2025-11-25)."""
import asyncio
import json
from importlib.metadata import version
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from pydantic import AnyUrl


async def check():
    script = Path(__file__).resolve().parents[1] / "scripts" / "mcp-stdio.mjs"
    seat = "freeband"
    process = StdioServerParameters(command="node", args=[str(script), seat])
    async with stdio_client(process) as (reader, writer):
        async with ClientSession(reader, writer) as client:
            hello = await client.initialize()
            assert hello.protocolVersion == "2025-11-25"
            resources = (await client.list_resources()).resources
            tools = (await client.list_tools()).tools
            assert len(tools) == 6 and len(resources) == 3
            assert all(str(r.uri).endswith("/" + seat) for r in resources)

            async def read(name):
                result = await client.read_resource(AnyUrl("ember://" + name + "/" + seat))
                return json.loads(result.contents[0].text)

            for resource in resources:
                assert (await read(resource.name))["factionId"] == seat
            text = "西门值守就绪"
            receipt = await client.call_tool("send_team_chat", {"text": text})
            assert not receipt.isError and receipt.structuredContent["ok"]
            seq = receipt.structuredContent["seq"]
            for _ in range(30):
                await asyncio.sleep(.05)
                matches = [e for e in (await read("event-log"))["entries"] if e["seq"] == seq]
                if matches:
                    break
            assert len(matches) == 1 and matches[0]["text"] == text
            print("mcp", version("mcp"), hello.protocolVersion, seat, len(resources),
                  "resources,", len(tools), "tools, settled", seq, "at tick", matches[0]["tick"])


if __name__ == "__main__":
    asyncio.run(check())
