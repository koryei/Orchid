import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { OPERATIONS } from "../src/operations";
import { MCP_TOOLS } from "../src/mcp";
import { SDK_ENDPOINTS } from "../src/client";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
const SPEC_URL = new URL("../../../specs/valid/apisguru-apis-telnyx.com-2.0.0-openapi.json", import.meta.url);

interface SpecDocument {
  paths?: Record<string, Record<string, unknown>>;
}

/** Extract every `(METHOD, path)` pair straight from the OpenAPI document. */
function extractSpecEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(SPEC_URL, "utf8")) as SpecDocument;
  const out: string[] = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method];
      if (op && typeof op === "object") {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out;
}

test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
  const spec = new Set(extractSpecEndpoints());
  const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
  expect(spec.size).toBeGreaterThan(0);
  expect(sdk.size).toBe(spec.size);
  for (const key of spec) {
    expect(sdk.has(key)).toBe(true);
  }
});

test("MCP_TOOLS covers 100% of the OpenAPI operations", () => {
  const spec = new Set(extractSpecEndpoints());
  const tools = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
  expect(tools.size).toBe(spec.size);
  for (const key of spec) {
    expect(tools.has(key)).toBe(true);
  }
});

test("operation metadata is internally consistent", () => {
  for (const meta of OPERATIONS) {
    expect(METHODS).toContain(meta.method.toLowerCase());
    const placeholders: string[] = [];
    for (const match of meta.path.matchAll(/\{([^}]+)\}/g)) {
      if (match[1]) {
        placeholders.push(match[1]);
      }
    }
    expect([...meta.pathParams].sort()).toEqual(placeholders.sort());
    expect(new Set(meta.queryParams).size).toBe(meta.queryParams.length);
    expect(meta.operationId.length).toBeGreaterThan(0);
  }
});
