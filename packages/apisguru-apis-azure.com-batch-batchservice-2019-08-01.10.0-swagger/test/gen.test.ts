import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface SpecMeta {
  apiVersion: string;
  operationCount: number;
}

const SLUG = "apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger";
const META: SpecMeta = JSON.parse(readFileSync(path.join(import.meta.dir, "spec-ops.json"), "utf8"));

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];

function specEndpoints(): string[] {
  const specPath = path.join(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`);
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      if (ops[m]) keys.push(`${m.toUpperCase()} ${p}`);
    }
  }
  return keys;
}

test("spec metadata records the Azure Batch data-plane version", () => {
  expect(META.apiVersion).toBe("2019-08-01.10.0");
});

test("SDK_ENDPOINTS matches the OpenAPI document exactly", () => {
  const expected = specEndpoints();
  expect(expected.length).toBe(META.operationCount);
  expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()).toEqual(expected.sort());
});

test("MCP_TOOLS matches the OpenAPI document exactly", () => {
  const expected = specEndpoints().sort();
  expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(expected);
});

test("every MCP tool name is unique", () => {
  const names = new Set(MCP_TOOLS.map((tool) => tool.name));
  expect(names.size).toBe(MCP_TOOLS.length);
});
