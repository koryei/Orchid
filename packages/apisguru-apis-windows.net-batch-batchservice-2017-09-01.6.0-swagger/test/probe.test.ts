import { expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

test("SDK and MCP catalogues are populated", () => {
  expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
  expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
});
