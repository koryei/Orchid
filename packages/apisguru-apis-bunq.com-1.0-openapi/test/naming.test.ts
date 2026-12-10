import { expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

test("operationIds are unique so call() can dispatch every endpoint", () => {
  const ids = SDK_ENDPOINTS.map((ep) => ep.operationId);
  expect(new Set(ids).size).toBe(ids.length);
});

test("tool names are derived one-to-one from the endpoint manifest", () => {
  expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  for (const [index, tool] of MCP_TOOLS.entries()) {
    const manifest = SDK_ENDPOINTS[index];
    expect(manifest).toBeDefined();
    expect(tool.operationId).toBe(String(manifest?.operationId));
  }
});
