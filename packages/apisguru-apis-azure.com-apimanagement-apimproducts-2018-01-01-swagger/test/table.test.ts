import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_SERVER, MCP_TOOLS } from "../src/mcp";

const toSnakeCase = (operationId: string): string =>
  operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

describe("endpoint table", () => {
  test("every row projects into the SDK manifest without duplicates", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(20);
  });

  test("every MCP tool name is the snake case of its operation id", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(toSnakeCase(tool.operationId));
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("the default server instance exposes the full catalogue", () => {
    expect(MCP_SERVER.name).toBe("apisguru-apis-azure.com-apimanagement-apimproducts-2018-01-01-swagger");
    expect(MCP_SERVER.tools).toHaveLength(20);
    expect(MCP_SERVER.listTools()).toHaveLength(20);
  });
});
