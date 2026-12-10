import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SLUG = "apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger";
const SPEC_PATH = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`);

interface SpecOperation {
  readonly operationId?: string;
}

interface SpecDocument {
  readonly paths?: Readonly<Record<string, Readonly<Record<string, SpecOperation>>>>;
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function specEndpoints(): { method: string; path: string; operationId: string }[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as SpecDocument;
  const out: { method: string; path: string; operationId: string }[] = [];
  for (const [specPath, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      const operation = operations[method];
      if (operation) {
        out.push({
          method: method.toUpperCase(),
          path: specPath,
          operationId: operation.operationId ?? `${method}_${specPath}`,
        });
      }
    }
  }
  return out;
}

describe("OpenAPI parity against specs/valid", () => {
  test("SDK_ENDPOINTS matches every (METHOD, path) in the spec exactly", () => {
    const expected = specEndpoints().map((entry) => `${entry.method} ${entry.path}`);
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(actual).toHaveLength(expected.length);
  });

  test("operation ids are preserved from the spec", () => {
    const byKey = new Map(specEndpoints().map((entry) => [`${entry.method} ${entry.path}`, entry.operationId]));
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId).toBe(byKey.get(`${entry.method} ${entry.path}`) ?? "");
    }
  });

  test("MCP_TOOLS covers every spec endpoint with a unique tool name", () => {
    const expected = specEndpoints().map((entry) => `${entry.method} ${entry.path}`);
    const actual = MCP_TOOLS.map((tool) => `${tool.method.toUpperCase()} ${tool.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});
