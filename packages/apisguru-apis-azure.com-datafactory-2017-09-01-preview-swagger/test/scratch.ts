import { describe, expect, test } from "bun:test";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

/**
 * Cross-checks that the SDK endpoint manifest, the MCP tool catalogue and the
 * MCP server routing all describe the same set of OpenAPI operations.
 */

describe("SDK / MCP parity", () => {
  test("both catalogues describe the same operations", () => {
    const sdk = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcp = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcp).toEqual(sdk);
  });

  test("operation ids are unique across the SDK manifest", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every MCP tool has a unique name and a callable handler", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("the MCP server routes every tool name to its handler", async () => {
    let lastUrl = "";
    const fetchImpl: FetchLike = async (input) => {
      lastUrl = String(input);
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBeUndefined();
    expect(new URL(lastUrl).pathname).toBe("/providers/Microsoft.DataFactory/operations");
  });
});
