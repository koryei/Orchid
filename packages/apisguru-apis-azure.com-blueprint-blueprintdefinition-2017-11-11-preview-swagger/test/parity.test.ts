import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("manifest parity", () => {
  test("MCP tools and SDK endpoints describe the same operations", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcp).toEqual(sdk);
    expect(new Set(MCP_TOOLS.map((tool) => tool.operationId))).toEqual(
      new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId))
    );
  });
});
