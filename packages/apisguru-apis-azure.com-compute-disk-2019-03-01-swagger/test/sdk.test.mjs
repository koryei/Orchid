import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("SDK/MCP parity smoke check", () => {
  test("every SDK endpoint has a matching MCP tool", () => {
    const sdk = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcp).toEqual(sdk);
    expect(sdk.length).toBe(16);
  });
});
