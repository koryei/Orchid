import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/endpoints";
import { MCP_TOOLS } from "../src/mcp";

describe("generated manifest", () => {
  test("covers every endpoint with a unique operation id", () => {
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  });

  test("keeps the SDK surface non-trivial", () => {
    const serialized = JSON.stringify(SDK_ENDPOINTS);
    expect(serialized.length).toBeGreaterThan(10_000);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});
