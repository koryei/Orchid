import { describe, expect, test } from "bun:test";
import { MCP_TOOLS } from "../src/mcp";

describe("MCP input schemas", () => {
  test("require every path parameter of the operation", () => {
    for (const tool of MCP_TOOLS) {
      const names = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] as string);
      if (names.length === 0) continue;
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      const valid: Record<string, string> = {};
      for (const name of names) valid[name] = `x-${name}`;
      expect(tool.inputSchema.safeParse({ path: valid }).success).toBe(true);
      const partial: Record<string, string> = { ...valid };
      delete partial[names[0] as string];
      expect(tool.inputSchema.safeParse({ path: partial }).success).toBe(false);
    }
  });

  test("operations without path parameters accept an empty object", () => {
    const noPath = MCP_TOOLS.filter((tool) => !tool.path.includes("{"));
    expect(noPath.length).toBeGreaterThan(0);
    for (const tool of noPath) {
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });
});
