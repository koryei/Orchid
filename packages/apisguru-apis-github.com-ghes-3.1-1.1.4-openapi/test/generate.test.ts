import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("catalogue shape", () => {
  test("every SDK endpoint has a matching MCP tool", () => {
    const tools = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(tools.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });
});
