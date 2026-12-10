import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import spec from "../../../specs/valid/apisguru-apis-truora.com-1.0.0-openapi.json";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecShape {
  paths: Record<string, Record<string, { operationId?: string } | undefined>>;
}

function specOperations(): { method: string; path: string; operationId: string }[] {
  const doc = spec as unknown as SpecShape;
  const rows: { method: string; path: string; operationId: string }[] = [];
  for (const [path, operations] of Object.entries(doc.paths)) {
    if (!operations || typeof operations !== "object") continue;
    for (const method of METHODS) {
      const operation = operations[method];
      if (!operation || typeof operation !== "object") continue;
      rows.push({
        method: method.toUpperCase(),
        path,
        operationId: operation.operationId ?? `${method}_${path}`,
      });
    }
  }
  return rows;
}

describe("OpenAPI parity against the specification", () => {
  test("SDK_ENDPOINTS implements every (METHOD, path) of the spec", () => {
    const operations = specOperations();
    expect(operations.length).toBe(25);
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const missing = operations
      .map((entry) => `${entry.method} ${entry.path}`)
      .filter((key) => !sdk.has(key));
    expect(missing).toEqual([]);
  });

  test("SDK_ENDPOINTS declares no endpoint absent from the spec", () => {
    const specKeys = new Set(specOperations().map((entry) => `${entry.method} ${entry.path}`));
    const extra = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).filter(
      (key) => !specKeys.has(key)
    );
    expect(extra).toEqual([]);
  });

  test("MCP_TOOLS implements every (METHOD, path) of the spec", () => {
    const specKeys = new Set(specOperations().map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missing = [...specKeys].filter((key) => !mcpKeys.has(key));
    expect(missing).toEqual([]);
    expect(mcpKeys.size).toBe(specKeys.size);
  });

  test("operationIds are preserved whenever the spec declares one", () => {
    const declared = new Map(
      specOperations()
        .filter((entry) => entry.operationId !== `${entry.method.toLowerCase()}_${entry.path}`)
        .map((entry) => [`${entry.method} ${entry.path}`, entry.operationId])
    );
    for (const endpoint of SDK_ENDPOINTS) {
      const expected = declared.get(`${endpoint.method} ${endpoint.path}`);
      if (expected) {
        expect(endpoint.operationId).toBe(expected);
      }
    }
    for (const tool of MCP_TOOLS) {
      const expected = declared.get(`${tool.method} ${tool.path}`);
      if (expected) {
        expect(tool.operationId).toBe(expected);
      }
    }
  });
});
