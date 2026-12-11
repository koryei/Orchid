import { describe, expect, test } from "bun:test";
import { ENDPOINT_TABLE, MCP_TOOLS, SDK_ENDPOINTS } from "../src/index";

describe("endpoint table", () => {
  test("table rows are unique and mirrored by SDK_ENDPOINTS and MCP_TOOLS", () => {
    expect(ENDPOINT_TABLE.length).toBeGreaterThan(100);
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(sdkKeys.size).toBe(ENDPOINT_TABLE.length);
    expect(mcpKeys.size).toBe(ENDPOINT_TABLE.length);
  });
});
