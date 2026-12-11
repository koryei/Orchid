import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SPEC = path.join(process.cwd(), "specs", "valid", "apisguru-apis-amazonaws.com-s3-2006-03-01-openapi.json");
const SNAPSHOT = path.join(import.meta.dir, "spec-endpoints.json");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface SpecOperation {
  operationId?: string;
}

interface SpecDoc {
  paths: Record<string, Record<string, SpecOperation | undefined>>;
}

function specOperations(): Array<{ method: string; path: string; operationId: string }> {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as SpecDoc;
  const out: Array<{ method: string; path: string; operationId: string }> = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) out.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
    }
  }
  return out;
}

describe("spec conformance", () => {
  test("checked-in endpoint snapshot matches the OpenAPI document", () => {
    const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as Array<{
      method: string;
      path: string;
      operationId: string;
    }>;
    expect(snapshot).toEqual(specOperations());
  });

  test("SDK operation ids match the OpenAPI operation ids exactly", () => {
    const byKey = new Map(specOperations().map((entry) => [`${entry.method} ${entry.path}`, entry.operationId]));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(byKey.get(`${endpoint.method} ${endpoint.path}`)).toBe(endpoint.operationId);
    }
  });

  test("MCP tool names are unique and match SDK operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
  });
});
