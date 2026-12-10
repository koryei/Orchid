import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

interface SpecDoc {
  paths: Record<string, Record<string, { operationId?: string }>>;
}

function loadSpec(): SpecDoc {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const specPath = path.resolve(here, "../../../specs/valid/apisguru-apis-bunq.com-1.0-openapi.json");
  return JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDoc;
}

function specEndpoints(): { method: string; path: string }[] {
  const rows: { method: string; path: string }[] = [];
  for (const [p, ops] of Object.entries(loadSpec().paths)) {
    for (const m of METHODS) {
      if (ops[m] && typeof ops[m] === "object") {
        rows.push({ method: m.toUpperCase(), path: p });
      }
    }
  }
  return rows;
}

test("SDK_ENDPOINTS covers 100% of the OpenAPI operations with no extras", () => {
  const expected = new Set(specEndpoints().map((ep) => `${ep.method} ${ep.path}`));
  const actual = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
  expect([...expected].filter((key) => !actual.has(key))).toEqual([]);
  expect([...actual].filter((key) => !expected.has(key))).toEqual([]);
  expect(actual.size).toBe(expected.size);
});

test("MCP_TOOLS covers 100% of the OpenAPI operations with no extras", () => {
  const expected = new Set(specEndpoints().map((ep) => `${ep.method} ${ep.path}`));
  const actual = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
  expect([...expected].filter((key) => !actual.has(key))).toEqual([]);
  expect([...actual].filter((key) => !expected.has(key))).toEqual([]);
  expect(actual.size).toBe(expected.size);
});
