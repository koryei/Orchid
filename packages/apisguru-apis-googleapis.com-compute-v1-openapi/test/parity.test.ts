import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecLike {
  paths?: Record<string, Record<string, unknown>>;
}

function specEndpoints(): string[] {
  const root = join(import.meta.dir, "..");
  const specPath = join(root, "..", "..", "specs", "valid", "apisguru-apis-googleapis.com-compute-v1-openapi.json");
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecLike;
  const keys: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    if (!ops || typeof ops !== "object") {
      continue;
    }
    for (const method of METHODS) {
      const op = (ops as Record<string, unknown>)[method];
      if (op && typeof op === "object") {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

describe("OpenAPI parity", () => {
  test("SDK_ENDPOINTS covers every (METHOD, path) of the document", () => {
    const expected = specEndpoints();
    expect(expected.length).toBeGreaterThan(0);
    const actual = new Set(SDK_ENDPOINTS.map((spec) => `${spec.method} ${spec.path}`));
    const missing = expected.filter((key) => !actual.has(key));
    expect(missing).toEqual([]);
  });

  test("MCP_TOOLS covers every (METHOD, path) of the document", () => {
    const expected = specEndpoints();
    const actual = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const missing = expected.filter((key) => !actual.has(key));
    expect(missing).toEqual([]);
  });

  test("every operationId of the document is addressable through the table", () => {
    const ids = new Set(SDK_ENDPOINTS.map((spec) => spec.operationId));
    const tools = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of ids) {
      expect(tools.has(operationId)).toBe(true);
    }
  });
});
