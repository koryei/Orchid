import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecOperation {
  operationId?: string;
}

interface SpecDocument {
  paths?: Record<string, Record<string, SpecOperation | undefined> | undefined>;
}

function specOperations(): string[] {
  const specPath = path.resolve(
    import.meta.dir,
    "../../../specs/valid/apisguru-apis-meraki.com-1.32.0-openapi.json",
  );
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDocument;
  const paths = doc.paths ?? {};
  const keys: string[] = [];
  for (const endpointPath of Object.keys(paths)) {
    const operations = paths[endpointPath];
    if (!operations) continue;
    for (const method of METHODS) {
      if (!operations[method]) continue;
      keys.push(`${method.toUpperCase()} ${endpointPath}`);
    }
  }
  return keys;
}

test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
  const expected = specOperations();
  expect(expected.length).toBeGreaterThan(0);
  const actual = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
  const missing = expected.filter((key) => !actual.has(key));
  expect(missing).toEqual([]);
  expect(SDK_ENDPOINTS.length).toBe(expected.length);
});

test("MCP_TOOLS covers 100% of the OpenAPI operations", () => {
  const expected = specOperations();
  const actual = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
  const missing = expected.filter((key) => !actual.has(key));
  expect(missing).toEqual([]);
  expect(MCP_TOOLS.length).toBe(expected.length);
});

test("operation ids are unique across the catalogue", () => {
  const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
  expect(new Set(ids).size).toBe(ids.length);
});
