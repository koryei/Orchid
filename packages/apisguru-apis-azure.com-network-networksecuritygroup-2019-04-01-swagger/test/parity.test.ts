import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  readonly method: string;
  readonly path: string;
}

const specPath = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger.json"
);

function specOperations(): SpecOperation[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths?: Record<string, Record<string, unknown>>;
  };
  const operations: SpecOperation[] = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const method of ["get", "put", "post", "delete", "patch", "head", "options"]) {
      if (item[method] !== undefined) {
        operations.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return operations;
}

describe("OpenAPI parity against the source specification", () => {
  test("the spec defines 12 operations", () => {
    expect(specOperations()).toHaveLength(12);
  });

  test("SDK_ENDPOINTS covers 100% of spec (METHOD, path) pairs", () => {
    const expected = new Set(specOperations().map((op) => `${op.method} ${op.path}`));
    const actual = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    expect([...expected].filter((key) => !actual.has(key))).toEqual([]);
    expect(actual.size).toBe(expected.size);
  });

  test("MCP_TOOLS covers 100% of spec (METHOD, path) pairs", () => {
    const expected = new Set(specOperations().map((op) => `${op.method} ${op.path}`));
    const actual = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...expected].filter((key) => !actual.has(key))).toEqual([]);
    expect(actual.size).toBe(expected.size);
  });
});
