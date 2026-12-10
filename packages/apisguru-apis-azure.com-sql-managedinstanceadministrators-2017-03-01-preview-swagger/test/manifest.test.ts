import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

describe("manifest invariants", () => {
  test("every endpoint path is a template with balanced braces", () => {
    for (const entry of [...SDK_ENDPOINTS, ...MCP_TOOLS]) {
      const opens = (entry.path.match(/\{/g) ?? []).length;
      const closes = (entry.path.match(/\}/g) ?? []).length;
      expect(opens).toBe(closes);
      expect(entry.path.startsWith("/")).toBe(true);
    }
  });

  test("no endpoint is duplicated across the SDK manifest", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("no MCP tool name is duplicated", () => {
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("MCP schemas reject a non-object payload", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse("not-an-object").success).toBe(false);
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
    }
  });
});
