import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import operations from "./operations.json" with { type: "json" };

interface Operation {
  method: string;
  path: string;
  operationId: string;
}

const specOperations = operations as Operation[];

describe("OpenAPI parity fixture", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) of the OpenAPI document", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing = specOperations
      .map((op) => `${op.method} ${op.path}`)
      .filter((key) => !sdkKeys.has(key));
    expect(missing).toEqual([]);
    expect(sdkKeys.size).toBe(new Set(specOperations.map((o) => `${o.method} ${o.path}`)).size);
  });

  test("MCP_TOOLS covers every (METHOD, path) of the OpenAPI document", () => {
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const missing = specOperations
      .map((op) => `${op.method} ${op.path}`)
      .filter((key) => !toolKeys.has(key));
    expect(missing).toEqual([]);
  });

  test("operation ids are unique and match the specification", () => {
    const specIds = specOperations.map((op) => op.operationId).sort();
    const sdkIds = SDK_ENDPOINTS.map((e) => e.operationId).sort();
    expect(sdkIds).toEqual(specIds);
    expect(MCP_TOOLS.map((t) => t.name).sort()).toEqual(specIds);
  });
});
