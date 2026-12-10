import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, expandPath } from "../src/client";
import { MCP_TOOLS, pathParameterNames, toolName } from "../src/mcp";

describe("manifest integrity", () => {
  test("every path placeholder is a plain identifier and expandable", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const names = pathParameterNames(endpoint.path);
      const params: Record<string, string> = {};
      for (const name of names) {
        expect(/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)).toBe(true);
        params[name] = "value";
      }
      expect(expandPath(endpoint.path, params)).not.toContain("{");
    }
  });

  test("MCP tool names are stable slugs of the operation ids", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(toolName(tool.operationId));
      expect(/^[A-Za-z0-9_]+$/.test(tool.name)).toBe(true);
    }
  });
});
