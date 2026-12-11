import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { OPERATIONS, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface OperationNode {
  operationId?: string;
}

interface SpecDoc {
  paths: Record<string, Record<string, OperationNode | undefined>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specPath(): string {
  return path.join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi.json"
  );
}

function specOperations(): { method: string; path: string; operationId: string }[] {
  const doc = JSON.parse(readFileSync(specPath(), "utf8")) as SpecDoc;
  const rows: { method: string; path: string; operationId: string }[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) {
        rows.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
      }
    }
  }
  return rows;
}

describe("OpenAPI parity", () => {
  const spec = specOperations();

  test("the upstream spec defines operations", () => {
    expect(spec.length).toBeGreaterThan(0);
  });

  test("SDK_ENDPOINTS covers 100% of the spec's (METHOD, path) pairs", () => {
    const exposed = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const missing = spec.filter((e) => !exposed.has(`${e.method} ${e.path}`));
    expect(missing.map((e) => `${e.method} ${e.path}`)).toEqual([]);
  });

  test("MCP_TOOLS covers 100% of the spec's (METHOD, path) pairs", () => {
    const exposed = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const missing = spec.filter((e) => !exposed.has(`${e.method} ${e.path}`));
    expect(missing.map((e) => `${e.method} ${e.path}`)).toEqual([]);
  });

  test("the operation inventory matches the spec's operationIds exactly", () => {
    const expected = spec.map((e) => e.operationId).sort();
    const actual: string[] = [...OPERATIONS].sort();
    expect(actual).toEqual(expected);
  });

  test("operationIds are unique across the inventory", () => {
    expect(new Set<string>(OPERATIONS).size).toBe(OPERATIONS.length);
  });
});
