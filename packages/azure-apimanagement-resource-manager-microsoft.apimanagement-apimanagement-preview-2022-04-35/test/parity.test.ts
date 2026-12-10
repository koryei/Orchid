import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("OpenAPI parity", () => {
  test("every SDK endpoint has a matching MCP tool and vice versa", () => {
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(new Set(sdkKeys).size).toBe(sdkKeys.length);
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("operation ids are unique across the manifest", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
