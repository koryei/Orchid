import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { SDK_ENDPOINTS } from "../src/endpoints";
import { MCP_TOOLS } from "../src/mcp";

interface OperationShape {
  operationId?: string;
}

interface SpecShape {
  paths?: Record<string, Record<string, OperationShape | undefined> | undefined>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specOperations(): { method: string; path: string }[] {
  const specUrl = new URL(
    "../../../specs/valid/apisguru-apis-visma.com-1.0-openapi.json",
    import.meta.url
  );
  const doc = JSON.parse(fs.readFileSync(specUrl, "utf8")) as unknown as SpecShape;
  const operations: { method: string; path: string }[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    if (ops === null || typeof ops !== "object") continue;
    for (const method of METHODS) {
      if (ops[method] !== undefined && ops[method] !== null) {
        operations.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return operations;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) in the spec exactly once", () => {
    const expected = specOperations().map((op) => `${op.method} ${op.path}`);
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual.length).toBe(expected.length);
    expect(new Set(actual)).toEqual(new Set(expected));
  });

  test("MCP_TOOLS covers the same operations as the SDK manifest", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("operation ids and tool names are unique", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
