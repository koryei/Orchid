import { describe, expect, test } from "bun:test";
import { runBench } from "../bench/bench";
import { MCP_TOOLS, MCP_SERVER } from "../src/mcp";
import { SDK_ENDPOINTS } from "../src/client";

describe("benchmark harness", () => {
  test("runs at least 10000 SDK/MCP dispatch iterations and reports positive throughput", async () => {
    const result = await runBench(10_000);
    expect(result.iterations).toBe(10_000);
    expect(result.opsPerSec).toBeGreaterThan(0);
  });

  test("the default MCP server exposes every tool", () => {
    expect(MCP_SERVER.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });
});
