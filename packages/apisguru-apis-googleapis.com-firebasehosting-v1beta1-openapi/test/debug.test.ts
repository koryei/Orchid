import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("endpoint parity", () => {
  test("every SDK endpoint has exactly one MCP tool", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("operation ids are unique and shared by both surfaces", () => {
    const sdkOps = SDK_ENDPOINTS.map((entry) => entry.operationId);
    const mcpOps = MCP_TOOLS.map((tool) => tool.operationId);
    expect(new Set(sdkOps).size).toBe(sdkOps.length);
    expect([...mcpOps].sort()).toEqual([...sdkOps].sort());
  });

  test("tool names are unique snake_case identifiers", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  test("every tool rejects unknown input keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedKey: 1 }).success).toBe(false);
    }
  });
});
