import { expect, test } from "bun:test";
import { MCP_TOOLS, pathParamNames } from "../src/mcp";

test("every MCP tool declares a strict input schema for each of its path parameters", () => {
  for (const tool of MCP_TOOLS) {
    const params = pathParamNames(tool.path);
    const shape = (tool.inputSchema as { shape?: Record<string, unknown> }).shape ?? {};
    for (const param of params) {
      expect(Object.keys(shape)).toContain(param);
    }
    const valid: Record<string, string> = {};
    for (const param of params) {
      valid[param] = "1";
    }
    expect(tool.inputSchema.safeParse(valid).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...valid, unknown_param: 1 }).success).toBe(false);
  }
});
