import { describe, expect, test } from "bun:test";
import { CostManagementClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

describe("MCP parity with the OpenAPI endpoint manifest", () => {
  test("every SDK endpoint is exposed by exactly one strict MCP tool", () => {
    const sortedToolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sortedSdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sortedToolKeys).toEqual(sortedSdkKeys);
    expect(new Set(sortedToolKeys).size).toBe(SDK_ENDPOINTS.length);
  });

  test("every MCP tool has a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("server catalogue mirrors the exported tool list", () => {
    const server = createMcpServer(new CostManagementClient());
    expect(server.name).toBe("apisguru-apis-azure.com-cost-management-costmanagement-2019-01-01-swagger");
    expect(server.version).toBe("0.0.1");
    expect(server.listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
  });
});
