import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("manifest parity", () => {
  test("MCP tools mirror SDK_ENDPOINTS one-to-one, in order", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
  });

  test("every endpoint is bound to a manager-prefixed Azure operationId", () => {
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.startsWith("Servers_")).toBe(true);
      expect(entry.method).toBe(entry.method.toUpperCase());
      expect(entry.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
    }
  });

  test("tool names are unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });
});
