import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENDPOINT_SPECS } from "../src/endpoints.js";
import { SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

const specPath = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-evetech.net-0.8.6-swagger.json",
);

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface Operation {
  operationId?: string;
}

function specOperations(): { method: string; path: string; operationId: string }[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, Operation | undefined>>;
  };
  const out: { method: string; path: string; operationId: string }[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      const op = ops[method];
      if (op) out.push({ method: method.toUpperCase(), path, operationId: op.operationId ?? "" });
    }
  }
  return out;
}

describe("OpenAPI parity", () => {
  const spec = specOperations();

  test("spec contains a non-trivial number of operations", () => {
    expect(spec.length).toBeGreaterThan(100);
  });

  test("SDK_ENDPOINTS covers every (METHOD, path) in the spec", () => {
    const covered = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const missing = spec.filter((op) => !covered.has(`${op.method} ${op.path}`));
    expect(missing).toEqual([]);
  });

  test("MCP_TOOLS covers every (METHOD, path) in the spec", () => {
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missing = spec.filter((op) => !covered.has(`${op.method} ${op.path}`));
    expect(missing).toEqual([]);
  });

  test("operationIds match the spec exactly", () => {
    const byKey = new Map(ENDPOINT_SPECS.map(([method, path, operationId]) => [`${method} ${path}`, operationId]));
    const mismatched = spec.filter((op) => byKey.get(`${op.method} ${op.path}`) !== op.operationId);
    expect(mismatched).toEqual([]);
  });

  test("SDK_ENDPOINTS has no duplicates and no extras", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    const specKeys = new Set(spec.map((op) => `${op.method} ${op.path}`));
    expect(keys.filter((key) => !specKeys.has(key))).toEqual([]);
  });
});
