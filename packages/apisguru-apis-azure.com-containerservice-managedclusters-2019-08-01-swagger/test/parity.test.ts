import { expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

test("SDK and MCP manifests stay in sync", () => {
  const sdk = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
  const mcp = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
  expect(mcp.filter((key) => !sdk.includes(key))).toEqual([]);
  expect(sdk.filter((key) => !mcp.includes(key))).toEqual([]);
  expect(new Set(sdk).size).toBe(sdk.length);
  expect(new Set(mcp).size).toBe(mcp.length);
});
