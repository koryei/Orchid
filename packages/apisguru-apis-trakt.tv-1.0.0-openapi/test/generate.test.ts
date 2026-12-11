import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SPEC_URL = new URL("../../../specs/valid/apisguru-apis-trakt.tv-1.0.0-openapi.json", import.meta.url);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecDocument {
  paths: Record<string, Record<string, { operationId?: string } | undefined>>;
}

/** Operations declared by the OpenAPI document, derived the same way as the gate. */
export function specOperations(): string[] {
  const doc = JSON.parse(readFileSync(fileURLToPath(SPEC_URL), "utf8")) as SpecDocument;
  const out: string[] = [];
  for (const [path, ops] of Object.entries(doc.paths)) {
    for (const method of METHODS) {
      if (ops[method]) {
        out.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return out;
}

test("SDK endpoint table matches the OpenAPI spec exactly", () => {
  const expected = specOperations();
  expect(expected.length).toBeGreaterThan(0);
  expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(expected.sort());
});

test("MCP tools expose one entry per spec operation", () => {
  const expected = new Set(specOperations());
  for (const tool of MCP_TOOLS) {
    expect(expected.has(`${tool.method} ${tool.path}`)).toBe(true);
  }
  expect(MCP_TOOLS.length).toBe(expected.size);
});
