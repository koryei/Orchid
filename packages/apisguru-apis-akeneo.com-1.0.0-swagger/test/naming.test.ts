import { expect, test } from "bun:test";
import { MCP_TOOLS, MCP_SERVER } from "../src/mcp";
import { SDK_ENDPOINTS } from "../src/client";

test("tool names are unique and derived from operation ids", () => {
  const names = MCP_TOOLS.map((tool) => tool.name);
  expect(new Set(names).size).toBe(names.length);
  expect(names.every((name) => /^[a-z0-9_]+$/.test(name))).toBe(true);
  expect(MCP_SERVER.name).toBe("apisguru-apis-akeneo.com-1.0.0-swagger");
  expect(MCP_SERVER.version).toBe("1.0.0");
  expect(SDK_ENDPOINTS.length).toBe(MCP_TOOLS.length);
});
