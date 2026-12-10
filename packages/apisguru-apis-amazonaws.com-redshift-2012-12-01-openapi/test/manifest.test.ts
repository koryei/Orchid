import { expect, test } from "bun:test";
import { MCP_TOOLS, SDK_ENDPOINTS } from "../src/index.ts";

test("endpoint manifests are non-empty and paired", () => {
  expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
  expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
});
