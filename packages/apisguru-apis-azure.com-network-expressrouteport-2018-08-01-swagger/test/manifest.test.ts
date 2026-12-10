import { describe, expect, test } from "bun:test";
import * as entry from "../src/index";

describe("package entry point", () => {
  test("re-exports the SDK client, endpoint manifest and MCP catalogue", () => {
    expect(typeof entry.OrchidClient).toBe("function");
    expect(typeof entry.createClient).toBe("function");
    expect(typeof entry.collectPages).toBe("function");
    expect(typeof entry.ApiError).toBe("function");
    expect(Array.isArray(entry.SDK_ENDPOINTS)).toBe(true);
    expect(Array.isArray(entry.MCP_TOOLS)).toBe(true);
    expect(entry.MCP_SERVER.tools).toHaveLength(entry.MCP_TOOLS.length);
    expect(entry.MCP_SERVER.name).toBe("apisguru-apis-azure.com-network-expressrouteport-2018-08-01-swagger");
  });

  test("MCP catalogue covers the SDK manifest one tool per operation", () => {
    const sdk = entry.SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path} ${endpoint.operationId}`);
    const mcp = entry.MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`);
    expect(mcp).toEqual(sdk);
    expect(new Set(entry.MCP_TOOLS.map((tool) => tool.name)).size).toBe(entry.MCP_TOOLS.length);
  });
});
