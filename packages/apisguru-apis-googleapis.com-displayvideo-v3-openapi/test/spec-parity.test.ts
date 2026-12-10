import { describe, expect, test } from "bun:test";
import spec from "../../../specs/valid/apisguru-apis-googleapis.com-displayvideo-v3-openapi.json";
import { SDK_ENDPOINTS } from "../src/endpoints.js";
import { MCP_TOOLS } from "../src/mcp.js";

interface OperationHolder {
  [method: string]: { operationId?: string } | unknown;
}

function specEndpoints(): string[] {
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const paths = (spec as { paths?: Record<string, OperationHolder> }).paths ?? {};
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(paths)) {
    for (const method of methods) {
      const op = ops[method];
      if (op && typeof op === "object") {
        keys.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) in the spec", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const missing = specEndpoints().filter((key) => !sdk.has(key));
    expect(missing).toEqual([]);
  });

  test("MCP_TOOLS covers every (METHOD, path) in the spec", () => {
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missing = specEndpoints().filter((key) => !mcp.has(key));
    expect(missing).toEqual([]);
  });

  test("operation ids match the spec exactly", () => {
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const paths = (spec as { paths?: Record<string, OperationHolder> }).paths ?? {};
    const expected = new Map<string, string>();
    for (const [p, ops] of Object.entries(paths)) {
      for (const method of methods) {
        const op = ops[method] as { operationId?: string } | undefined;
        if (op && typeof op === "object" && op.operationId) {
          expected.set(`${method.toUpperCase()} ${p}`, op.operationId);
        }
      }
    }
    for (const entry of SDK_ENDPOINTS) {
      expect(expected.get(`${entry.method} ${entry.path}`)).toBe(entry.operationId);
    }
  });
});
