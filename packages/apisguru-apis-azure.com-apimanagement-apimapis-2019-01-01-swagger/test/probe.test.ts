import { expect, test } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS } from "../src/index";

test("every SDK endpoint is mirrored by exactly one MCP tool", () => {
  expect(SDK_ENDPOINTS.length).toBe(73);
  expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  const names = new Set(MCP_TOOLS.map((tool) => tool.name));
  expect(names.size).toBe(MCP_TOOLS.length);
});
