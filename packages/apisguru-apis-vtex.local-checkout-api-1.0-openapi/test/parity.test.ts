import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

describe("SDK and MCP manifest agreement", () => {
  test("every SDK endpoint has exactly one MCP tool with the same verb and path", () => {
    const sdk = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(sdk).size).toBe(sdk.length);
    expect(new Set(mcp).size).toBe(mcp.length);
    expect([...mcp].sort()).toEqual([...sdk].sort());
  });

  test("operation ids are mirrored between the SDK and MCP manifests", () => {
    const sdkById = new Map(SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint.operationId]));
    for (const tool of MCP_TOOLS) {
      expect(sdkById.get(`${tool.method} ${tool.path}`)).toBe(tool.operationId);
    }
  });
});
