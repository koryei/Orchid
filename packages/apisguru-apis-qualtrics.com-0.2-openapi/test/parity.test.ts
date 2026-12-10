import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths: Record<string, Record<string, SpecOperation>>;
}

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function readSpec(): SpecDocument {
  const specPath = join(
    import.meta.dir,
    "..",
    "..",
    "..",
    "specs",
    "valid",
    "apisguru-apis-qualtrics.com-0.2-openapi.json"
  );
  return JSON.parse(readFileSync(specPath, "utf8")) as SpecDocument;
}

function specOperations(): { method: string; path: string; operationId: string }[] {
  const spec = readSpec();
  const out: { method: string; path: string; operationId: string }[] = [];
  for (const [path, operations] of Object.entries(spec.paths)) {
    for (const method of HTTP_METHODS) {
      const operation = operations[method];
      if (operation) {
        out.push({ method: method.toUpperCase(), path, operationId: operation.operationId ?? "" });
      }
    }
  }
  return out;
}

describe("OpenAPI parity against specs/valid", () => {
  test("SDK_ENDPOINTS matches every (METHOD, path) of the spec exactly", () => {
    const expected = specOperations()
      .map((operation) => `${operation.method} ${operation.path}`)
      .sort();
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(actual).toEqual(expected);
  });

  test("MCP_TOOLS matches every (METHOD, path) of the spec exactly", () => {
    const expected = specOperations()
      .map((operation) => `${operation.method} ${operation.path}`)
      .sort();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(actual).toEqual(expected);
  });

  test("operationIds are preserved from the spec", () => {
    const expected = specOperations()
      .map((operation) => operation.operationId)
      .sort();
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()).toEqual(expected);
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(expected);
  });
});
