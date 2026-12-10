import { describe, expect, test } from "bun:test";
import { OPERATIONS, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("endpoint surface", () => {
  test("every operation is exposed as GET and POST by the SDK", () => {
    expect(OPERATIONS).toHaveLength(69);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length * 2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const operation of OPERATIONS) {
      expect(keys.has(`GET /#Action=${operation}`)).toBe(true);
      expect(keys.has(`POST /#Action=${operation}`)).toBe(true);
    }
  });

  test("the MCP server mirrors the SDK surface exactly", () => {
    const sdkKeys = [...SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)].sort();
    const mcpKeys = [...MCP_TOOLS.map((t) => `${t.method} ${t.path}`)].sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });
});
